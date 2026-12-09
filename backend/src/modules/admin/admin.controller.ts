import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import {
  adminApprovePartnerSchema,
  adminAssignBookingSchema,
  adminBroadcastNotificationSchema,
  adminCancelBookingSchema,
  adminCreateAdminSchema,
  adminCreatePayoutSchema,
  adminCreateRefundSchema,
  adminDashboardQuerySchema,
  adminGenerateSlotsSchema,
  adminListAuditLogsQuerySchema,
  adminListBookingsQuerySchema,
  adminListCustomersQuerySchema,
  adminListPartnersQuerySchema,
  adminListPaymentsQuerySchema,
  adminListTicketsQuerySchema,
  adminLoginSchema,
  adminReportsQuerySchema,
  adminReviewDocumentSchema,
  adminTicketReplySchema,
  adminUpdateCustomerStatusSchema,
  adminUpdatePartnerStatusSchema,
  adminUpdatePayoutSchema,
  adminUpdateSettingsSchema,
  adminUpdateTicketStatusSchema,
  paginationSchema,
  upsertAddonSchema,
  upsertCategorySchema,
  upsertCouponSchema,
  upsertServiceAreaSchema,
  upsertServiceSchema,
  upsertSubscriptionPlanSchema,
  type AdminApprovePartnerInput,
  type AdminAssignBookingInput,
  type AdminBroadcastNotificationInput,
  type AdminCancelBookingInput,
  type AdminCreateAdminInput,
  type AdminCreatePayoutInput,
  type AdminCreateRefundInput,
  type AdminDashboardQueryInput,
  type AdminGenerateSlotsInput,
  type AdminListAuditLogsQueryInput,
  type AdminListBookingsQueryInput,
  type AdminListCustomersQueryInput,
  type AdminListPartnersQueryInput,
  type AdminListPaymentsQueryInput,
  type AdminListTicketsQueryInput,
  type AdminLoginInput,
  type AdminReportsQueryInput,
  type AdminReviewDocumentInput,
  type AdminTicketReplyInput,
  type AdminUpdateCustomerStatusInput,
  type AdminUpdatePartnerStatusInput,
  type AdminUpdatePayoutInput,
  type AdminUpdateSettingsInput,
  type AdminUpdateTicketStatusInput,
  type UpsertAddonInput,
  type UpsertCategoryInput,
  type UpsertCouponInput,
  type UpsertServiceAreaInput,
  type UpsertServiceInput,
  type UpsertSubscriptionPlanInput,
} from '@autowra/validation';
import { CurrentUser, Public, RequestMeta, Roles } from '../../common/decorators';
import type { AuthenticatedUser } from '../../common/types';
import { zodBody, zodQuery } from '../../common/zod-validation.pipe';
import { AdminService } from './admin.service';

@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  /* ------------------------------------------------------------------ */
  /* Authentication                                                      */
  /* ------------------------------------------------------------------ */

  @Public()
  @Post('auth/login')
  @ApiOperation({ summary: 'Sign in to the admin console with email and password' })
  login(
    @Body(zodBody(adminLoginSchema)) body: AdminLoginInput,
    @RequestMeta() meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    return this.admin.login(body, meta);
  }

  /* ------------------------------------------------------------------ */
  /* Dashboard & Metrics                                                */
  /* ------------------------------------------------------------------ */

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('dashboard')
  @ApiOperation({ summary: 'Fetch operational KPIs and summary counts' })
  dashboard(@Query(zodQuery(adminDashboardQuerySchema)) query: AdminDashboardQueryInput) {
    return this.admin.getDashboard(query);
  }

  /* ------------------------------------------------------------------ */
  /* Bookings Management                                                */
  /* ------------------------------------------------------------------ */

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('bookings')
  @ApiOperation({ summary: 'List and filter all bookings' })
  listBookings(@Query(zodQuery(adminListBookingsQuerySchema)) query: AdminListBookingsQueryInput) {
    return this.admin.listBookings(query);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('bookings/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="bookings.csv"')
  @ApiOperation({ summary: 'Export bookings to CSV' })
  exportBookings(@Query(zodQuery(adminListBookingsQuerySchema)) query: AdminListBookingsQueryInput) {
    return this.admin.exportBookingsCsv(query);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('bookings/:id')
  @ApiOperation({ summary: 'Get full booking details' })
  getBooking(@Param('id') id: string) {
    return this.admin.getBooking(id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('bookings/:id/assign')
  @ApiOperation({ summary: 'Assign a partner to a booking (manually or auto-assign)' })
  assignBooking(
    @Param('id') id: string,
    @Body(zodBody(adminAssignBookingSchema)) body: AdminAssignBookingInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.assignBooking(id, body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('bookings/:id/cancel')
  @ApiOperation({ summary: 'Cancel a booking and issue an optional refund' })
  cancelBooking(
    @Param('id') id: string,
    @Body(zodBody(adminCancelBookingSchema)) body: AdminCancelBookingInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.cancelBooking(id, body, user.id);
  }

  /* ------------------------------------------------------------------ */
  /* Customers                                                          */
  /* ------------------------------------------------------------------ */

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('customers')
  @ApiOperation({ summary: 'List customer profiles' })
  listCustomers(@Query(zodQuery(adminListCustomersQuerySchema)) query: AdminListCustomersQueryInput) {
    return this.admin.listCustomers(query);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('customers/:id')
  @ApiOperation({ summary: 'Get full customer profile, vehicles, addresses, bookings, and support tickets' })
  getCustomer(@Param('id') id: string) {
    return this.admin.getCustomer(id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('customers/:id/status')
  @ApiOperation({ summary: 'Activate or suspend a customer account' })
  updateCustomerStatus(
    @Param('id') id: string,
    @Body(zodBody(adminUpdateCustomerStatusSchema)) body: AdminUpdateCustomerStatusInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.updateCustomerStatus(id, body, user.id);
  }

  /* ------------------------------------------------------------------ */
  /* Partners & KYC                                                     */
  /* ------------------------------------------------------------------ */

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('partners')
  @ApiOperation({ summary: 'List partners and their approval status' })
  listPartners(@Query(zodQuery(adminListPartnersQuerySchema)) query: AdminListPartnersQueryInput) {
    return this.admin.listPartners(query);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('partners/:id')
  @ApiOperation({ summary: 'Get detailed partner profile with KYC documents' })
  getPartner(@Param('id') id: string) {
    return this.admin.getPartner(id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('partners/:id/approve')
  @ApiOperation({ summary: 'Approve or reject a partner' })
  approvePartner(
    @Param('id') id: string,
    @Body(zodBody(adminApprovePartnerSchema)) body: AdminApprovePartnerInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.approvePartner(id, body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('partners/:id/status')
  @ApiOperation({ summary: 'Suspend or reactivate an approved partner' })
  updatePartnerStatus(
    @Param('id') id: string,
    @Body(zodBody(adminUpdatePartnerStatusSchema)) body: AdminUpdatePartnerStatusInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.updatePartnerStatus(id, body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('partners/:partnerId/documents/:documentId')
  @ApiOperation({ summary: 'Download a partner KYC document for verification review' })
  async downloadPartnerDocument(
    @Param('partnerId') partnerId: string,
    @Param('documentId') documentId: string,
    @Res() response: Response,
  ) {
    const file = await this.admin.readPartnerDocument(partnerId, documentId);
    response.setHeader('Content-Type', file.contentType);
    response.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.fileName)}"`);
    response.setHeader('Cache-Control', 'private, no-store');
    response.end(file.body);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('partners/:partnerId/documents/:documentId/review')
  @ApiOperation({ summary: 'Approve or reject a specific KYC document' })
  reviewPartnerDocument(
    @Param('partnerId') partnerId: string,
    @Param('documentId') documentId: string,
    @Body(zodBody(adminReviewDocumentSchema)) body: AdminReviewDocumentInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.reviewPartnerDocument(partnerId, documentId, body, user.id);
  }

  /* ------------------------------------------------------------------ */
  /* Services, Categories & Addons Catalog                              */
  /* ------------------------------------------------------------------ */

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('categories')
  @ApiOperation({ summary: 'List all service categories' })
  listCategories() {
    return this.admin.listCategories();
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('categories')
  @ApiOperation({ summary: 'Create a service category' })
  createCategory(
    @Body(zodBody(upsertCategorySchema)) body: UpsertCategoryInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.createCategory(body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Put('categories/:id')
  @ApiOperation({ summary: 'Update a service category' })
  updateCategory(
    @Param('id') id: string,
    @Body(zodBody(upsertCategorySchema)) body: UpsertCategoryInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.updateCategory(id, body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('services')
  @ApiOperation({ summary: 'List all services for administration' })
  listServices() {
    return this.admin.listServices();
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('services')
  @ApiOperation({ summary: 'Create a new service' })
  createService(
    @Body(zodBody(upsertServiceSchema)) body: UpsertServiceInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.createService(body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Put('services/:id')
  @ApiOperation({ summary: 'Update an existing service' })
  updateService(
    @Param('id') id: string,
    @Body(zodBody(upsertServiceSchema)) body: UpsertServiceInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.updateService(id, body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Delete('services/:id')
  @ApiOperation({ summary: 'Deactivate a service' })
  deleteService(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.admin.deleteService(id, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('addons')
  @ApiOperation({ summary: 'List all service addons' })
  listAddons() {
    return this.admin.listAddons();
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('addons')
  @ApiOperation({ summary: 'Create a new addon' })
  createAddon(
    @Body(zodBody(upsertAddonSchema)) body: UpsertAddonInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.createAddon(body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Put('addons/:id')
  @ApiOperation({ summary: 'Update an addon' })
  updateAddon(
    @Param('id') id: string,
    @Body(zodBody(upsertAddonSchema)) body: UpsertAddonInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.updateAddon(id, body, user.id);
  }

  /* ------------------------------------------------------------------ */
  /* Service Areas                                                      */
  /* ------------------------------------------------------------------ */

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('service-areas')
  @ApiOperation({ summary: 'List all service areas' })
  listAreas() {
    return this.admin.listAreas();
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('service-areas')
  @ApiOperation({ summary: 'Create a new service area' })
  createArea(
    @Body(zodBody(upsertServiceAreaSchema)) body: UpsertServiceAreaInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.createArea(body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Put('service-areas/:id')
  @ApiOperation({ summary: 'Update a service area' })
  updateArea(
    @Param('id') id: string,
    @Body(zodBody(upsertServiceAreaSchema)) body: UpsertServiceAreaInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.updateArea(id, body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('service-areas/:id/slots')
  @ApiOperation({ summary: 'Generate availability slots for a service area' })
  generateAreaSlots(
    @Param('id') id: string,
    @Body(zodBody(adminGenerateSlotsSchema)) body: AdminGenerateSlotsInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.generateAreaSlots(id, body, user.id);
  }

  /* ------------------------------------------------------------------ */
  /* Marketing: Coupons & Plans                                         */
  /* ------------------------------------------------------------------ */

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('coupons')
  @ApiOperation({ summary: 'List promotional coupons' })
  listCoupons(@Query(zodQuery(paginationSchema)) query: { page?: number; pageSize?: number; search?: string }) {
    return this.admin.listCoupons(query);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('coupons')
  @ApiOperation({ summary: 'Create a coupon code' })
  createCoupon(
    @Body(zodBody(upsertCouponSchema)) body: UpsertCouponInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.createCoupon(body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Put('coupons/:id')
  @ApiOperation({ summary: 'Update a coupon code' })
  updateCoupon(
    @Param('id') id: string,
    @Body(zodBody(upsertCouponSchema)) body: UpsertCouponInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.updateCoupon(id, body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('subscription-plans')
  @ApiOperation({ summary: 'List subscription plans' })
  listPlans() {
    return this.admin.listPlans();
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('subscription-plans')
  @ApiOperation({ summary: 'Create a subscription plan' })
  createPlan(
    @Body(zodBody(upsertSubscriptionPlanSchema)) body: UpsertSubscriptionPlanInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.upsertPlan(body, undefined, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Put('subscription-plans/:id')
  @ApiOperation({ summary: 'Update an existing subscription plan' })
  updatePlan(
    @Param('id') id: string,
    @Body(zodBody(upsertSubscriptionPlanSchema)) body: UpsertSubscriptionPlanInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.upsertPlan(body, id, user.id);
  }

  /* ------------------------------------------------------------------ */
  /* Finance: Payments, Refunds, Payouts                                */
  /* ------------------------------------------------------------------ */

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('payments')
  @ApiOperation({ summary: 'List customer payments' })
  listPayments(@Query(zodQuery(adminListPaymentsQuerySchema)) query: AdminListPaymentsQueryInput) {
    return this.admin.listPayments(query);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('refunds')
  @ApiOperation({ summary: 'List refunds' })
  listRefunds(@Query(zodQuery(paginationSchema)) query: { page?: number; pageSize?: number }) {
    return this.admin.listRefunds(query);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('refunds')
  @ApiOperation({ summary: 'Issue an administrative refund' })
  createRefund(
    @Body(zodBody(adminCreateRefundSchema)) body: AdminCreateRefundInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.createRefund(body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('earnings')
  @ApiOperation({ summary: 'List partner ledger entries' })
  listEarnings(@Query() query: { page?: number; pageSize?: number; partnerId?: string }) {
    return this.admin.listEarnings(query);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('payouts')
  @ApiOperation({ summary: 'List partner payouts' })
  listPayouts(@Query() query: { page?: number; pageSize?: number; partnerId?: string; status?: string }) {
    return this.admin.listPayouts(query);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('payouts')
  @ApiOperation({ summary: 'Generate a partner payout' })
  createPayout(
    @Body(zodBody(adminCreatePayoutSchema)) body: AdminCreatePayoutInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.createPayout(body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('payouts/:id')
  @ApiOperation({ summary: 'Update payout status (PAID/FAILED)' })
  updatePayout(
    @Param('id') id: string,
    @Body(zodBody(adminUpdatePayoutSchema)) body: AdminUpdatePayoutInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.updatePayout(id, body, user.id);
  }

  /* ------------------------------------------------------------------ */
  /* Reviews & Support                                                  */
  /* ------------------------------------------------------------------ */

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('reviews')
  @ApiOperation({ summary: 'List reviews' })
  listReviews(@Query(zodQuery(paginationSchema)) query: { page?: number; pageSize?: number }) {
    return this.admin.listReviews(query);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('tickets')
  @ApiOperation({ summary: 'List support tickets queue' })
  listTickets(@Query(zodQuery(adminListTicketsQuerySchema)) query: AdminListTicketsQueryInput) {
    return this.admin.listTickets(query);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('tickets/:id/status')
  @ApiOperation({ summary: 'Update ticket status' })
  updateTicket(
    @Param('id') id: string,
    @Body(zodBody(adminUpdateTicketStatusSchema)) body: AdminUpdateTicketStatusInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.updateTicket(id, body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('tickets/:id/messages')
  @ApiOperation({ summary: 'Reply to support ticket' })
  replyTicket(
    @Param('id') id: string,
    @Body(zodBody(adminTicketReplySchema)) body: AdminTicketReplyInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.replyTicket(id, body.body, user.id);
  }

  /* ------------------------------------------------------------------ */
  /* Audit Logs & Reports                                               */
  /* ------------------------------------------------------------------ */

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('audit-logs')
  @ApiOperation({ summary: 'Audit trail of administrative actions' })
  listAuditLogs(@Query(zodQuery(adminListAuditLogsQuerySchema)) query: AdminListAuditLogsQueryInput) {
    return this.admin.listAuditLogs(query);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('reports')
  @ApiOperation({ summary: 'Generate operational reports' })
  reports(@Query(zodQuery(adminReportsQuerySchema)) query: AdminReportsQueryInput) {
    return this.admin.getReports(query);
  }

  /* ------------------------------------------------------------------ */
  /* Settings, Admin Users & Broadcasts                                 */
  /* ------------------------------------------------------------------ */

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('settings')
  @ApiOperation({ summary: 'Fetch business settings' })
  getSettings() {
    return this.admin.getSettings();
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Patch('settings')
  @ApiOperation({ summary: 'Update business settings' })
  updateSettings(
    @Body(zodBody(adminUpdateSettingsSchema)) body: AdminUpdateSettingsInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.updateSettings(body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Get('users')
  @ApiOperation({ summary: 'List staff users' })
  listAdmins() {
    return this.admin.listAdmins();
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('users')
  @ApiOperation({ summary: 'Provision a new staff user' })
  createAdmin(
    @Body(zodBody(adminCreateAdminSchema)) body: AdminCreateAdminInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.createAdmin(body, user.id);
  }

  @Roles('ADMIN')
  @ApiBearerAuth()
  @Post('notifications/broadcast')
  @ApiOperation({ summary: 'Broadcast push notifications' })
  broadcast(
    @Body(zodBody(adminBroadcastNotificationSchema)) body: AdminBroadcastNotificationInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.broadcast(body, user.id);
  }
}

