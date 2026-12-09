import 'reflect-metadata';
import { RequestMethod, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  API_PREFIX,
  BookingStatus,
  PartnerStatus,
  PaymentMethod,
  SupportTicketCategory,
  SupportTicketStatus,
  UserRole,
} from '@autowra/shared-types';
import { AppModule } from '../../src/app.module';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter';
import { PrismaService } from '../../src/prisma/prisma.service';

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7+8WcAAAAASUVORK5CYII=';

interface AuthResponseBody {
  accessToken: string;
  user: { id: string; role: string; phone: string };
}

describe('Autowra Marketplace Full E2E Flow', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let customerToken = '';
  let customerUserId = '';
  let partnerToken = '';
  let partnerUserId = '';
  let partnerProfileId = '';
  let adminToken = '';

  let createdBookingId = '';
  let createdTicketId = '';
  let bookedSlotId = '';
  let initialPartnerCompletedJobs: number | null = null;
  let initialPartnerOnline: boolean | null = null;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication({ rawBody: true });
    app.setGlobalPrefix(API_PREFIX, {
      exclude: [{ path: 'health', method: RequestMethod.GET }],
    });
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    prisma = app.get(PrismaService);
    await prisma.otpRequest.deleteMany({
      where: { phone: { in: ['+919000000003', '+919000000002'] } },
    });
    const staleE2eBookings = await prisma.booking.findMany({
      where: { notes: 'E2E automated verification booking' },
      select: { id: true },
    });
    if (staleE2eBookings.length > 0) {
      const staleIds = staleE2eBookings.map((b) => b.id);
      await prisma.invoice.deleteMany({ where: { bookingId: { in: staleIds } } });
      await prisma.couponRedemption.deleteMany({ where: { bookingId: { in: staleIds } } });
      await prisma.subscriptionUsage.deleteMany({ where: { bookingId: { in: staleIds } } });
      await prisma.review.deleteMany({ where: { bookingId: { in: staleIds } } });
      await prisma.partnerLedgerEntry.deleteMany({ where: { bookingId: { in: staleIds } } });
      await prisma.completionPhoto.deleteMany({ where: { bookingId: { in: staleIds } } });
      await prisma.partnerAssignment.deleteMany({ where: { bookingId: { in: staleIds } } });
      await prisma.bookingStatusHistory.deleteMany({ where: { bookingId: { in: staleIds } } });
      await prisma.bookingItem.deleteMany({ where: { bookingId: { in: staleIds } } });
      await prisma.refund.deleteMany({ where: { bookingId: { in: staleIds } } });
      await prisma.payment.deleteMany({ where: { bookingId: { in: staleIds } } });
      await prisma.booking.deleteMany({ where: { id: { in: staleIds } } });
    }
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.otpRequest.deleteMany({
        where: { phone: { in: ['+919000000003', '+919000000002'] } },
      });
      if (createdTicketId) {
        await prisma.supportTicketMessage.deleteMany({ where: { ticketId: createdTicketId } });
        await prisma.supportTicket.deleteMany({ where: { id: createdTicketId } });
      }
      if (createdBookingId) {
        await prisma.invoice.deleteMany({ where: { bookingId: createdBookingId } });
        await prisma.couponRedemption.deleteMany({ where: { bookingId: createdBookingId } });
        await prisma.subscriptionUsage.deleteMany({ where: { bookingId: createdBookingId } });
        await prisma.review.deleteMany({ where: { bookingId: createdBookingId } });
        await prisma.partnerLedgerEntry.deleteMany({ where: { bookingId: createdBookingId } });
        await prisma.completionPhoto.deleteMany({ where: { bookingId: createdBookingId } });
        await prisma.partnerAssignment.deleteMany({ where: { bookingId: createdBookingId } });
        await prisma.bookingStatusHistory.deleteMany({ where: { bookingId: createdBookingId } });
        await prisma.bookingItem.deleteMany({ where: { bookingId: createdBookingId } });
        await prisma.refund.deleteMany({ where: { bookingId: createdBookingId } });
        await prisma.payment.deleteMany({ where: { bookingId: createdBookingId } });
        await prisma.booking.deleteMany({ where: { id: createdBookingId } });
      }
      if (bookedSlotId) {
        await prisma.availabilitySlot.updateMany({
          where: { id: bookedSlotId, booked: { gt: 0 } },
          data: { booked: { decrement: 1 } },
        });
      }
      if (partnerProfileId && initialPartnerCompletedJobs !== null) {
        await prisma.partnerProfile.updateMany({
          where: { id: partnerProfileId },
          data: {
            completedJobs: initialPartnerCompletedJobs,
            ...(initialPartnerOnline !== null ? { isOnline: initialPartnerOnline } : {}),
          },
        });
      }
    }

    if (app) {
      await app.close();
    }
  });

  it('serves the public health check and verifies seeded coupons use paise units', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const healthRes = await request(server).get('/health').expect(200);
    const healthBody = healthRes.body as { status: string; database: string };
    expect(healthBody.status).toBe('ok');
    expect(healthBody.database).toBe('up');

    const welcomeCoupon = await prisma.coupon.findUnique({ where: { code: 'WELCOME150' } });
    const bikeCoupon = await prisma.coupon.findUnique({ where: { code: 'BIKECARE100' } });
    expect(welcomeCoupon?.value).toBe(15000);
    expect(bikeCoupon?.value).toBe(10000);
  });

  it('authenticates customer, partner, and admin using seeded accounts', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    // Customer OTP login
    const custOtpReq = await request(server)
      .post(`${API_PREFIX}/auth/login`)
      .send({ phone: '+919000000003', role: UserRole.CUSTOMER });
    expect([200, 201]).toContain(custOtpReq.status);
    const custDevCode = (custOtpReq.body as { devCode?: string }).devCode ?? '123456';

    const custVerify = await request(server)
      .post(`${API_PREFIX}/auth/verify-otp`)
      .send({ phone: '+919000000003', code: custDevCode, role: UserRole.CUSTOMER });
    expect([200, 201]).toContain(custVerify.status);
    const custAuth = custVerify.body as AuthResponseBody;
    expect(custAuth.accessToken).toBeTruthy();
    customerToken = custAuth.accessToken;
    customerUserId = custAuth.user.id;

    // Partner OTP login
    const partnerOtpReq = await request(server)
      .post(`${API_PREFIX}/auth/login`)
      .send({ phone: '+919000000002', role: UserRole.PARTNER });
    expect([200, 201]).toContain(partnerOtpReq.status);
    const partnerDevCode = (partnerOtpReq.body as { devCode?: string }).devCode ?? '123456';

    const partnerVerify = await request(server)
      .post(`${API_PREFIX}/auth/verify-otp`)
      .send({ phone: '+919000000002', code: partnerDevCode, role: UserRole.PARTNER });
    expect([200, 201]).toContain(partnerVerify.status);
    const partnerAuth = partnerVerify.body as AuthResponseBody;
    expect(partnerAuth.accessToken).toBeTruthy();
    partnerToken = partnerAuth.accessToken;
    partnerUserId = partnerAuth.user.id;

    // Admin password login
    const adminLogin = await request(server)
      .post(`${API_PREFIX}/admin/auth/login`)
      .send({ email: 'admin@autowra.in', password: 'Admin@12345' });
    expect([200, 201]).toContain(adminLogin.status);
    const adminAuth = adminLogin.body as AuthResponseBody;
    expect(adminAuth.accessToken).toBeTruthy();
    adminToken = adminAuth.accessToken;

    const partnerProfileRes = await request(server)
      .get(`${API_PREFIX}/partner/profile`)
      .set('Authorization', `Bearer ${partnerToken}`)
      .expect(200);
    const partnerProfile = partnerProfileRes.body as {
      id: string;
      status: string;
      isOnline: boolean;
      completedJobs: number;
    };
    expect(partnerProfile.status).toBe(PartnerStatus.APPROVED);
    partnerProfileId = partnerProfile.id;
    initialPartnerCompletedJobs = partnerProfile.completedJobs;
    initialPartnerOnline = partnerProfile.isOnline;
  });

  it('completes end-to-end quote, idempotent booking, mock payment, partner wash execution, invoice, review, and support reply', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    // 1. Discover services, customer vehicles & addresses
    const [servicesRes, vehiclesRes, addressesRes] = await Promise.all([
      request(server)
        .get(`${API_PREFIX}/services?vehicleType=CAR&pageSize=30`)
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(200),
      request(server)
        .get(`${API_PREFIX}/vehicles`)
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(200),
      request(server)
        .get(`${API_PREFIX}/addresses`)
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(200),
    ]);

    const services = (servicesRes.body as { items: Array<{ id: string; basePriceMinor: number }> }).items;
    const vehicles = (vehiclesRes.body as { items: Array<{ id: string; type: string }> }).items;
    const addresses = (
      addressesRes.body as { items: Array<{ id: string; postalCode: string; serviceAreaId: string | null }> }
    ).items;

    const carService = services.find((s) => s.basePriceMinor >= 29900) ?? services[0];
    const carVehicle = vehicles.find((v) => v.type === 'CAR') ?? vehicles[0];
    const address = addresses[0];
    expect(carService).toBeDefined();
    expect(carVehicle).toBeDefined();
    expect(address).toBeDefined();
    if (!carService || !carVehicle || !address) return;

    // Resolve service area & ensure tomorrow has open slots via admin slot generator
    const serviceabilityRes = await request(server)
      .get(`${API_PREFIX}/service-areas/check?postalCode=${encodeURIComponent(address.postalCode)}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    const areaId =
      address.serviceAreaId ??
      (serviceabilityRes.body as { area?: { id: string } | null }).area?.id;
    expect(areaId).toBeTruthy();

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const tomorrowYmd = tomorrow.toISOString().slice(0, 10);

    await request(server)
      .post(`${API_PREFIX}/admin/service-areas/${areaId}/slots`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fromDate: tomorrowYmd,
        days: 2,
        startHour: 8,
        endHour: 18,
        intervalMinutes: 60,
        capacity: 5,
      })
      .expect((r) => {
        if (r.status !== 200 && r.status !== 201) {
          throw new Error(`Expected slot generator 200/201, got ${r.status}`);
        }
      });

    // 2. Check customer slot availability
    const availRes = await request(server)
      .get(`${API_PREFIX}/availability`)
      .query({ serviceId: carService.id, date: tomorrowYmd, addressId: address.id })
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    const days = (availRes.body as { days: Array<{ date: string; slots: Array<{ startTime: string; available: boolean }> }> }).days;
    const slots = days.flatMap((d) => d.slots);
    const openSlot = slots.find((s) => s.available);
    expect(openSlot).toBeDefined();
    if (!openSlot) return;

    const slotRecord = await prisma.availabilitySlot.findFirst({
      where: {
        serviceAreaId: areaId ?? undefined,
        startTime: new Date(openSlot.startTime),
      },
      select: { id: true },
    });
    if (slotRecord) bookedSlotId = slotRecord.id;

    // 3. Validate coupon & quote price with minor unit discount check
    const couponRes = await request(server)
      .post(`${API_PREFIX}/coupons/validate`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        code: 'WELCOME150',
        serviceId: carService.id,
        vehicleId: carVehicle.id,
      });
    expect([200, 201]).toContain(couponRes.status);
    expect((couponRes.body as { valid: boolean }).valid).toBe(true);

    const quoteRes = await request(server)
      .post(`${API_PREFIX}/pricing/quote`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        serviceId: carService.id,
        vehicleId: carVehicle.id,
        addressId: address.id,
        couponCode: 'WELCOME150',
      });
    expect([200, 201]).toContain(quoteRes.status);
    const quoteBody = (quoteRes.body as { breakdown: { discountMinor: number; totalMinor: number } }).breakdown;
    expect(quoteBody.discountMinor).toBe(15000);
    expect(quoteBody.totalMinor).toBeGreaterThan(0);

    // 4. Put partner online cleanly before payment confirmation triggers autoAssign
    await request(server)
      .post(`${API_PREFIX}/partner/duty`)
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({
        isOnline: true,
        location: { latitude: 12.9716, longitude: 77.5946 },
      })
      .expect((r) => {
        if (r.status !== 200 && r.status !== 201) {
          throw new Error(`Partner duty toggle failed: ${r.status}`);
        }
      });

    // 5. Create booking idempotently
    const idempotencyKey = `e2e-booking-${Date.now()}`;
    const bookingPayload = {
      serviceId: carService.id,
      vehicleId: carVehicle.id,
      addressId: address.id,
      scheduledStart: openSlot.startTime,
      couponCode: 'WELCOME150',
      paymentMethod: PaymentMethod.UPI,
      notes: 'E2E automated verification booking',
      idempotencyKey,
    };

    const createRes1 = await request(server)
      .post(`${API_PREFIX}/bookings`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send(bookingPayload);
    if (![200, 201].includes(createRes1.status)) {
      throw new Error(`POST /bookings failed (${createRes1.status}): ${JSON.stringify(createRes1.body)}`);
    }
    const booking1 = (createRes1.body as { booking: { id: string; reference: string; status: string } }).booking;
    expect(booking1.status).toBe(BookingStatus.PENDING_PAYMENT);
    createdBookingId = booking1.id;

    // Replay with same idempotency key must return exact same booking
    const createRes2 = await request(server)
      .post(`${API_PREFIX}/bookings`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send(bookingPayload);
    expect([200, 201]).toContain(createRes2.status);
    const booking2 = (createRes2.body as { booking: { id: string } }).booking;
    expect(booking2.id).toBe(booking1.id);

    // 6. Open payment order & simulate gateway success
    const orderRes = await request(server)
      .post(`${API_PREFIX}/payments/create-order`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ bookingId: booking1.id });
    expect([200, 201]).toContain(orderRes.status);
    const orderBody = orderRes.body as {
      paymentId: string;
      providerOrderId: string | null;
    };

    const simRes = await request(server)
      .post(`${API_PREFIX}/payments/dev/simulate`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ paymentId: orderBody.paymentId, outcome: 'success' });
    if (![200, 201].includes(simRes.status)) {
      throw new Error(`POST /payments/dev/simulate failed (${simRes.status}): ${JSON.stringify(simRes.body)}`);
    }
    expect((simRes.body as { verified: boolean }).verified).toBe(true);

    // Confirm booking state & ensure partner assignment exists
    const afterPayRes = await request(server)
      .get(`${API_PREFIX}/bookings/${booking1.id}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    const afterPayStatus = (afterPayRes.body as { status: string }).status;
    expect([
      BookingStatus.CONFIRMED,
      BookingStatus.ASSIGNED,
      BookingStatus.NO_PARTNER_FOUND,
    ]).toContain(afterPayStatus);

    if (afterPayStatus !== BookingStatus.ASSIGNED) {
      await request(server)
        .post(`${API_PREFIX}/admin/bookings/${booking1.id}/assign`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ partnerId: partnerProfileId })
        .expect((r) => {
          if (r.status !== 200 && r.status !== 201) {
            throw new Error(`Admin assign failed: ${r.status}`);
          }
        });
    }

    // 7. Partner locates job, accepts offer if offered, transitions through wash lifecycle & photos
    const partnerJobsRes = await request(server)
      .get(`${API_PREFIX}/partner/jobs?scope=all&pageSize=50`)
      .set('Authorization', `Bearer ${partnerToken}`)
      .expect(200);
    const matchingJob = (
      partnerJobsRes.body as {
        jobs: Array<{ assignmentId: string; bookingId: string; assignmentStatus: string }>;
      }
    ).jobs.find((j) => j.bookingId === booking1.id);
    expect(matchingJob).toBeDefined();
    if (!matchingJob) return;

    if (matchingJob.assignmentStatus === 'OFFERED') {
      await request(server)
        .post(`${API_PREFIX}/partner/jobs/${matchingJob.assignmentId}/accept`)
        .set('Authorization', `Bearer ${partnerToken}`)
        .send({})
        .expect((r) => {
          if (r.status !== 200 && r.status !== 201) {
            throw new Error(`Partner accept failed: ${r.status}`);
          }
        });
    }

    for (const nextStatus of [
      BookingStatus.TRAVELLING,
      BookingStatus.ARRIVED,
      BookingStatus.IN_PROGRESS,
    ]) {
      await request(server)
        .post(`${API_PREFIX}/partner/jobs/${matchingJob.assignmentId}/status`)
        .set('Authorization', `Bearer ${partnerToken}`)
        .send({ status: nextStatus })
        .expect((r) => {
          if (r.status !== 200 && r.status !== 201) {
            throw new Error(`Partner move to ${nextStatus} failed: ${r.status}`);
          }
        });
    }

    for (const kind of ['BEFORE', 'AFTER'] as const) {
      await request(server)
        .post(`${API_PREFIX}/partner/jobs/${matchingJob.assignmentId}/photos`)
        .set('Authorization', `Bearer ${partnerToken}`)
        .send({
          kind,
          contentBase64: TINY_PNG_BASE64,
          contentType: 'image/png',
          fileName: `e2e-${kind.toLowerCase()}.png`,
        })
        .expect((r) => {
          if (r.status !== 200 && r.status !== 201) {
            throw new Error(`Photo upload ${kind} failed: ${r.status}`);
          }
        });
    }

    const completeRes = await request(server)
      .post(`${API_PREFIX}/partner/jobs/${matchingJob.assignmentId}/status`)
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({ status: BookingStatus.COMPLETED });
    expect([200, 201]).toContain(completeRes.status);
    expect((completeRes.body as { status: string }).status).toBe(BookingStatus.COMPLETED);

    // 8. Verify partner earnings ledger settled cleanly & admin dashboard/customer endpoints work
    const earningsRes = await request(server)
      .get(`${API_PREFIX}/partner/earnings?page=1&pageSize=10`)
      .set('Authorization', `Bearer ${partnerToken}`)
      .expect(200);
    const earningsBody = earningsRes.body as {
      entries: Array<{ bookingId: string | null; amountMinor: number }>;
    };
    const bookingEntries = earningsBody.entries.filter((e) => e.bookingId === booking1.id);
    expect(bookingEntries.length).toBeGreaterThanOrEqual(1);
    const netBookingDelta = bookingEntries.reduce((sum, entry) => sum + entry.amountMinor, 0);
    expect(netBookingDelta).toBeGreaterThan(0);
    expect(bookingEntries.some((entry) => entry.amountMinor > 0)).toBe(true);

    const adminDashboard = await request(server)
      .get(`${API_PREFIX}/admin/dashboard`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect((adminDashboard.body as { bookings: { total: number } }).bookings.total).toBeGreaterThanOrEqual(1);

    const adminCustomerDetail = await request(server)
      .get(`${API_PREFIX}/admin/customers/${customerUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const customerDetailBody = adminCustomerDetail.body as {
      phone: string;
      recentBookings: Array<{ id: string }>;
    };
    expect(customerDetailBody.phone).toBe('+919000000003');
    expect(customerDetailBody.recentBookings.some((b) => b.id === booking1.id)).toBe(true);

    // 9. Verify booking invoice, review submission, and support ticket + admin reply
    const invoiceRes = await request(server)
      .get(`${API_PREFIX}/bookings/${booking1.id}/invoice`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(invoiceRes.text).toContain(booking1.reference);

    const reviewRes = await request(server)
      .post(`${API_PREFIX}/reviews`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        bookingId: booking1.id,
        rating: 5,
        comment: 'Spotless wash and timely service.',
      });
    expect([200, 201]).toContain(reviewRes.status);

    const ticketRes = await request(server)
      .post(`${API_PREFIX}/support/tickets`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        category: SupportTicketCategory.BOOKING,
        subject: 'E2E Verification Follow-up',
        description: 'Automated integration test support ticket verification.',
        bookingId: booking1.id,
      });
    expect([200, 201]).toContain(ticketRes.status);
    const ticketBody = ticketRes.body as { id: string };
    createdTicketId = ticketBody.id;

    const replyRes = await request(server)
      .post(`${API_PREFIX}/admin/tickets/${createdTicketId}/messages`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ body: 'Operations reviewed and closed this E2E check.' });
    expect([200, 201]).toContain(replyRes.status);

    const resolveRes = await request(server)
      .post(`${API_PREFIX}/admin/tickets/${createdTicketId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: SupportTicketStatus.RESOLVED });
    expect([200, 201]).toContain(resolveRes.status);
    expect((resolveRes.body as { status: string }).status).toBe(SupportTicketStatus.RESOLVED);

    // Keep linter happy about partnerUserId usage
    expect(partnerUserId).toBeTruthy();
  }, 45000);
});
