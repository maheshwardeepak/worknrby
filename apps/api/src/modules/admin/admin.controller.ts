import { Body, Controller, Delete, Get, Param, Post, Put, Query, Request, Res, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { JobStatus, ReportStatus, UserStatus } from '@prisma/client'
import { Response } from 'express'
import { AdminAuthService } from './admin-auth.service'
import { AdminRoles } from './decorators/admin-role.decorator'
import { AdminLoginDto } from './dto/admin-auth.dto'
import { AdminAuthGuard } from './guards/admin-auth.guard'
import { AdminRoleGuard } from './guards/admin-role.guard'
import { AdminService } from './admin.service'

@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminAuthService: AdminAuthService,
    private readonly adminService: AdminService,
  ) {}

  @Post('auth/login')
  @ApiOperation({ summary: 'Admin login' })
  login(@Request() req, @Body() dto: AdminLoginDto) {
    return this.adminAuthService.login(dto.username, dto.password, req.ip)
  }

  @Post('auth/logout')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin logout (client token discard)' })
  logout() {
    return { success: true }
  }

  @Get('me')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current admin session' })
  me(@Request() req) {
    return req.admin
  }

  @Get('dashboard')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin dashboard summary' })
  dashboard() {
    return this.adminService.getDashboard()
  }

  @Get('admin-users')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin')
  @ApiBearerAuth()
  listAdminUsers() {
    return this.adminService.listAdminUsers()
  }

  @Post('admin-users')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin')
  @ApiBearerAuth()
  createAdminUser(
    @Body() body: { username: string; email?: string; role: 'super_admin' | 'moderator' | 'support_agent' | 'finance_admin'; password: string },
    @Request() req,
  ) {
    return this.adminService.createAdminUser(body, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Put('admin-users/:id/role')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin')
  @ApiBearerAuth()
  updateAdminUserRole(
    @Param('id') id: string,
    @Body() body: { role: 'super_admin' | 'moderator' | 'support_agent' | 'finance_admin' },
    @Request() req,
  ) {
    return this.adminService.updateAdminUserRole(id, body.role, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Put('admin-users/:id/active')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin')
  @ApiBearerAuth()
  setAdminUserActive(@Param('id') id: string, @Body() body: { active: boolean; reason?: string }, @Request() req) {
    return this.adminService.setAdminUserActive(id, body.active, body.reason, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Get('admin-login-history')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin')
  @ApiBearerAuth()
  listAdminLoginHistory(@Query('limit') limit?: string) {
    return this.adminService.listAdminLoginHistory(limit ? Number(limit) : 100)
  }

  @Get('users')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  listUsers(@Query('q') q?: string, @Query('status') status?: UserStatus, @Query('isDummyData') isDummyData?: string) {
    return this.adminService.listUsers({
      q,
      status,
      isDummyData: isDummyData === undefined ? undefined : isDummyData === 'true',
    })
  }

  @Get('users/:id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  getUser(@Param('id') id: string) {
    return this.adminService.getUser(id)
  }

  @Put('users/:id/status')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin')
  @ApiBearerAuth()
  updateUserStatus(@Param('id') id: string, @Body() body: { status: UserStatus; reason?: string }, @Request() req) {
    this.adminService.auditAction(
      req.admin,
      'admin.user.status.request',
      'user',
      id,
      body.reason,
      { status: body.status },
      { ipAddress: req.ip, userAgent: req.headers['user-agent'] },
    )
    return this.adminService.updateUserStatus(id, body.status, body.reason, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Get('employers')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  listEmployers(@Query('q') q?: string) {
    return this.adminService.listEmployers({ q })
  }

  @Get('employers/:id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  getEmployer(@Param('id') id: string) {
    return this.adminService.getEmployer(id)
  }

  @Put('employers/:id/status')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator')
  @ApiBearerAuth()
  updateEmployerStatus(@Param('id') id: string, @Body() body: { status: UserStatus; reason?: string }, @Request() req) {
    return this.adminService.updateEmployerStatus(id, body.status, body.reason, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Get('seekers')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  listSeekers(@Query('q') q?: string) {
    return this.adminService.listSeekers({ q })
  }

  @Get('seekers/:id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  getSeeker(@Param('id') id: string) {
    return this.adminService.getSeeker(id)
  }

  @Put('seekers/:id/status')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator')
  @ApiBearerAuth()
  updateSeekerStatus(@Param('id') id: string, @Body() body: { status: UserStatus; reason?: string }, @Request() req) {
    return this.adminService.updateSeekerStatus(id, body.status, body.reason, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Get('jobs')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  listJobs(@Query('q') q?: string, @Query('status') status?: JobStatus) {
    return this.adminService.listJobs({ q, status })
  }

  @Get('jobs/:id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  getJob(@Param('id') id: string) {
    return this.adminService.getJob(id)
  }

  @Put('jobs/:id/moderation')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator')
  @ApiBearerAuth()
  moderateJob(@Param('id') id: string, @Body() body: { action: 'approve' | 'reject' | 'hide' | 'review'; reason?: string }, @Request() req) {
    return this.adminService.moderateJob(id, body.action, body.reason, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Get('reports')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  listReports(@Query('status') status?: ReportStatus) {
    return this.adminService.listReports({ status })
  }

  @Get('reports/:id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  getReport(@Param('id') id: string) {
    return this.adminService.getReport(id)
  }

  @Put('reports/:id/resolve')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator')
  @ApiBearerAuth()
  resolveReport(@Param('id') id: string, @Body() body: { status: ReportStatus; resolutionNote?: string }, @Request() req) {
    return this.adminService.resolveReport(id, body.status, body.resolutionNote, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Put('reports/:id/reviewing')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator')
  @ApiBearerAuth()
  markReportReviewing(@Param('id') id: string, @Body() body: { note?: string }, @Request() req) {
    return this.adminService.markReportReviewing(id, body.note, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Put('reports/:id/assign')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator')
  @ApiBearerAuth()
  assignReport(
    @Param('id') id: string,
    @Body() body: { adminUserId?: string; adminUsername?: string; assignmentNote?: string },
    @Request() req,
  ) {
    return this.adminService.assignReport(id, body, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Put('reports/:id/escalate')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator')
  @ApiBearerAuth()
  escalateReport(@Param('id') id: string, @Body() body: { escalationReason?: string }, @Request() req) {
    return this.adminService.escalateReport(id, body.escalationReason, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Post('reports/:id/suspend-entity')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator')
  @ApiBearerAuth()
  suspendEntityFromReport(@Param('id') id: string, @Body() body: { note?: string }, @Request() req) {
    return this.adminService.suspendEntityFromReport(id, body.note, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Post('reports/:id/reinstate-entity')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator')
  @ApiBearerAuth()
  reinstateEntityFromReport(@Param('id') id: string, @Body() body: { note?: string }, @Request() req) {
    return this.adminService.reinstateEntityFromReport(id, body.note, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Post('reports/:id/hide-job')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator')
  @ApiBearerAuth()
  hideJobFromReport(@Param('id') id: string, @Body() body: { note?: string }, @Request() req) {
    return this.adminService.hideJobFromReport(id, body.note, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Post('reports/:id/unhide-job')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator')
  @ApiBearerAuth()
  unhideJobFromReport(@Param('id') id: string, @Body() body: { note?: string }, @Request() req) {
    return this.adminService.unhideJobFromReport(id, body.note, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Post('reports/:id/send-warning')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator', 'support_agent')
  @ApiBearerAuth()
  sendWarningFromReport(@Param('id') id: string, @Body() body: { warningMessage?: string }, @Request() req) {
    return this.adminService.sendWarningFromReport(id, body.warningMessage, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Get('gst')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  listGst(@Query('q') q?: string) {
    return this.adminService.listGst({ q })
  }

  @Post('gst/blacklist')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin')
  @ApiBearerAuth()
  blacklistGst(@Body() body: { gstNumber: string; reason?: string }, @Request() req) {
    return this.adminService.blacklistGst(body.gstNumber, body.reason, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Delete('gst/blacklist/:gstNumber')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin')
  @ApiBearerAuth()
  unblacklistGst(@Param('gstNumber') gstNumber: string, @Request() req) {
    return this.adminService.unblacklistGst(gstNumber, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Post('gst/retry-verification')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator')
  @ApiBearerAuth()
  retryGstVerification(@Body() body: { gstNumber: string }, @Request() req) {
    return this.adminService.retryGstVerification(body.gstNumber, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Post('gst/mark-suspicious')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator')
  @ApiBearerAuth()
  markGstSuspicious(@Body() body: { gstNumber: string; reason?: string }, @Request() req) {
    return this.adminService.markGstSuspicious(body.gstNumber, body.reason, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Get('payments')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  listPayments() {
    return this.adminService.listPayments()
  }

  @Get('payments/:id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  getPayment(@Param('id') id: string) {
    return this.adminService.getPayment(id)
  }

  @Post('payments/:id/reconcile')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'finance_admin')
  @ApiBearerAuth()
  reconcilePayment(
    @Param('id') id: string,
    @Body() body: { action?: 'verify' | 'retry_webhook' | 'mark_refund' | 'mark_adjustment'; note?: string },
    @Request() req,
  ) {
    return this.adminService.reconcilePayment(id, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] }, body)
  }

  @Get('credits/:employerId')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  getCredits(@Param('employerId') employerId: string) {
    return this.adminService.getCredits(employerId)
  }

  @Post('credits/adjust')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'finance_admin')
  @ApiBearerAuth()
  adjustCredits(@Body() body: { employerId: string; credits: number; reason?: string }, @Request() req) {
    return this.adminService.adjustCredits(body.employerId, body.credits, body.reason, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Get('kyc/:userId')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  getKyc(@Param('userId') userId: string) {
    return this.adminService.getKyc(userId)
  }

  @Post('kyc/:userId/support-review')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator', 'support_agent')
  @ApiBearerAuth()
  markKycSupportReview(@Param('userId') userId: string, @Body() body: { note?: string }, @Request() req) {
    return this.adminService.markKycSupportReview(userId, body.note, req.admin, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    })
  }

  @Post('kyc/:userId/reset-failed-attempts')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator', 'support_agent')
  @ApiBearerAuth()
  resetKycFailedAttempts(@Param('userId') userId: string, @Body() body: { note?: string }, @Request() req) {
    return this.adminService.resetKycFailedAttempts(userId, body.note, req.admin, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    })
  }

  @Post('kyc/:userId/escalate-provider-issue')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator', 'support_agent')
  @ApiBearerAuth()
  escalateKycProviderIssue(@Param('userId') userId: string, @Body() body: { note?: string }, @Request() req) {
    return this.adminService.escalateKycProviderIssue(userId, body.note, req.admin, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    })
  }

  @Get('audit-logs')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  getAuditLogs(
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('adminUsername') adminUsername?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('q') q?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.getAuditLogs({
      action,
      entityType,
      entityId,
      adminUsername,
      from,
      to,
      q,
      limit: limit ? Number(limit) : undefined,
    })
  }

  @Get('notifications')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  getAdminNotifications(
    @Request() req,
    @Query('unreadOnly') unreadOnly?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listAdminNotifications(req.admin, {
      unreadOnly: unreadOnly === 'true',
      limit: limit ? Number(limit) : undefined,
    })
  }

  @Put('notifications/:id/read')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  markAdminNotificationRead(@Param('id') id: string) {
    return this.adminService.markAdminNotificationRead(id)
  }

  @Post('exports')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator', 'support_agent', 'finance_admin')
  @ApiBearerAuth()
  createExport(
    @Body() body: { entityType: string; masked?: boolean; filters?: Record<string, unknown> },
    @Request() req,
  ) {
    return this.adminService.createExportJob(body, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }

  @Get('exports')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator', 'support_agent', 'finance_admin')
  @ApiBearerAuth()
  listExports(@Query('limit') limit?: string) {
    return this.adminService.listExportJobs(limit ? Number(limit) : 100)
  }

  @Get('exports/:id')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator', 'support_agent', 'finance_admin')
  @ApiBearerAuth()
  getExport(@Param('id') id: string) {
    return this.adminService.getExportJob(id)
  }

  @Post('exports/:id/signed-url')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin', 'moderator', 'support_agent', 'finance_admin')
  @ApiBearerAuth()
  createExportSignedUrl(@Param('id') id: string, @Body() body: { expiresInMinutes?: number }, @Request() req) {
    const signed = this.adminService.createSignedExportToken(id, body.expiresInMinutes ?? 15, req.admin)
    return {
      ...signed,
      url: `/api/v1/admin/exports/${id}/download?token=${encodeURIComponent(signed.token)}`,
    }
  }

  @Get('exports/:id/download')
  async downloadExport(
    @Param('id') id: string,
    @Query('token') token: string,
    @Res() res: Response,
  ) {
    const job = await this.adminService.getExportBySignedToken(id, token)
    res.setHeader('Content-Type', job.fileMimeType || 'text/csv')
    res.setHeader('Content-Disposition', `attachment; filename="${job.fileName || `${job.entityType}-export.csv`}"`)
    res.send(job.fileContent || '')
  }

  @Post('notes')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  addNote(
    @Body() body: { entityType: string; entityId: string; note: string; visibility?: string },
    @Request() req,
  ) {
    return this.adminService.addNote(req.admin, body, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    })
  }

  @Get('notes')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  listNotes(
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listNotes({
      entityType,
      entityId,
      limit: limit ? Number(limit) : undefined,
    })
  }

  @Get('timeline')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  getTimeline(
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('limit') limit?: string,
  ) {
    if (!entityType || !entityId) {
      return []
    }
    return this.adminService.getEntityTimeline({
      entityType,
      entityId,
      limit: limit ? Number(limit) : undefined,
    })
  }

  @Get('dummy-data')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  getDummyData() {
    return this.adminService.getDummyDataBatches()
  }

  @Delete('dummy-data/:batchId')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  @AdminRoles('super_admin')
  @ApiBearerAuth()
  clearDummyData(@Param('batchId') batchId: string, @Request() req) {
    return this.adminService.clearDummyData(batchId, req.admin, { ipAddress: req.ip, userAgent: req.headers['user-agent'] })
  }
}

