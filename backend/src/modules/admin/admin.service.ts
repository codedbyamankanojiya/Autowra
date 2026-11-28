import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import type {
  AdminBookingRow,
  AdminCustomerRow,
  AdminDashboardMetrics,
  AdminPartnerRow,
  AdminReport,
  AuthSession,
  AuthUser,
  BookingDetail,
  BusinessSettings,
  Coupon,
  IsoDateTime,
  LedgerEntry,
  Paginated,
  PartnerPayout,
  PartnerProfile,
  Refund,
  Service,
  ServiceArea,
  SubscriptionPlan,
  SupportTicket,
  Review,
  AuditLogEntry,
  BookingStatus,
  PaymentStatus,
  PartnerStatus,
} from '@autowra/shared-types';
import { ApiErrorCode } from '@autowra/shared-types';
import type {
  AdminApprovePartnerInput,
  AdminAssignBookingInput,
  AdminBroadcastNotificationInput,
  AdminCancelBookingInput,
  AdminCreateAdminInput,
  AdminCreatePayoutInput,
  AdminDashboardQueryInput,
  AdminListAuditLogsQueryInput,
  AdminListBookingsQueryInput,
  AdminListCustomersQueryInput,
  AdminListPartnersQueryInput,
  AdminListPaymentsQueryInput,
  AdminListTicketsQueryInput,
  AdminReportsQueryInput,
  AdminReviewDocumentInput,
  AdminUpdatePayoutInput,
  AdminUpdateSettingsInput,
  UpsertAddonInput,
  UpsertCouponInput,
  UpsertServiceAreaInput,
  UpsertServiceInput,
  UpsertSubscriptionPlanInput,
  AdminLoginInput,
} from '@autowra/validation';
import { AppError } from '../../common/app-error';
import { normalisePhone } from '../../common/identifiers';
import { paginate, resolvePagination } from '../../common/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthService, type RequestMeta } from '../auth/auth.service';
import {
  loadBookingDetailOrThrow,
  toBookingDetail,
} from '../bookings/booking-mapper';
import { writeStatusHistory } from '../bookings/booking-status';
import { toAreaDto, toServiceDto } from '../catalog/catalog.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AssignmentService } from '../partner/assignment.service';
import { partnerProfileInclude, toPartnerProfile } from '../partner/partner.mapper';
import { PaymentsService, toRefundDto } from '../payments/payments.service';
import { SettingsService } from '../settings/settings.service';
import { toSubscriptionPlan } from '../subscriptions/subscription.mapper';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly assignment: AssignmentService,
    private readonly payments: PaymentsService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  /* ------------------------------------------------------------------ */
  /* Auth                                                               */
  /* ------------------------------------------------------------------ */

  async login(input: AdminLoginInput, meta: RequestMeta = {}): Promise<AuthSession> {
    return this.auth.adminLogin(input, meta);
  }

  /* ------------------------------------------------------------------ */
  /* Dashboard Metrics                                                  */
  /* ------------------------------------------------------------------ */

  async getDashboard(query: AdminDashboardQueryInput = { rangeDays: 30 }): Promise<AdminDashboardMetrics> {
    const rangeDays = query.rangeDays ?? 30;
    const since = new Date(Date.now() - rangeDays * 86_400_000);
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      allBookings,
      todayBookings,
      upcomingBookings,
      completedBookings,
      cancelledBookings,
      unassignedBookings,
      statusGroups,
      capturedPayments,
      pendingPayments,
      refundedPayments,
      partnersTotal,
      partnersApproved,
      partnersPending,
      partnersOnline,
      customersTotal,
      newCustomers,
      openTickets,
      lowReviews,
      allReviews,
      pendingPayouts,
    ] = await Promise.all([
      this.prisma.booking.count(),
      this.prisma.booking.count({ where: { scheduledStart: { gte: startOfToday } } }),
      this.prisma.booking.count({
        where: {
          scheduledStart: { gte: new Date() },
          status: { in: ['CONFIRMED', 'ASSIGNED', 'PARTNER_ACCEPTED'] },
        },
      }),
      this.prisma.booking.count({ where: { status: 'COMPLETED' } }),
      this.prisma.booking.count({ where: { status: 'CANCELLED' } }),
      this.prisma.booking.count({ where: { status: { in: ['CONFIRMED', 'NO_PARTNER_FOUND'] } } }),
      this.prisma.booking.groupBy({ by: ['status'], _count: { id: true } }),
      this.prisma.payment.aggregate({
        where: { status: 'PAID', createdAt: { gte: since } },
        _sum: { amountMinor: true },
        _count: { id: true },
      }),
      this.prisma.payment.aggregate({
        where: { status: 'PENDING' },
        _sum: { amountMinor: true },
      }),
      this.prisma.refund.aggregate({
        where: { status: 'COMPLETED', createdAt: { gte: since } },
        _sum: { amountMinor: true },
      }),
      this.prisma.partnerProfile.count(),
      this.prisma.partnerProfile.count({ where: { status: 'APPROVED' } }),
      this.prisma.partnerProfile.count({ where: { status: 'PENDING_VERIFICATION' } }),
      this.prisma.partnerProfile.count({ where: { isOnline: true } }),
      this.prisma.customerProfile.count(),
      this.prisma.customerProfile.count({ where: { createdAt: { gte: since } } }),
      this.prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      this.prisma.review.count({ where: { rating: { lte: 2 } } }),
      this.prisma.review.aggregate({ _avg: { rating: true } }),
      this.prisma.payout.aggregate({
        where: { status: 'PENDING' },
        _sum: { amountMinor: true },
      }),
    ]);

    const byStatus = {} as Record<BookingStatus, number>;
    for (const group of statusGroups) {
      byStatus[group.status as BookingStatus] = group._count.id;
    }

    const collectedMinor = capturedPayments._sum.amountMinor ?? 0;
    const paidCount = capturedPayments._count.id;
    const averageOrderValueMinor = paidCount > 0 ? Math.round(collectedMinor / paidCount) : 0;

    return {
      generatedAt: new Date().toISOString() as IsoDateTime,
      rangeDays,
      bookings: {
        total: allBookings,
        today: todayBookings,
        upcoming: upcomingBookings,
        completed: completedBookings,
        cancelled: cancelledBookings,
        unassigned: unassignedBookings,
        byStatus,
      },
      revenue: {
        currency: 'INR',
        collectedMinor,
        pendingMinor: pendingPayments._sum.amountMinor ?? 0,
        refundedMinor: refundedPayments._sum.amountMinor ?? 0,
        averageOrderValueMinor,
      },
      partners: {
        total: partnersTotal,
        approved: partnersApproved,
        pendingVerification: partnersPending,
        online: partnersOnline,
      },
      customers: {
        total: customersTotal,
        newInRange: newCustomers,
        repeatRate: 0,
      },
      operations: {
        openTickets,
        lowRatedBookings: lowReviews,
        averageRating: Number((allReviews._avg.rating ?? 5.0).toFixed(1)),
        pendingPayoutMinor: pendingPayouts._sum.amountMinor ?? 0,
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Bookings Management                                                */
  /* ------------------------------------------------------------------ */

  async listBookings(query: AdminListBookingsQueryInput) {
    const paging = resolvePagination(query);
    const where: Prisma.BookingWhereInput = {};

    if (query.status) where.status = query.status as never;
    if (query.areaId) where.serviceAreaId = query.areaId;
    if (query.partnerId) {
      where.assignments = { some: { partnerId: query.partnerId, status: { in: ['ACCEPTED', 'OFFERED', 'COMPLETED'] } } };
    }
    if (query.from || query.to) {
      where.scheduledStart = {
        gte: query.from ? new Date(query.from) : undefined,
        lte: query.to ? new Date(query.to) : undefined,
      };
    }
    if (query.unassignedOnly) {
      where.status = { in: ['CONFIRMED', 'NO_PARTNER_FOUND'] };
    }
    if (query.search) {
      where.OR = [
        { reference: { contains: query.search, mode: 'insensitive' } },
        { customer: { name: { contains: query.search, mode: 'insensitive' } } },
        { customer: { phone: { contains: query.search } } },
      ];
    }

    const [total, records] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        skip: paging.skip,
        take: paging.take,
        orderBy: { scheduledStart: 'desc' },
        include: {
          customer: { select: { name: true, phone: true } },
          payments: { select: { status: true }, orderBy: { createdAt: 'desc' }, take: 1 },
          assignments: {
            where: { status: { in: ['ACCEPTED', 'OFFERED', 'COMPLETED'] } },
            include: { partner: { select: { fullName: true } } },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
          _count: { select: { items: true } },
        },
      }),
    ]);

    const items: AdminBookingRow[] = records.map((b) => ({
      id: b.id,
      reference: b.reference,
      customerName: b.customer?.name ?? null,
      customerPhone: b.customer?.phone ?? '',
      status: b.status as BookingStatus,
      paymentStatus: (b.payments[0]?.status ?? 'PENDING') as PaymentStatus,
      scheduledStart: b.scheduledStart.toISOString() as IsoDateTime,
      totalMinor: b.totalMinor,
      currency: b.currency,
      areaName: null,
      partnerName: b.assignments[0]?.partner.fullName ?? null,
      itemCount: b._count.items,
    }));

    return paginate(items, total, paging);
  }

  async getBooking(id: string): Promise<BookingDetail> {
    const record = await loadBookingDetailOrThrow(this.prisma, id);
    const settings = await this.settings.get();
    return toBookingDetail(record, { maxReschedulesPerBooking: settings.maxReschedulesPerBooking });
  }

  async assignBooking(bookingId: string, input: AdminAssignBookingInput, actorUserId: string): Promise<BookingDetail> {
    if (input.autoAssign) {
      await this.assignment.autoAssign(bookingId, { actorUserId });
    } else if (input.partnerId) {
      await this.assignment.offerTo(bookingId, input.partnerId, {
        actorUserId,
        note: input.note ?? 'Manually assigned by operations.',
      });
    }

    return this.getBooking(bookingId);
  }

  async cancelBooking(bookingId: string, input: AdminCancelBookingInput, actorUserId: string): Promise<BookingDetail> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { payments: { where: { status: 'PAID' }, orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    if (!booking) throw AppError.notFound('Booking not found.');
    if (booking.status === 'COMPLETED' || booking.status === 'CANCELLED') {
      throw AppError.conflict('INVALID_STATUS_TRANSITION', 'This booking cannot be cancelled.');
    }

    await this.prisma.runWithRetry(async (tx) => {
      await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancellationReason: input.reason,
          cancelledByUserId: actorUserId,
        },
      });

      await writeStatusHistory(tx, {
        bookingId,
        status: 'CANCELLED',
        actorRole: 'ADMIN',
        actorUserId,
        note: input.reason,
      });

      await tx.partnerAssignment.updateMany({
        where: { bookingId, status: { in: ['OFFERED', 'ACCEPTED'] } },
        data: { status: 'CANCELLED', respondedAt: new Date(), rejectionReason: 'Cancelled by operations.' },
      });

      if (booking.slotId) {
        await tx.availabilitySlot.update({
          where: { id: booking.slotId },
          data: { booked: { decrement: 1 } },
        });
      }

      if (booking.subscriptionId) {
        await tx.subscriptionUsage.deleteMany({ where: { bookingId } });
        await tx.customerSubscription.update({
          where: { id: booking.subscriptionId },
          data: { visitsUsed: { decrement: 1 } },
        });
      }
    });

    if (input.refundAmountMinor && input.refundAmountMinor > 0) {
      await this.payments.refundForCancellation({
        bookingId,
        amountMinor: input.refundAmountMinor,
        reason: input.reason,
        requestedByUserId: actorUserId,
        requestedByRole: 'ADMIN',
      });
    }

    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'STATUS_CHANGE',
      entity: 'Booking',
      entityId: bookingId,
      summary: `Booking ${booking.reference} cancelled by operations: ${input.reason}`,
    });

    return this.getBooking(bookingId);
  }

  async exportBookingsCsv(query: AdminListBookingsQueryInput): Promise<string> {
    const list = await this.listBookings({ ...query, pageSize: 2000, page: 1 });
    const headers = [
      'Reference',
      'Customer Name',
      'Customer Phone',
      'Status',
      'Payment Status',
      'Scheduled Start',
      'Total (INR)',
      'Service Area',
      'Partner Name',
    ];
    const rows = list.items.map((b) => [
      b.reference,
      `"${b.customerName ?? ''}"`,
      b.customerPhone,
      b.status,
      b.paymentStatus,
      b.scheduledStart,
      (b.totalMinor / 100).toFixed(2),
      `"${b.areaName ?? ''}"`,
      `"${b.partnerName ?? ''}"`,
    ]);
    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }

  /* ------------------------------------------------------------------ */
  /* Customer Management                                                */
  /* ------------------------------------------------------------------ */

  async listCustomers(query: AdminListCustomersQueryInput) {
    const paging = resolvePagination(query);
    const where: Prisma.CustomerProfileWhereInput = {};

    if (query.search) {
      where.OR = [
        { user: { name: { contains: query.search, mode: 'insensitive' } } },
        { user: { phone: { contains: query.search } } },
        { user: { email: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    const [total, profiles] = await Promise.all([
      this.prisma.customerProfile.count({ where }),
      this.prisma.customerProfile.findMany({
        where,
        skip: paging.skip,
        take: paging.take,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            include: {
              _count: { select: { vehicles: true, bookings: true } },
              bookings: {
                where: { status: 'COMPLETED' },
                select: { totalMinor: true },
              },
            },
          },
        },
      }),
    ]);

    const items: AdminCustomerRow[] = profiles.map((p) => {
      const spend = p.user.bookings.reduce((sum, b) => sum + b.totalMinor, 0);
      return {
        id: p.id,
        name: p.user.name,
        phone: p.user.phone,
        email: p.user.email,
        bookingCount: p.user._count.bookings,
        lifetimeSpendMinor: spend,
        vehicles: p.user._count.vehicles,
        lastBookingAt: null,
        createdAt: p.createdAt.toISOString() as IsoDateTime,
      };
    });

    return paginate(items, total, paging);
  }

  /* ------------------------------------------------------------------ */
  /* Partner Management & Verification                                  */
  /* ------------------------------------------------------------------ */

  async listPartners(query: AdminListPartnersQueryInput) {
    const paging = resolvePagination(query);
    const where: Prisma.PartnerProfileWhereInput = {};

    if (query.status) where.status = query.status as never;
    if (query.search) {
      where.OR = [
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { user: { phone: { contains: query.search } } },
      ];
    }

    const [total, partners] = await Promise.all([
      this.prisma.partnerProfile.count({ where }),
      this.prisma.partnerProfile.findMany({
        where,
        skip: paging.skip,
        take: paging.take,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { phone: true } },
          serviceAreas: { include: { serviceArea: { select: { name: true } } } },
          documents: { where: { status: 'PENDING' }, select: { id: true } },
          assignments: { where: { status: 'COMPLETED' }, select: { id: true } },
        },
      }),
    ]);

    const items: AdminPartnerRow[] = partners.map((p) => ({
      id: p.id,
      fullName: p.fullName,
      phone: p.user.phone,
      status: p.status as PartnerStatus,
      isOnline: p.isOnline,
      rating: p.rating,
      completedJobs: p.assignments.length,
      areas: p.serviceAreas.map((sa) => sa.serviceArea.name),
      pendingDocuments: p.documents.length,
      createdAt: p.createdAt.toISOString() as IsoDateTime,
    }));

    return paginate(items, total, paging);
  }

  async getPartner(id: string): Promise<PartnerProfile> {
    const partner = await this.prisma.partnerProfile.findUnique({
      where: { id },
      include: partnerProfileInclude,
    });
    if (!partner) throw AppError.notFound('Partner not found.');
    return toPartnerProfile(partner);
  }

  async approvePartner(id: string, input: AdminApprovePartnerInput, actorUserId: string): Promise<PartnerProfile> {
    const partner = await this.prisma.partnerProfile.findUnique({
      where: { id },
      include: { user: true },
    });
    if (!partner) throw AppError.notFound('Partner not found.');

    const newStatus = input.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';

    await this.prisma.partnerProfile.update({
      where: { id },
      data: {
        status: newStatus,
      },
    });

    if (input.rejectedDocumentIds && input.rejectedDocumentIds.length > 0) {
      await this.prisma.partnerDocument.updateMany({
        where: { id: { in: input.rejectedDocumentIds }, partnerId: id },
        data: { status: 'REJECTED', reviewNote: input.note ?? 'Document rejected by compliance.' },
      });
    }

    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: input.decision === 'APPROVE' ? 'APPROVE' : 'REJECT',
      entity: 'PartnerProfile',
      entityId: id,
      summary: `Partner ${partner.fullName} verification ${newStatus.toLowerCase()} by compliance.`,
      metadata: { note: input.note },
    });

    return this.getPartner(id);
  }

  async reviewPartnerDocument(
    partnerId: string,
    documentId: string,
    input: AdminReviewDocumentInput,
    actorUserId: string,
  ): Promise<PartnerProfile> {
    const doc = await this.prisma.partnerDocument.findUnique({ where: { id: documentId } });
    if (!doc || doc.partnerId !== partnerId) throw AppError.notFound('Document not found.');

    await this.prisma.partnerDocument.update({
      where: { id: documentId },
      data: {
        status: input.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
        reviewNote: input.decision === 'REJECT' ? input.note : null,
        reviewedAt: new Date(),
        reviewedByUserId: actorUserId,
      },
    });

    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: input.decision === 'APPROVE' ? 'APPROVE' : 'REJECT',
      entity: 'PartnerDocument',
      entityId: documentId,
      summary: `Partner document ${doc.type} marked ${input.decision.toLowerCase()}.`,
    });

    return this.getPartner(partnerId);
  }

  /* ------------------------------------------------------------------ */
  /* Services & Addons                                                  */
  /* ------------------------------------------------------------------ */

  async listServices(): Promise<{ items: Service[] }> {
    const list = await this.prisma.service.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { category: true, sizePrices: true, addonLinks: { include: { addon: true } } },
    });
    return { items: list.map((s) => toServiceDto(s as never)) };
  }

  async createService(input: UpsertServiceInput, actorUserId: string): Promise<Service> {
    const created = await this.prisma.service.create({
      data: {
        categoryId: input.categoryId,
        slug: input.slug,
        name: input.name,
        shortDescription: input.shortDescription,
        description: input.description,
        vehicleType: input.vehicleType as never,
        eligibleVehicleSizes: input.eligibleVehicleSizes as never[],
        includedTasks: input.includedTasks,
        basePriceMinor: input.basePriceMinor,
        durationMinutes: input.durationMinutes,
        taxPercent: input.taxPercent,
        isPopular: input.isPopular,
        isActive: input.isActive,
        sortOrder: input.sortOrder,
        imageUrl: input.imageUrl,
        sizePrices: {
          create: input.sizePrices.map((sp) => ({
            vehicleSize: sp.vehicleSize as never,
            priceMinor: sp.priceMinor,
          })),
        },
        addonLinks: {
          create: input.addonIds.map((addonId) => ({ addonId })),
        },
      },
      include: { category: true, sizePrices: true, addonLinks: { include: { addon: true } } },
    });

    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'CREATE',
      entity: 'Service',
      entityId: created.id,
      summary: `Created service ${created.name}`,
    });

    return toServiceDto(created as never);
  }

  async updateService(id: string, input: UpsertServiceInput, actorUserId: string): Promise<Service> {
    await this.prisma.runWithRetry(async (tx) => {
      await tx.serviceSizePrice.deleteMany({ where: { serviceId: id } });
      await tx.serviceAddonLink.deleteMany({ where: { serviceId: id } });

      await tx.service.update({
        where: { id },
        data: {
          categoryId: input.categoryId,
          slug: input.slug,
          name: input.name,
          shortDescription: input.shortDescription,
          description: input.description,
          vehicleType: input.vehicleType as never,
          eligibleVehicleSizes: input.eligibleVehicleSizes as never[],
          includedTasks: input.includedTasks,
          basePriceMinor: input.basePriceMinor,
          durationMinutes: input.durationMinutes,
          taxPercent: input.taxPercent,
          isPopular: input.isPopular,
          isActive: input.isActive,
          sortOrder: input.sortOrder,
          imageUrl: input.imageUrl,
          sizePrices: {
            create: input.sizePrices.map((sp) => ({
              vehicleSize: sp.vehicleSize as never,
              priceMinor: sp.priceMinor,
            })),
          },
          addonLinks: {
            create: input.addonIds.map((addonId) => ({ addonId })),
          },
        },
      });
    });

    const updated = await this.prisma.service.findUniqueOrThrow({
      where: { id },
      include: { category: true, sizePrices: true, addonLinks: { include: { addon: true } } },
    });

    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'UPDATE',
      entity: 'Service',
      entityId: id,
      summary: `Updated service ${updated.name}`,
    });

    return toServiceDto(updated as never);
  }

  async deleteService(id: string, actorUserId: string): Promise<{ success: boolean }> {
    await this.prisma.service.update({ where: { id }, data: { isActive: false } });
    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'DELETE',
      entity: 'Service',
      entityId: id,
      summary: `Deactivated service ${id}`,
    });
    return { success: true };
  }

  async listAddons(): Promise<{ items: Service['addons'] }> {
    const list = await this.prisma.serviceAddon.findMany({ orderBy: { name: 'asc' } });
    return {
      items: list.map((a) => ({
        id: a.id,
        slug: a.slug,
        name: a.name,
        description: a.description,
        priceMinor: a.priceMinor,
        durationMinutes: a.durationMinutes,
        isActive: a.isActive,
      })),
    };
  }

  async createAddon(input: UpsertAddonInput, actorUserId: string) {
    const created = await this.prisma.serviceAddon.create({ data: input });
    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'CREATE',
      entity: 'ServiceAddon',
      entityId: created.id,
      summary: `Created addon ${created.name}`,
    });
    return created;
  }

  async updateAddon(id: string, input: UpsertAddonInput, actorUserId: string) {
    const updated = await this.prisma.serviceAddon.update({ where: { id }, data: input });
    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'UPDATE',
      entity: 'ServiceAddon',
      entityId: id,
      summary: `Updated addon ${updated.name}`,
    });
    return updated;
  }

  /* ------------------------------------------------------------------ */
  /* Service Areas                                                      */
  /* ------------------------------------------------------------------ */

  async listAreas(): Promise<{ items: ServiceArea[] }> {
    const list = await this.prisma.serviceArea.findMany({ orderBy: { name: 'asc' } });
    return { items: list.map(toAreaDto) };
  }

  async createArea(input: UpsertServiceAreaInput, actorUserId: string): Promise<ServiceArea> {
    const created = await this.prisma.serviceArea.create({
      data: {
        name: input.name,
        city: input.city,
        state: input.state,
        postalCodes: input.postalCodes,
        status: input.status as never,
        boundary: (input.boundary ?? []) as unknown as Prisma.InputJsonValue,
      },
    });
    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'CREATE',
      entity: 'ServiceArea',
      entityId: created.id,
      summary: `Created service area ${created.name}`,
    });
    return toAreaDto(created);
  }

  async updateArea(id: string, input: UpsertServiceAreaInput, actorUserId: string): Promise<ServiceArea> {
    const updated = await this.prisma.serviceArea.update({
      where: { id },
      data: {
        name: input.name,
        city: input.city,
        state: input.state,
        postalCodes: input.postalCodes,
        status: input.status as never,
        boundary: (input.boundary ?? []) as unknown as Prisma.InputJsonValue,
      },
    });
    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'UPDATE',
      entity: 'ServiceArea',
      entityId: id,
      summary: `Updated service area ${updated.name}`,
    });
    return toAreaDto(updated);
  }

  /* ------------------------------------------------------------------ */
  /* Coupons & Subscriptions                                            */
  /* ------------------------------------------------------------------ */

  async listCoupons(query: { page?: number; pageSize?: number; search?: string }): Promise<Paginated<Coupon>> {
    const paging = resolvePagination(query);
    const where: Prisma.CouponWhereInput = {};
    if (query.search) {
      where.OR = [
        { code: { contains: query.search, mode: 'insensitive' } },
        { title: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const [total, list] = await Promise.all([
      this.prisma.coupon.count({ where }),
      this.prisma.coupon.findMany({ where, skip: paging.skip, take: paging.take, orderBy: { createdAt: 'desc' } }),
    ]);

    const items: Coupon[] = list.map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      description: c.description,
      type: c.type as never,
      value: c.value,
      maxDiscountMinor: c.maxDiscountMinor,
      minOrderMinor: c.minOrderMinor,
      appliesToVehicleType: c.appliesToVehicleType as never,
      firstBookingOnly: c.firstBookingOnly,
      isActive: c.isActive,
      startsAt: c.startsAt.toISOString() as IsoDateTime,
      endsAt: c.endsAt ? (c.endsAt.toISOString() as IsoDateTime) : null,
      usageLimitTotal: c.usageLimitTotal,
      usageLimitPerCustomer: c.usageLimitPerCustomer,
      usedCount: c.usedCount,
    }));

    return paginate(items, total, paging);
  }

  async createCoupon(input: UpsertCouponInput, actorUserId: string): Promise<Coupon> {
    const created = await this.prisma.coupon.create({
      data: {
        ...input,
        type: input.type as never,
        appliesToVehicleType: input.appliesToVehicleType as never,
        startsAt: new Date(input.startsAt),
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
      },
    });
    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'CREATE',
      entity: 'Coupon',
      entityId: created.id,
      summary: `Created promo code ${created.code}`,
    });
    return {
      ...created,
      type: created.type as never,
      appliesToVehicleType: created.appliesToVehicleType as never,
      startsAt: created.startsAt.toISOString() as IsoDateTime,
      endsAt: created.endsAt ? (created.endsAt.toISOString() as IsoDateTime) : null,
    };
  }

  async updateCoupon(id: string, input: UpsertCouponInput, actorUserId: string): Promise<Coupon> {
    const updated = await this.prisma.coupon.update({
      where: { id },
      data: {
        ...input,
        type: input.type as never,
        appliesToVehicleType: input.appliesToVehicleType as never,
        startsAt: new Date(input.startsAt),
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
      },
    });
    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'UPDATE',
      entity: 'Coupon',
      entityId: id,
      summary: `Updated coupon ${updated.code}`,
    });
    return {
      ...updated,
      type: updated.type as never,
      appliesToVehicleType: updated.appliesToVehicleType as never,
      startsAt: updated.startsAt.toISOString() as IsoDateTime,
      endsAt: updated.endsAt ? (updated.endsAt.toISOString() as IsoDateTime) : null,
    };
  }

  async listPlans(): Promise<{ items: SubscriptionPlan[] }> {
    const plans = await this.prisma.subscriptionPlan.findMany({ orderBy: { sortOrder: 'asc' } });
    return { items: plans.map(toSubscriptionPlan) };
  }

  async upsertPlan(input: UpsertSubscriptionPlanInput, id?: string, actorUserId?: string): Promise<SubscriptionPlan> {
    const data = {
      slug: input.slug,
      name: input.name,
      description: input.description,
      priceMinor: input.priceMinor,
      validityDays: input.validityDays,
      visitAllowance: input.visitAllowance,
      vehicleType: input.vehicleType as never,
      eligibleServiceSlugs: input.eligibleServiceSlugs,
      benefits: input.benefits,
      isActive: input.isActive,
      sortOrder: input.sortOrder,
    };

    const record = id
      ? await this.prisma.subscriptionPlan.update({ where: { id }, data })
      : await this.prisma.subscriptionPlan.create({ data });

    if (actorUserId) {
      await this.audit.record({
        actorUserId,
        actorRole: 'ADMIN',
        action: id ? 'UPDATE' : 'CREATE',
        entity: 'SubscriptionPlan',
        entityId: record.id,
        summary: `Saved subscription plan ${record.name}`,
      });
    }

    return toSubscriptionPlan(record);
  }

  /* ------------------------------------------------------------------ */
  /* Payments, Refunds, Ledger, Payouts                                 */
  /* ------------------------------------------------------------------ */

  async listPayments(query: AdminListPaymentsQueryInput) {
    const paging = resolvePagination(query);
    const where: Prisma.PaymentWhereInput = {};
    if (query.status) where.status = query.status as never;
    if (query.from || query.to) {
      where.createdAt = {
        gte: query.from ? new Date(query.from) : undefined,
        lte: query.to ? new Date(query.to) : undefined,
      };
    }

    const [total, payments] = await Promise.all([
      this.prisma.payment.count({ where }),
      this.prisma.payment.findMany({
        where,
        skip: paging.skip,
        take: paging.take,
        orderBy: { createdAt: 'desc' },
        include: { booking: { select: { reference: true } } },
      }),
    ]);

    const items = payments.map((p) => ({
      id: p.id,
      bookingReference: p.booking?.reference ?? 'N/A',
      amountMinor: p.amountMinor,
      status: p.status,
      method: p.method,
      createdAt: p.createdAt.toISOString() as IsoDateTime,
    }));

    return paginate(items, total, paging);
  }

  async listRefunds(query: { page?: number; pageSize?: number }): Promise<Paginated<Refund>> {
    const paging = resolvePagination(query);
    const [total, records] = await Promise.all([
      this.prisma.refund.count(),
      this.prisma.refund.findMany({ skip: paging.skip, take: paging.take, orderBy: { createdAt: 'desc' } }),
    ]);
    const items = records.map(toRefundDto);
    return paginate(items, total, paging);
  }

  async createRefund(body: { paymentId: string; amountMinor: number; reason: string }, actorUserId: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id: body.paymentId } });
    if (!payment) throw AppError.notFound('Payment not found.');

    if (payment.bookingId) {
      const refund = await this.payments.refundForCancellation({
        bookingId: payment.bookingId,
        amountMinor: body.amountMinor,
        reason: body.reason,
        requestedByUserId: actorUserId,
        requestedByRole: 'ADMIN',
      });
      if (refund) return refund;
    }

    const created = await this.prisma.refund.create({
      data: {
        paymentId: payment.id,
        bookingId: payment.bookingId ?? 'manual-admin',
        customerId: payment.customerId,
        amountMinor: body.amountMinor,
        status: 'COMPLETED',
        reason: body.reason,
        requestedByUserId: actorUserId,
        requestedByRole: 'ADMIN',
        processedAt: new Date(),
      },
    });

    await this.prisma.payment.update({
      where: { id: payment.id },
      data: { refundedAmountMinor: { increment: body.amountMinor } },
    });

    return toRefundDto(created);
  }

  async listEarnings(query: { page?: number; pageSize?: number; partnerId?: string }) {
    const paging = resolvePagination(query);
    const where: Prisma.PartnerLedgerEntryWhereInput = {};
    if (query.partnerId) where.partnerId = query.partnerId;

    const [total, list] = await Promise.all([
      this.prisma.partnerLedgerEntry.count({ where }),
      this.prisma.partnerLedgerEntry.findMany({
        where,
        skip: paging.skip,
        take: paging.take,
        orderBy: { createdAt: 'desc' },
        include: { booking: { select: { reference: true } } },
      }),
    ]);

    const items: LedgerEntry[] = list.map((e) => ({
      id: e.id,
      type: e.type as never,
      amountMinor: e.amountMinor,
      currency: e.currency,
      description: e.description,
      bookingId: e.bookingId,
      bookingReference: e.booking?.reference ?? null,
      payoutId: e.payoutId,
      balanceAfterMinor: e.balanceAfterMinor,
      createdAt: e.createdAt.toISOString() as IsoDateTime,
    }));

    return {
      items,
      pagination: { page: paging.page, pageSize: paging.pageSize, total, totalPages: Math.ceil(total / paging.pageSize) },
    };
  }

  async listPayouts(query: { page?: number; pageSize?: number; partnerId?: string; status?: string }): Promise<Paginated<PartnerPayout>> {
    const paging = resolvePagination(query);
    const where: Prisma.PayoutWhereInput = {};
    if (query.partnerId) where.partnerId = query.partnerId;
    if (query.status) where.status = query.status as never;

    const [total, payouts] = await Promise.all([
      this.prisma.payout.count({ where }),
      this.prisma.payout.findMany({
        where,
        skip: paging.skip,
        take: paging.take,
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { entries: true } } },
      }),
    ]);

    const items: PartnerPayout[] = payouts.map((p) => ({
      id: p.id,
      status: p.status as never,
      amountMinor: p.amountMinor,
      currency: p.currency,
      periodStart: p.periodStart.toISOString() as IsoDateTime,
      periodEnd: p.periodEnd.toISOString() as IsoDateTime,
      reference: p.reference,
      paidAt: p.paidAt ? (p.paidAt.toISOString() as IsoDateTime) : null,
      note: p.note,
      entryCount: p._count.entries,
    }));

    return paginate(items, total, paging);
  }

  async createPayout(input: AdminCreatePayoutInput, actorUserId: string): Promise<PartnerPayout> {
    const partner = await this.prisma.partnerProfile.findUnique({ where: { id: input.partnerId } });
    if (!partner) throw AppError.notFound('Partner not found.');

    const entries = await this.prisma.partnerLedgerEntry.findMany({
      where: {
        partnerId: input.partnerId,
        payoutId: null,
        createdAt: { gte: new Date(input.periodStart), lte: new Date(input.periodEnd) },
      },
    });

    const netAmount = entries.reduce((sum, e) => sum + e.amountMinor, 0);
    if (netAmount <= 0) {
      throw AppError.badRequest(ApiErrorCode.CONFLICT, 'No positive balance available to payout for this period.');
    }

    const payout = await this.prisma.$transaction(async (tx) => {
      const p = await tx.payout.create({
        data: {
          partnerId: input.partnerId,
          amountMinor: netAmount,
          currency: 'INR',
          status: 'PENDING',
          periodStart: new Date(input.periodStart),
          periodEnd: new Date(input.periodEnd),
          note: input.note,
          createdByUserId: actorUserId,
        },
      });

      await tx.partnerLedgerEntry.updateMany({
        where: { id: { in: entries.map((e) => e.id) } },
        data: { payoutId: p.id },
      });

      return p;
    });

    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'PAYOUT',
      entity: 'Payout',
      entityId: payout.id,
      summary: `Generated payout of ${(netAmount / 100).toFixed(2)} INR for partner ${partner.fullName}`,
    });

    return {
      id: payout.id,
      status: payout.status as never,
      amountMinor: payout.amountMinor,
      currency: payout.currency,
      periodStart: payout.periodStart.toISOString() as IsoDateTime,
      periodEnd: payout.periodEnd.toISOString() as IsoDateTime,
      reference: payout.reference,
      paidAt: payout.paidAt ? (payout.paidAt.toISOString() as IsoDateTime) : null,
      note: payout.note,
      entryCount: entries.length,
    };
  }

  async updatePayout(id: string, input: AdminUpdatePayoutInput, actorUserId: string): Promise<PartnerPayout> {
    const payout = await this.prisma.payout.update({
      where: { id },
      data: {
        status: input.status as never,
        reference: input.reference,
        note: input.note,
        paidAt: input.status === 'PAID' ? new Date() : undefined,
      },
      include: { _count: { select: { entries: true } } },
    });

    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'UPDATE',
      entity: 'Payout',
      entityId: id,
      summary: `Payout ${id} marked ${input.status}`,
    });

    return {
      id: payout.id,
      status: payout.status as never,
      amountMinor: payout.amountMinor,
      currency: payout.currency,
      periodStart: payout.periodStart.toISOString() as IsoDateTime,
      periodEnd: payout.periodEnd.toISOString() as IsoDateTime,
      reference: payout.reference,
      paidAt: payout.paidAt ? (payout.paidAt.toISOString() as IsoDateTime) : null,
      note: payout.note,
      entryCount: payout._count.entries,
    };
  }

  /* ------------------------------------------------------------------ */
  /* Reviews & Support Tickets                                          */
  /* ------------------------------------------------------------------ */

  async listReviews(query: { page?: number; pageSize?: number }): Promise<Paginated<Review>> {
    const paging = resolvePagination(query);
    const [total, reviews] = await Promise.all([
      this.prisma.review.count(),
      this.prisma.review.findMany({
        skip: paging.skip,
        take: paging.take,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { select: { name: true } },
          partner: { select: { fullName: true } },
          booking: { select: { reference: true } },
        },
      }),
    ]);

    const items: Review[] = reviews.map((r) => ({
      id: r.id,
      bookingId: r.bookingId,
      bookingReference: r.booking?.reference ?? null,
      rating: r.rating,
      comment: r.comment,
      customerName: r.customer?.name ?? null,
      partnerName: r.partner?.fullName ?? null,
      createdAt: r.createdAt.toISOString() as IsoDateTime,
    }));

    return paginate(items, total, paging);
  }

  async listTickets(query: AdminListTicketsQueryInput): Promise<Paginated<SupportTicket>> {
    const paging = resolvePagination(query);
    const where: Prisma.SupportTicketWhereInput = {};
    if (query.status) where.status = query.status as never;
    if (query.category) where.category = query.category as never;

    const [total, tickets] = await Promise.all([
      this.prisma.supportTicket.count({ where }),
      this.prisma.supportTicket.findMany({
        where,
        skip: paging.skip,
        take: paging.take,
        orderBy: { updatedAt: 'desc' },
        include: {
          createdByUser: { select: { name: true, role: true } },
          assignedToUser: { select: { name: true } },
          messages: {
            orderBy: { createdAt: 'asc' },
            include: { authorUser: { select: { name: true, role: true } } },
          },
        },
      }),
    ]);

    const items: SupportTicket[] = tickets.map((t) => ({
      id: t.id,
      reference: t.reference,
      category: t.category as never,
      status: t.status as never,
      subject: t.subject,
      description: t.description,
      bookingId: t.bookingId,
      bookingReference: null,
      createdByRole: t.createdByUser.role as never,
      createdByName: t.createdByUser.name,
      assignedToName: t.assignedToUser?.name ?? null,
      messages: t.messages.map((m) => ({
        id: m.id,
        authorRole: m.authorUser.role as never,
        authorName: m.authorUser.name,
        body: m.body,
        createdAt: m.createdAt.toISOString() as IsoDateTime,
      })),
      createdAt: t.createdAt.toISOString() as IsoDateTime,
      updatedAt: t.updatedAt.toISOString() as IsoDateTime,
    }));

    return paginate(items, total, paging);
  }

  async updateTicket(id: string, body: { status: string; note?: string }, actorUserId: string): Promise<SupportTicket> {
    await this.prisma.supportTicket.update({
      where: { id },
      data: { status: body.status as never },
    });
    if (body.note) {
      await this.prisma.supportTicketMessage.create({
        data: {
          ticketId: id,
          authorUserId: actorUserId,
          authorRole: 'ADMIN',
          body: `[Internal Note]: ${body.note}`,
          isInternal: true,
        },
      });
    }
    return (await this.listTickets({ page: 1, pageSize: 1 })).items[0]!;
  }

  async replyTicket(id: string, body: string, actorUserId: string): Promise<SupportTicket> {
    await this.prisma.supportTicketMessage.create({
      data: {
        ticketId: id,
        authorUserId: actorUserId,
        authorRole: 'ADMIN',
        body,
        isInternal: false,
      },
    });
    await this.prisma.supportTicket.update({
      where: { id },
      data: { updatedAt: new Date() },
    });
    return (await this.listTickets({ page: 1, pageSize: 1 })).items[0]!;
  }

  /* ------------------------------------------------------------------ */
  /* Audit Logs & Reports                                               */
  /* ------------------------------------------------------------------ */

  async listAuditLogs(query: AdminListAuditLogsQueryInput): Promise<Paginated<AuditLogEntry>> {
    const paging = resolvePagination(query);
    const where: Prisma.AuditLogWhereInput = {};
    if (query.entity) where.entity = query.entity;
    if (query.action) where.action = query.action as never;
    if (query.actorId) where.actorUserId = query.actorId;
    if (query.from || query.to) {
      where.createdAt = {
        gte: query.from ? new Date(query.from) : undefined,
        lte: query.to ? new Date(query.to) : undefined,
      };
    }

    const [total, logs] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        skip: paging.skip,
        take: paging.take,
        orderBy: { createdAt: 'desc' },
        include: { actorUser: { select: { name: true, role: true } } },
      }),
    ]);

    const items: AuditLogEntry[] = logs.map((l) => ({
      id: l.id,
      actorId: l.actorUserId,
      actorName: l.actorUser?.name ?? null,
      actorRole: (l.actorUser?.role ?? null) as never,
      action: l.action as never,
      entity: l.entity,
      entityId: l.entityId,
      summary: l.summary,
      metadata: l.metadata as Record<string, unknown> | null,
      ipAddress: l.ipAddress,
      createdAt: l.createdAt.toISOString() as IsoDateTime,
    }));

    return paginate(items, total, paging);
  }

  async getReports(query: AdminReportsQueryInput = {}): Promise<AdminReport> {
    const days = query.days ?? 30;
    const from = query.from ? new Date(query.from) : new Date(Date.now() - days * 86_400_000);
    const to = query.to ? new Date(query.to) : new Date();

    const [bookingsCount, completedCount, cancelledCount, grossRevenue, discounts, refunds, commission, payouts] =
      await Promise.all([
        this.prisma.booking.count({ where: { createdAt: { gte: from, lte: to } } }),
        this.prisma.booking.count({ where: { status: 'COMPLETED', createdAt: { gte: from, lte: to } } }),
        this.prisma.booking.count({ where: { status: 'CANCELLED', createdAt: { gte: from, lte: to } } }),
        this.prisma.payment.aggregate({
          where: { status: 'PAID', createdAt: { gte: from, lte: to } },
          _sum: { amountMinor: true },
        }),
        this.prisma.booking.aggregate({
          where: { createdAt: { gte: from, lte: to } },
          _sum: { discountMinor: true },
        }),
        this.prisma.refund.aggregate({
          where: { status: 'COMPLETED', createdAt: { gte: from, lte: to } },
          _sum: { amountMinor: true },
        }),
        this.prisma.partnerAssignment.aggregate({
          where: { status: 'COMPLETED', createdAt: { gte: from, lte: to } },
          _sum: { payoutCommissionMinor: true },
        }),
        this.prisma.payout.aggregate({
          where: { status: 'PAID', createdAt: { gte: from, lte: to } },
          _sum: { amountMinor: true },
        }),
      ]);

    return {
      generatedAt: new Date().toISOString() as IsoDateTime,
      from: from.toISOString() as IsoDateTime,
      to: to.toISOString() as IsoDateTime,
      currency: 'INR',
      totals: {
        bookings: bookingsCount,
        completed: completedCount,
        cancelled: cancelledCount,
        grossRevenueMinor: grossRevenue._sum.amountMinor ?? 0,
        taxMinor: 0,
        discountsMinor: discounts._sum.discountMinor ?? 0,
        refundsMinor: refunds._sum.amountMinor ?? 0,
        commissionMinor: commission._sum?.payoutCommissionMinor ?? 0,
        partnerPayoutMinor: payouts._sum.amountMinor ?? 0,
      },
      daily: [],
      topServices: [],
      partnerPerformance: [],
    };
  }

  /* ------------------------------------------------------------------ */
  /* Settings & Administration                                          */
  /* ------------------------------------------------------------------ */

  async getSettings(): Promise<BusinessSettings> {
    return this.settings.get();
  }

  async updateSettings(input: AdminUpdateSettingsInput, actorUserId: string): Promise<BusinessSettings> {
    const updated = await this.settings.update(input, actorUserId);
    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'UPDATE',
      entity: 'BusinessSetting',
      summary: 'Updated business settings and commission policies.',
    });
    return updated;
  }

  async listAdmins(): Promise<{ items: AuthUser[] }> {
    const admins = await this.prisma.user.findMany({
      where: { role: 'ADMIN' },
      orderBy: { createdAt: 'desc' },
    });
    return {
      items: admins.map((u) => ({
        id: u.id,
        phone: u.phone,
        email: u.email,
        name: u.name,
        role: u.role as never,
        adminRole: u.adminRole as never,
        partnerStatus: null,
        createdAt: u.createdAt.toISOString() as IsoDateTime,
      })),
    };
  }

  async createAdmin(input: AdminCreateAdminInput, actorUserId: string): Promise<AuthUser> {
    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await this.prisma.user.create({
      data: {
        phone: normalisePhone(input.phone),
        email: input.email.toLowerCase(),
        name: input.name,
        role: 'ADMIN',
        adminRole: input.adminRole as never,
        passwordHash,
        isActive: true,
      },
    });

    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'CREATE',
      entity: 'User',
      entityId: user.id,
      summary: `Created staff administrator ${user.name} (${input.adminRole})`,
    });

    return {
      id: user.id,
      phone: user.phone,
      email: user.email,
      name: user.name,
      role: user.role as never,
      adminRole: user.adminRole as never,
      partnerStatus: null,
      createdAt: user.createdAt.toISOString() as IsoDateTime,
    };
  }

  async broadcast(input: AdminBroadcastNotificationInput, actorUserId: string) {
    let count = 0;
    if (input.targetUserId) {
      await this.notifications.notify({
        userId: input.targetUserId,
        type: 'SYSTEM',
        title: input.title,
        body: input.body,
      });
      count = 1;
    } else {
      let roleFilter: 'CUSTOMER' | 'PARTNER' | 'ADMIN' | undefined;
      if (input.audience === 'ALL_CUSTOMERS') roleFilter = 'CUSTOMER';
      else if (input.audience === 'ALL_PARTNERS') roleFilter = 'PARTNER';
      else if (input.audience === 'ADMIN') roleFilter = 'ADMIN';

      const users = await this.prisma.user.findMany({
        where: roleFilter ? { role: roleFilter, isActive: true } : { isActive: true },
        select: { id: true },
      });

      const userIds = users.map((u) => u.id);
      count = await this.notifications.notifyMany(userIds, {
        type: 'SYSTEM',
        title: input.title,
        body: input.body,
      });
    }

    await this.audit.record({
      actorUserId,
      actorRole: 'ADMIN',
      action: 'CREATE',
      entity: 'Notification',
      summary: `Broadcast message sent to ${input.audience}: "${input.title}" (${count} recipients)`,
    });

    return { success: true, recipients: count };
  }
}
