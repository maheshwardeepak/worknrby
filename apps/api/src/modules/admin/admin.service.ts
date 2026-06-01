import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { JobStatus, ReportStatus, UserStatus } from '@prisma/client'
import { hash } from 'bcrypt'
import { createHmac, timingSafeEqual } from 'crypto'
import { PrismaService } from '../../database/prisma.service'
import { GstService } from '../gst/gst.service'

type AdminAudit = {
  id: string
  at: string
  adminUsername: string
  adminRole: string
  action: string
  entityType: string
  entityId?: string
  oldValue?: Record<string, unknown> | null
  newValue?: Record<string, unknown> | null
  reason?: string
  metadata?: Record<string, unknown>
  ipAddress?: string
  userAgent?: string
}

@Injectable()
export class AdminService {
  private static auditLogs: AdminAudit[] = []
  private static gstBlacklist = new Set<string>()

  constructor(
    private readonly prisma: PrismaService,
    private readonly gstService: GstService,
  ) {}

  private getAdminSigningSecret() {
    const secret = process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET
    if (!secret) {
      throw new ForbiddenException('Admin signing secret is not configured')
    }
    return secret
  }

  async getDashboard() {
    const [users, activeJobs, openReports, suspendedUsers, activeEmployers, highSeverityReports, escalatedReports, paymentFailures, pendingKycReview, suspiciousGst, dummyUsers] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.job.count({ where: { status: JobStatus.active } }),
      this.prisma.report.count({ where: { status: { in: [ReportStatus.pending, ReportStatus.reviewing] } } }),
      this.prisma.user.count({ where: { status: UserStatus.suspended } }),
      this.prisma.employerProfile.count(),
      this.prisma.report.count({ where: { severity: 'high', status: { in: [ReportStatus.pending, ReportStatus.reviewing] } } }),
      this.prisma.report.count({ where: { escalated: true, status: { in: [ReportStatus.pending, ReportStatus.reviewing] } } }),
      this.prisma.payment.count({ where: { NOT: { status: 'captured' as any } } }),
      this.prisma.seekerProfile.count({ where: { kycSupportReview: true } }),
      this.prisma.employerGst.count({ where: { suspicious: true } }),
      this.prisma.user.count({ where: { isDummyData: true } }),
    ])
    return {
      users,
      activeJobs,
      openReports,
      suspendedUsers,
      activeEmployers,
      highSeverityReports,
      escalatedReports,
      paymentFailures,
      pendingKycReview,
      suspiciousGst,
      dummyUsers,
    }
  }

  async listAdminUsers() {
    return this.prisma.adminUser.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        active: true,
        createdAt: true,
        updatedAt: true,
        lastLoginAt: true,
      },
    }).catch(() => [])
  }

  async createAdminUser(
    dto: { username: string; email?: string; role: 'super_admin' | 'moderator' | 'support_agent' | 'finance_admin'; password: string },
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    if (admin.role !== 'super_admin') throw new ForbiddenException('Only super admin can create admin users')
    const passwordHash = await hash(dto.password, 10)
    const created = await this.prisma.adminUser.create({
      data: {
        username: dto.username,
        email: dto.email,
        role: dto.role,
        passwordHash,
        active: true,
      },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        active: true,
        createdAt: true,
      },
    })
    this.audit(admin, 'admin_user.create', 'admin_user', created.id, undefined, undefined, created as any, { role: dto.role }, context)
    return created
  }

  async updateAdminUserRole(
    adminUserId: string,
    role: 'super_admin' | 'moderator' | 'support_agent' | 'finance_admin',
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    if (admin.role !== 'super_admin') throw new ForbiddenException('Only super admin can update admin roles')
    const existing = await this.prisma.adminUser.findUnique({ where: { id: adminUserId }, select: { role: true } })
    const updated = await this.prisma.adminUser.update({
      where: { id: adminUserId },
      data: { role },
      select: { id: true, username: true, role: true, active: true, updatedAt: true },
    })
    this.audit(admin, 'admin_user.role.update', 'admin_user', adminUserId, undefined, { role: existing?.role } as any, { role } as any, undefined, context)
    return updated
  }

  async setAdminUserActive(
    adminUserId: string,
    active: boolean,
    reason: string | undefined,
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    if (admin.role !== 'super_admin') throw new ForbiddenException('Only super admin can activate/deactivate admin users')
    const existing = await this.prisma.adminUser.findUnique({ where: { id: adminUserId }, select: { active: true } })
    const updated = await this.prisma.adminUser.update({
      where: { id: adminUserId },
      data: { active },
      select: { id: true, username: true, role: true, active: true, updatedAt: true },
    })
    this.audit(admin, 'admin_user.active.update', 'admin_user', adminUserId, reason, { active: existing?.active } as any, { active } as any, undefined, context)
    return updated
  }

  async listAdminLoginHistory(limit = 100) {
    return this.prisma.adminLoginHistory.findMany({
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 500),
      include: {
        adminUser: {
          select: { id: true, username: true, role: true, active: true },
        },
      },
    }).catch(() => [])
  }

  async listUsers(query: { q?: string; status?: UserStatus; isDummyData?: boolean }) {
    const where: any = {}
    if (query.status) where.status = query.status
    if (typeof query.isDummyData === 'boolean') where.isDummyData = query.isDummyData
    if (query.q) {
      where.OR = [
        { phone: { contains: query.q, mode: 'insensitive' } },
        { email: { contains: query.q, mode: 'insensitive' } },
        { seekerProfile: { fullName: { contains: query.q, mode: 'insensitive' } } },
        { employerProfile: { companyName: { contains: query.q, mode: 'insensitive' } } },
        { employerProfile: { companyAlias: { contains: query.q, mode: 'insensitive' } } },
        { employerProfile: { contactName: { contains: query.q, mode: 'insensitive' } } },
        { employerProfile: { gstNumbers: { some: { gstNumber: { contains: query.q, mode: 'insensitive' } } } } },
      ]
    }
    return this.prisma.user.findMany({
      where,
      include: {
        seekerProfile: { select: { id: true, fullName: true, isDummyData: true, dummyBatchId: true } },
        employerProfile: { select: { id: true, companyName: true, isDummyData: true, dummyBatchId: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  }

  async getUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { seekerProfile: true, employerProfile: true },
    })
    if (!user) throw new NotFoundException('User not found')
    return user
  }

  async updateUserStatus(
    userId: string,
    status: UserStatus,
    reason: string | undefined,
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.user.findUnique({ where: { id: userId }, select: { status: true } })
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { status },
    })
    this.audit(admin, 'user.status.update', 'user', userId, reason, { status: existing?.status } as any, { status } as any, undefined, context)
    return user
  }

  async listEmployers(query: { q?: string }) {
    return this.prisma.employerProfile.findMany({
      where: query.q
        ? {
            OR: [
              { companyName: { contains: query.q, mode: 'insensitive' } },
              { companyAlias: { contains: query.q, mode: 'insensitive' } },
              { user: { phone: { contains: query.q, mode: 'insensitive' } } },
            ],
          }
        : undefined,
      include: { user: true, gstNumbers: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  }

  async getEmployer(id: string) {
    const employer = await this.prisma.employerProfile.findUnique({
      where: { id },
      include: {
        user: true,
        gstNumbers: true,
        locations: true,
        jobs: { orderBy: { createdAt: 'desc' }, take: 20 },
        creditPacks: { orderBy: { expiresAt: 'asc' }, take: 20 },
        creditTransactions: { orderBy: { createdAt: 'desc' }, take: 50 },
        payments: { orderBy: { createdAt: 'desc' }, take: 50 },
        reports: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    })
    if (!employer) throw new NotFoundException('Employer not found')
    return employer
  }

  async updateEmployerStatus(id: string, status: UserStatus, reason: string | undefined, admin: { id?: string; username: string; role: string }, context?: { ipAddress?: string; userAgent?: string }) {
    const employer = await this.prisma.employerProfile.findUnique({ where: { id } })
    if (!employer) throw new NotFoundException('Employer not found')
    const existing = await this.prisma.user.findUnique({ where: { id: employer.userId }, select: { status: true } })
    const user = await this.prisma.user.update({ where: { id: employer.userId }, data: { status } })
    this.audit(admin, 'employer.status.update', 'employer', id, reason, { status: existing?.status } as any, { status } as any, undefined, context)
    return user
  }

  async listSeekers(query: { q?: string }) {
    return this.prisma.seekerProfile.findMany({
      where: query.q
        ? {
            OR: [
              { fullName: { contains: query.q, mode: 'insensitive' } },
              { areaName: { contains: query.q, mode: 'insensitive' } },
              { user: { phone: { contains: query.q, mode: 'insensitive' } } },
            ],
          }
        : undefined,
      include: { user: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  }

  async getSeeker(id: string) {
    const seeker = await this.prisma.seekerProfile.findUnique({
      where: { id },
      include: {
        user: true,
        skills: { include: { skill: true } },
        applications: { take: 20, orderBy: { appliedAt: 'desc' } },
        reports: { take: 20, orderBy: { createdAt: 'desc' } },
      },
    })
    if (!seeker) throw new NotFoundException('Seeker not found')
    // Explicitly avoid exposing any raw KYC documents in admin payload.
    return {
      ...seeker,
      kycDocumentUrl: undefined,
      kycSelfieUrl: undefined,
      aadhaarNumber: undefined,
      panNumber: undefined,
    }
  }

  async updateSeekerStatus(id: string, status: UserStatus, reason: string | undefined, admin: { id?: string; username: string; role: string }, context?: { ipAddress?: string; userAgent?: string }) {
    const seeker = await this.prisma.seekerProfile.findUnique({ where: { id } })
    if (!seeker) throw new NotFoundException('Seeker not found')
    const existing = await this.prisma.user.findUnique({ where: { id: seeker.userId }, select: { status: true } })
    const user = await this.prisma.user.update({ where: { id: seeker.userId }, data: { status } })
    this.audit(admin, 'seeker.status.update', 'seeker', id, reason, { status: existing?.status } as any, { status } as any, undefined, context)
    return user
  }

  listJobs(query: { q?: string; status?: JobStatus }) {
    return this.prisma.job.findMany({
      where: {
        status: query.status,
        title: query.q ? { contains: query.q, mode: 'insensitive' } : undefined,
      },
      include: { employer: true, location: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  }

  async getJob(id: string) {
    const job = await this.prisma.job.findUnique({
      where: { id },
      include: { employer: true, location: true, skills: { include: { skill: true } } },
    })
    if (!job) throw new NotFoundException('Job not found')
    return job
  }

  async moderateJob(id: string, action: 'approve' | 'reject' | 'hide' | 'review', reason: string | undefined, admin: { id?: string; username: string; role: string }, context?: { ipAddress?: string; userAgent?: string }) {
    const job = await this.prisma.job.findUnique({ where: { id } })
    if (!job) throw new NotFoundException('Job not found')

    let status: JobStatus = job.status
    if (action === 'hide' || action === 'reject') status = JobStatus.closed
    if (action === 'approve') status = JobStatus.active
    if (action === 'review') status = JobStatus.paused

    const updated = await this.prisma.job.update({
      where: { id },
      data: { status, closedAt: status === JobStatus.closed ? new Date() : job.closedAt },
    })
    this.audit(admin, 'job.moderation', 'job', id, reason, { status: job.status } as any, { action, status } as any, undefined, context)
    return updated
  }

  listReports(query: { status?: ReportStatus }) {
    return this.prisma.report.findMany({
      where: { status: query.status },
      include: { reporter: true, reportedJob: true, reportedEmployer: true, reportedSeeker: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  }

  async getReport(id: string) {
    const report = await this.prisma.report.findUnique({
      where: { id },
      include: { reporter: true, reportedJob: true, reportedEmployer: true, reportedSeeker: true },
    })
    if (!report) throw new NotFoundException('Report not found')
    return report
  }

  async resolveReport(id: string, status: ReportStatus, resolutionNote: string | undefined, admin: { id?: string; username: string; role: string }, context?: { ipAddress?: string; userAgent?: string }) {
    const existing = await this.prisma.report.findUnique({ where: { id }, select: { status: true } })
    const report = await this.prisma.report.update({
      where: { id },
      data: {
        status,
        resolutionNote,
        resolvedBy: admin.username,
        resolvedAt: new Date(),
      },
    })
    this.audit(admin, 'report.resolve', 'report', id, resolutionNote, { status: existing?.status } as any, { status } as any, undefined, context)
    return report
  }

  async markReportReviewing(
    id: string,
    note: string | undefined,
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.report.findUnique({ where: { id }, select: { status: true } })
    if (!existing) throw new NotFoundException('Report not found')
    const updated = await this.prisma.report.update({
      where: { id },
      data: { status: ReportStatus.reviewing, resolutionNote: note || null },
    })
    this.audit(admin, 'report.mark_reviewing', 'report', id, note, { status: existing.status } as any, { status: ReportStatus.reviewing } as any, undefined, context)
    return updated
  }

  async suspendEntityFromReport(
    reportId: string,
    note: string | undefined,
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: { reportedEmployer: true, reportedSeeker: true, reportedJob: true },
    })
    if (!report) throw new NotFoundException('Report not found')
    if (report.reportedEmployer?.userId) {
      await this.prisma.user.update({ where: { id: report.reportedEmployer.userId }, data: { status: UserStatus.suspended } })
      this.audit(admin, 'report.entity.suspend', 'user', report.reportedEmployer.userId, note, undefined, { status: UserStatus.suspended } as any, { reportId }, context)
    }
    if (report.reportedSeeker?.userId) {
      await this.prisma.user.update({ where: { id: report.reportedSeeker.userId }, data: { status: UserStatus.suspended } })
      this.audit(admin, 'report.entity.suspend', 'user', report.reportedSeeker.userId, note, undefined, { status: UserStatus.suspended } as any, { reportId }, context)
    }
    if (report.reportedJobId) {
      await this.prisma.job.update({ where: { id: report.reportedJobId }, data: { status: JobStatus.closed, closedAt: new Date() } })
      this.audit(admin, 'report.job.hide', 'job', report.reportedJobId, note, undefined, { status: JobStatus.closed } as any, { reportId }, context)
    }
    return { success: true, reportId }
  }

  async reinstateEntityFromReport(
    reportId: string,
    note: string | undefined,
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: { reportedEmployer: true, reportedSeeker: true, reportedJob: true },
    })
    if (!report) throw new NotFoundException('Report not found')
    if (report.reportedEmployer?.userId) {
      await this.prisma.user.update({ where: { id: report.reportedEmployer.userId }, data: { status: UserStatus.active } })
      this.audit(admin, 'report.entity.reinstate', 'user', report.reportedEmployer.userId, note, undefined, { status: UserStatus.active } as any, { reportId }, context)
    }
    if (report.reportedSeeker?.userId) {
      await this.prisma.user.update({ where: { id: report.reportedSeeker.userId }, data: { status: UserStatus.active } })
      this.audit(admin, 'report.entity.reinstate', 'user', report.reportedSeeker.userId, note, undefined, { status: UserStatus.active } as any, { reportId }, context)
    }
    if (report.reportedJobId) {
      await this.prisma.job.update({ where: { id: report.reportedJobId }, data: { status: JobStatus.active, closedAt: null } })
      this.audit(admin, 'report.job.unhide', 'job', report.reportedJobId, note, undefined, { status: JobStatus.active } as any, { reportId }, context)
    }
    return { success: true, reportId }
  }

  async hideJobFromReport(
    reportId: string,
    note: string | undefined,
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    const report = await this.prisma.report.findUnique({ where: { id: reportId }, select: { reportedJobId: true } })
    if (!report?.reportedJobId) throw new NotFoundException('Reported job not found')
    const updated = await this.prisma.job.update({
      where: { id: report.reportedJobId },
      data: { status: JobStatus.closed, closedAt: new Date() },
    })
    this.audit(admin, 'report.job.hide', 'job', report.reportedJobId, note, undefined, { status: updated.status } as any, { reportId }, context)
    return updated
  }

  async unhideJobFromReport(
    reportId: string,
    note: string | undefined,
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    const report = await this.prisma.report.findUnique({ where: { id: reportId }, select: { reportedJobId: true } })
    if (!report?.reportedJobId) throw new NotFoundException('Reported job not found')
    const updated = await this.prisma.job.update({
      where: { id: report.reportedJobId },
      data: { status: JobStatus.active, closedAt: null },
    })
    this.audit(admin, 'report.job.unhide', 'job', report.reportedJobId, note, undefined, { status: updated.status } as any, { reportId }, context)
    return updated
  }

  async sendWarningFromReport(
    reportId: string,
    warningMessage: string | undefined,
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: { reportedEmployer: true, reportedSeeker: true },
    })
    if (!report) throw new NotFoundException('Report not found')
    const targetUserId = report.reportedEmployer?.userId || report.reportedSeeker?.userId
    if (!targetUserId) throw new NotFoundException('No user target found')
    const message = warningMessage?.trim() || 'A complaint was raised on your account. Please follow platform safety guidelines.'
    await this.prisma.notification.create({
      data: {
        userId: targetUserId,
        type: 'report_resolved' as any,
        title: 'Account warning',
        body: message,
        referenceType: 'report',
        referenceId: reportId,
      },
    })
    this.audit(admin, 'report.warning.sent', 'report', reportId, message, undefined, { targetUserId } as any, undefined, context)
    return { success: true, reportId, targetUserId }
  }

  async assignReport(
    id: string,
    assignee: { adminUserId?: string; adminUsername?: string; assignmentNote?: string },
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    if (!['super_admin', 'moderator'].includes(admin.role)) {
      throw new ForbiddenException('Only super admin or moderator can assign reports')
    }
    const existing = await this.prisma.report.findUnique({
      where: { id },
      select: { id: true, assignedAdminUserId: true, assignedAdminUsername: true, status: true },
    })
    if (!existing) throw new NotFoundException('Report not found')

    let targetAdminUserId: string | null = null
    let targetAdminUsername: string | null = null

    if (assignee.adminUserId) {
      const adminUser = await this.prisma.adminUser.findUnique({
        where: { id: assignee.adminUserId },
        select: { id: true, username: true, active: true },
      })
      if (!adminUser || !adminUser.active) throw new NotFoundException('Assignee admin user not found or inactive')
      targetAdminUserId = adminUser.id
      targetAdminUsername = adminUser.username
    } else if (assignee.adminUsername?.trim()) {
      const adminUser = await this.prisma.adminUser.findUnique({
        where: { username: assignee.adminUsername.trim() },
        select: { id: true, username: true, active: true },
      })
      if (!adminUser || !adminUser.active) throw new NotFoundException('Assignee admin user not found or inactive')
      targetAdminUserId = adminUser.id
      targetAdminUsername = adminUser.username
    } else {
      throw new NotFoundException('Assignee is required')
    }

    const updated = await this.prisma.report.update({
      where: { id },
      data: {
        assignedAdminUserId: targetAdminUserId,
        assignedAdminUsername: targetAdminUsername,
        assignmentNote: assignee.assignmentNote?.trim() || null,
        assignedAt: new Date(),
        status: existing.status === ReportStatus.pending ? ReportStatus.reviewing : existing.status,
      },
    })

    this.audit(
      admin,
      'report.assign',
      'report',
      id,
      assignee.assignmentNote,
      { assignedAdminUserId: existing.assignedAdminUserId, assignedAdminUsername: existing.assignedAdminUsername } as any,
      { assignedAdminUserId: targetAdminUserId, assignedAdminUsername: targetAdminUsername } as any,
      undefined,
      context,
    )
    return updated
  }

  async escalateReport(
    id: string,
    escalationReason: string | undefined,
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    if (!['super_admin', 'moderator'].includes(admin.role)) {
      throw new ForbiddenException('Only super admin or moderator can escalate reports')
    }
    const existing = await this.prisma.report.findUnique({
      where: { id },
      select: { id: true, escalated: true, escalationReason: true, status: true },
    })
    if (!existing) throw new NotFoundException('Report not found')

    const updated = await this.prisma.report.update({
      where: { id },
      data: {
        escalated: true,
        escalatedBy: admin.username,
        escalationReason: escalationReason?.trim() || null,
        escalatedAt: new Date(),
        status: existing.status === ReportStatus.pending ? ReportStatus.reviewing : existing.status,
      },
    })

    this.audit(
      admin,
      'report.escalate',
      'report',
      id,
      escalationReason,
      { escalated: existing.escalated, escalationReason: existing.escalationReason } as any,
      { escalated: true, escalationReason: escalationReason?.trim() || null } as any,
      undefined,
      context,
    )
    await this.createAdminNotification({
      type: 'high_severity_report',
      severity: 'high',
      title: 'Report escalated',
      message: `Report ${id} was escalated by ${admin.username}`,
      entityType: 'report',
      entityId: id,
    })
    return updated
  }

  async listGst(query?: { q?: string }) {
    const gstRecords = await this.prisma.employerGst.findMany({
      where: query?.q
        ? {
            OR: [
              { gstNumber: { contains: query.q, mode: 'insensitive' } },
              { legalName: { contains: query.q, mode: 'insensitive' } },
              { tradeName: { contains: query.q, mode: 'insensitive' } },
              { employer: { companyName: { contains: query.q, mode: 'insensitive' } } },
            ],
          }
        : undefined,
      include: { employer: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    const blacklistRows = await this.prisma.gstBlacklist.findMany({
      where: { status: 'active' },
      orderBy: { addedAt: 'desc' },
      take: 500,
    }).catch(() => [])
    return {
      records: gstRecords,
      blacklist: blacklistRows.length > 0 ? blacklistRows.map((x) => x.gstNumber) : [...AdminService.gstBlacklist],
      blacklistRecords: blacklistRows,
    }
  }

  async blacklistGst(gstNumber: string, reason: string | undefined, admin: { id?: string; username: string; role: string }, context?: { ipAddress?: string; userAgent?: string }) {
    const normalized = gstNumber.toUpperCase().trim()
    AdminService.gstBlacklist.add(normalized)
    const existing = await this.prisma.gstBlacklist.findUnique({ where: { gstNumber: normalized } }).catch(() => null)
    if (existing) {
      await this.prisma.gstBlacklist.update({
        where: { gstNumber: normalized },
        data: {
          status: 'active',
          reason: reason || existing.reason,
          addedByAdminId: admin.id,
          addedByAdminUsername: admin.username,
          addedAt: new Date(),
          removedAt: null,
          removedByAdminId: null,
          removedByAdminUsername: null,
        },
      }).catch(() => undefined)
    } else {
      await this.prisma.gstBlacklist.create({
        data: {
          gstNumber: normalized,
          reason,
          status: 'active',
          notes: reason,
          addedByAdminId: admin.id,
          addedByAdminUsername: admin.username,
        },
      }).catch(() => undefined)
    }
    this.audit(admin, 'gst.blacklist.add', 'gst', normalized, reason, { blacklisted: false }, { blacklisted: true }, undefined, context)
    return { success: true, gstNumber: normalized }
  }

  async unblacklistGst(gstNumber: string, admin: { id?: string; username: string; role: string }, context?: { ipAddress?: string; userAgent?: string }) {
    const normalized = gstNumber.toUpperCase().trim()
    AdminService.gstBlacklist.delete(normalized)
    await this.prisma.gstBlacklist.updateMany({
      where: { gstNumber: normalized, status: 'active' },
      data: {
        status: 'removed',
        removedAt: new Date(),
        removedByAdminId: admin.id,
        removedByAdminUsername: admin.username,
      },
    }).catch(() => undefined)
    this.audit(admin, 'gst.blacklist.remove', 'gst', normalized, undefined, { blacklisted: true }, { blacklisted: false }, undefined, context)
    return { success: true, gstNumber: normalized }
  }

  async retryGstVerification(gstNumber: string, admin: { id?: string; username: string; role: string }, context?: { ipAddress?: string; userAgent?: string }) {
    const normalized = gstNumber.toUpperCase().trim()
    const result = await this.gstService.verifyGst(normalized)
    const status = (result.status || '').toLowerCase().includes('active') ? 'Active' : 'Suspended'
    await this.prisma.employerGst.updateMany({
      where: { gstNumber: normalized },
      data: {
        verified: result.valid,
        verifiedAt: result.valid ? new Date() : null,
        gstStatus: status as any,
        lastVerificationAt: new Date(),
        verificationSummary: result as any,
      },
    })
    this.audit(admin, 'gst.verify.retry', 'gst', normalized, undefined, undefined, { valid: result.valid, status: result.status } as any, undefined, context)
    return result
  }

  async markGstSuspicious(gstNumber: string, reason: string | undefined, admin: { id?: string; username: string; role: string }, context?: { ipAddress?: string; userAgent?: string }) {
    const normalized = gstNumber.toUpperCase().trim()
    const updated = await this.prisma.employerGst.updateMany({
      where: { gstNumber: normalized },
      data: {
        suspicious: true,
        suspiciousReason: reason || 'Marked suspicious by admin',
        suspiciousMarkedBy: admin.username,
        suspiciousMarkedAt: new Date(),
      },
    })
    if (updated.count === 0) throw new NotFoundException('GST record not found')
    this.audit(admin, 'gst.mark.suspicious', 'gst', normalized, reason, { suspicious: false }, { suspicious: true } as any, undefined, context)
    return { success: true, gstNumber: normalized }
  }

  listPayments() {
    return this.prisma.payment.findMany({
      include: { employer: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  }

  async getPayment(id: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id }, include: { employer: true } })
    if (!payment) throw new NotFoundException('Payment not found')
    return payment
  }

  async reconcilePayment(
    id: string,
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
    input?: { action?: 'verify' | 'retry_webhook' | 'mark_refund' | 'mark_adjustment'; note?: string },
  ) {
    const payment = await this.prisma.payment.findUnique({ where: { id } })
    if (!payment) throw new NotFoundException('Payment not found')
    const action = input?.action || 'verify'
    if (payment.status !== 'captured' && action !== 'mark_refund') {
      await this.createAdminNotification({
        type: 'payment_webhook_failure',
        severity: 'medium',
        title: 'Payment reconciliation required',
        message: `Payment ${id} is ${payment.status} and requires reconciliation`,
        entityType: 'payment',
        entityId: id,
        targetRole: 'finance_admin',
      })
    }
    let nextStatus = payment.status
    let webhookStatus = payment.webhookStatus || null
    let webhookLastError = payment.webhookLastError || null
    let webhookRetryCount = payment.webhookRetryCount

    if (action === 'retry_webhook') {
      webhookRetryCount += 1
      webhookStatus = payment.status === 'captured' ? 'success' : 'retry_pending'
      webhookLastError = payment.status === 'captured' ? null : 'Webhook retry required'
    }
    if (action === 'mark_refund') {
      nextStatus = 'refunded' as any
      webhookStatus = 'manual_refund'
      webhookLastError = null
    }
    if (action === 'mark_adjustment') {
      webhookStatus = 'manual_adjustment'
    }
    if (action === 'verify') {
      webhookStatus = payment.status === 'captured' ? 'verified' : 'verification_failed'
      webhookLastError = payment.status === 'captured' ? null : 'Payment not captured'
    }

    const updated = await this.prisma.payment.update({
      where: { id },
      data: {
        status: nextStatus,
        webhookStatus,
        webhookLastError,
        webhookRetryCount,
        reconciledAt: new Date(),
        reconciledBy: admin.username,
        reconciliationNote: input?.note || null,
      },
    })

    this.audit(admin, 'payment.reconcile', 'payment', id, input?.note, { status: payment.status, webhookStatus: payment.webhookStatus } as any, { status: updated.status, webhookStatus: updated.webhookStatus, action } as any, undefined, context)
    return { success: true, paymentId: id, status: updated.status, webhookStatus: updated.webhookStatus, webhookRetryCount: updated.webhookRetryCount }
  }

  async listAdminNotifications(admin: { id?: string; username: string; role: string }, query?: { unreadOnly?: boolean; limit?: number }) {
    return this.prisma.adminNotification.findMany({
      where: {
        ...(query?.unreadOnly ? { read: false } : {}),
        OR: [
          { adminUserId: admin.id },
          { targetRole: admin.role },
          { adminUserId: null, targetRole: null },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(query?.limit || 100, 1), 500),
    })
  }

  async markAdminNotificationRead(id: string) {
    const existing = await this.prisma.adminNotification.findUnique({ where: { id } })
    if (!existing) throw new NotFoundException('Admin notification not found')
    return this.prisma.adminNotification.update({
      where: { id },
      data: { read: true, readAt: new Date() },
    })
  }

  async getCredits(employerId: string) {
    const [employer, transactions, packs] = await Promise.all([
      this.prisma.employerProfile.findUnique({ where: { id: employerId }, include: { user: true } }),
      this.prisma.creditTransaction.findMany({ where: { employerId }, orderBy: { createdAt: 'desc' }, take: 100 }),
      this.prisma.creditPack.findMany({ where: { employerId }, orderBy: { expiresAt: 'asc' } }),
    ])
    if (!employer) throw new NotFoundException('Employer not found')
    return { employer, transactions, packs }
  }

  async adjustCredits(employerId: string, credits: number, reason: string | undefined, admin: { id?: string; username: string; role: string }, context?: { ipAddress?: string; userAgent?: string }) {
    if (!['super_admin', 'finance_admin'].includes(admin.role)) {
      throw new ForbiddenException('Only super admin or finance admin can adjust credits')
    }
    const employer = await this.prisma.employerProfile.findUnique({ where: { id: employerId } })
    if (!employer) throw new NotFoundException('Employer not found')
    const next = Math.max(0, employer.freeQuotaRemaining + credits)
    await this.prisma.employerProfile.update({
      where: { id: employerId },
      data: { freeQuotaRemaining: next },
    })
    const txType = credits >= 0 ? 'free_quota' : 'refund'
    await this.prisma.creditTransaction.create({
      data: {
        employerId,
        type: txType as any,
        credits,
        reason: reason || undefined,
        adminActor: admin.username,
      },
    })
    this.audit(admin, 'credits.adjust', 'employer', employerId, reason, { freeQuotaRemaining: employer.freeQuotaRemaining } as any, { freeQuotaRemaining: next, credits } as any, undefined, context)
    return { success: true, freeQuotaRemaining: next }
  }

  async getKyc(userId: string) {
    const seeker = await this.prisma.seekerProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        userId: true,
        kycVerified: true,
        kycProvider: true,
        kycVerifiedAt: true,
        kycRefHash: true,
        kycFailedReason: true,
        kycRetryCount: true,
        kycSupportReview: true,
        kycSupportReviewNote: true,
        kycSupportReviewAt: true,
        kycProviderIssueEscalated: true,
        kycProviderIssueNote: true,
        kycProviderIssueEscalatedAt: true,
      },
    })
    if (!seeker) throw new NotFoundException('KYC profile not found')
    const duplicateRefHashCount = seeker.kycRefHash
      ? await this.prisma.seekerProfile.count({
          where: {
            kycRefHash: seeker.kycRefHash,
            userId: { not: userId },
          },
        }).catch(() => 0)
      : 0
    return {
      ...seeker,
      duplicateHashConflict: duplicateRefHashCount > 0,
    }
  }

  async markKycSupportReview(
    userId: string,
    note: string | undefined,
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.seekerProfile.findUnique({
      where: { userId },
      select: { id: true, kycSupportReview: true, kycSupportReviewNote: true },
    })
    if (!existing) throw new NotFoundException('KYC profile not found')
    const updated = await this.prisma.seekerProfile.update({
      where: { userId },
      data: {
        kycSupportReview: true,
        kycSupportReviewNote: note || null,
        kycSupportReviewAt: new Date(),
      },
    })
    this.audit(admin, 'kyc.support_review.mark', 'kyc', existing.id, note, { kycSupportReview: existing.kycSupportReview, note: existing.kycSupportReviewNote } as any, { kycSupportReview: true, note } as any, undefined, context)
    return updated
  }

  async resetKycFailedAttempts(
    userId: string,
    note: string | undefined,
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.seekerProfile.findUnique({
      where: { userId },
      select: { id: true, kycRetryCount: true },
    })
    if (!existing) throw new NotFoundException('KYC profile not found')
    const updated = await this.prisma.seekerProfile.update({
      where: { userId },
      data: {
        kycRetryCount: 0,
        kycFailedReason: null,
      },
    })
    this.audit(admin, 'kyc.retry_count.reset', 'kyc', existing.id, note, { kycRetryCount: existing.kycRetryCount } as any, { kycRetryCount: 0 } as any, undefined, context)
    return updated
  }

  async escalateKycProviderIssue(
    userId: string,
    note: string | undefined,
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.seekerProfile.findUnique({
      where: { userId },
      select: { id: true, kycProviderIssueEscalated: true, kycProviderIssueNote: true, kycProvider: true },
    })
    if (!existing) throw new NotFoundException('KYC profile not found')
    const updated = await this.prisma.seekerProfile.update({
      where: { userId },
      data: {
        kycProviderIssueEscalated: true,
        kycProviderIssueNote: note || null,
        kycProviderIssueEscalatedAt: new Date(),
      },
    })
    await this.createAdminNotification({
      type: 'kyc_provider_failure',
      severity: 'medium',
      title: 'KYC provider issue escalated',
      message: `User ${userId} KYC provider issue escalated (${existing.kycProvider || 'unknown provider'})`,
      entityType: 'kyc',
      entityId: existing.id,
      targetRole: 'support_agent',
    })
    this.audit(admin, 'kyc.provider_issue.escalate', 'kyc', existing.id, note, { escalated: existing.kycProviderIssueEscalated, note: existing.kycProviderIssueNote } as any, { escalated: true, note } as any, undefined, context)
    return updated
  }

  async getAuditLogs(query?: {
    action?: string
    entityType?: string
    adminUsername?: string
    entityId?: string
    from?: string
    to?: string
    q?: string
    limit?: number
  }) {
    const where: any = {}
    if (query?.action) where.action = query.action
    if (query?.entityType) where.entityType = query.entityType
    if (query?.entityId) where.entityId = { contains: query.entityId, mode: 'insensitive' }
    if (query?.adminUsername) where.adminUsername = { contains: query.adminUsername, mode: 'insensitive' }
    if (query?.from || query?.to) {
      where.createdAt = {}
      if (query.from) where.createdAt.gte = new Date(query.from)
      if (query.to) where.createdAt.lte = new Date(query.to)
    }
    if (query?.q) {
      where.OR = [
        { action: { contains: query.q, mode: 'insensitive' } },
        { entityType: { contains: query.q, mode: 'insensitive' } },
        { entityId: { contains: query.q, mode: 'insensitive' } },
        { reason: { contains: query.q, mode: 'insensitive' } },
      ]
    }
    try {
      return await this.prisma.adminAuditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: Math.min(Math.max(query?.limit || 100, 1), 500),
      })
    } catch {
      return [...AdminService.auditLogs].reverse()
    }
  }

  async getDummyDataBatches() {
    const [dummyUsers, dummySeekers, dummyEmployers, dummyJobs, dummyApplications] = await Promise.all([
      this.prisma.user.groupBy({
        by: ['dummyBatchId'],
        where: { isDummyData: true, dummyBatchId: { not: null } },
        _count: { _all: true },
        orderBy: { dummyBatchId: 'asc' },
      }).catch(() => []),
      this.prisma.seekerProfile.groupBy({
        by: ['dummyBatchId'],
        where: { isDummyData: true, dummyBatchId: { not: null } },
        _count: { _all: true },
        orderBy: { dummyBatchId: 'asc' },
      }).catch(() => []),
      this.prisma.employerProfile.groupBy({
        by: ['dummyBatchId'],
        where: { isDummyData: true, dummyBatchId: { not: null } },
        _count: { _all: true },
        orderBy: { dummyBatchId: 'asc' },
      }).catch(() => []),
      this.prisma.job.groupBy({
        by: ['dummyBatchId'],
        where: { isDummyData: true, dummyBatchId: { not: null } },
        _count: { _all: true },
        orderBy: { dummyBatchId: 'asc' },
      }).catch(() => []),
      this.prisma.application.groupBy({
        by: ['dummyBatchId'],
        where: { isDummyData: true, dummyBatchId: { not: null } },
        _count: { _all: true },
        orderBy: { dummyBatchId: 'asc' },
      }).catch(() => []),
    ])

    const normalize = (rows: Array<{ dummyBatchId: string | null; _count: { _all: number } }>) =>
      rows
        .filter((x) => !!x.dummyBatchId)
        .map((x) => ({ dummyBatchId: x.dummyBatchId, _count: x._count._all }))

    return {
      dummyUsers: normalize(dummyUsers as any),
      dummySeekers: normalize(dummySeekers as any),
      dummyEmployers: normalize(dummyEmployers as any),
      dummyJobs: normalize(dummyJobs as any),
      dummyApplications: normalize(dummyApplications as any),
    }
  }

  async addNote(
    admin: { id?: string; username: string; role: string },
    dto: { entityType: string; entityId: string; note: string; visibility?: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    const created = await this.prisma.adminNote.create({
      data: {
        adminUserId: admin.id,
        adminUsername: admin.username,
        adminRole: admin.role,
        entityType: dto.entityType,
        entityId: dto.entityId,
        note: dto.note,
        visibility: dto.visibility || 'internal',
      },
    })

    this.audit(
      admin,
      'admin.note.add',
      dto.entityType,
      dto.entityId,
      undefined,
      undefined,
      { noteId: created.id, visibility: created.visibility } as any,
      undefined,
      context,
    )
    return created
  }

  async listNotes(query: { entityType?: string; entityId?: string; limit?: number }) {
    return this.prisma.adminNote.findMany({
      where: {
        entityType: query.entityType,
        entityId: query.entityId,
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(query.limit || 100, 1), 500),
    })
  }

  async getEntityTimeline(query: { entityType: string; entityId: string; limit?: number }) {
    const limit = Math.min(Math.max(query.limit || 100, 1), 500)
    const [notes, auditLogs] = await Promise.all([
      this.prisma.adminNote.findMany({
        where: { entityType: query.entityType, entityId: query.entityId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      this.prisma.adminAuditLog.findMany({
        where: { entityType: query.entityType, entityId: query.entityId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
    ])

    const baseEvents = await this.getBaseEntityEvents(query.entityType, query.entityId)

    const merged = [
      ...baseEvents,
      ...notes.map((n) => ({
        type: 'note',
        timestamp: n.createdAt,
        actor: n.adminUsername,
        actorRole: n.adminRole,
        message: n.note,
        visibility: n.visibility,
        id: n.id,
      })),
      ...auditLogs.map((a) => ({
        type: 'audit',
        timestamp: a.createdAt,
        actor: a.adminUsername,
        actorRole: a.adminRole,
        action: a.action,
        message: a.reason || a.action,
        id: a.id,
        oldValue: a.oldValue,
        newValue: a.newValue,
        metadata: a.metadata,
      })),
    ].sort((a: any, b: any) => +new Date(b.timestamp) - +new Date(a.timestamp))

    return merged.slice(0, limit)
  }

  async createExportJob(
    dto: { entityType: string; masked?: boolean; filters?: Record<string, unknown> },
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    const entityType = dto.entityType.trim().toLowerCase()
    if (!['users', 'employers', 'seekers', 'jobs', 'reports', 'payments', 'gst', 'kyc'].includes(entityType)) {
      throw new BadRequestException('Unsupported export entity type')
    }
    const masked = dto.masked ?? true
    if (!masked && !['super_admin', 'finance_admin'].includes(admin.role)) {
      throw new ForbiddenException('Only super_admin or finance_admin can request unmasked exports')
    }

    const job = await this.prisma.adminExportJob.create({
      data: {
        requestedByAdminUserId: admin.id,
        requestedByUsername: admin.username,
        requestedByRole: admin.role,
        entityType,
        masked,
        filters: (dto.filters ?? {}) as any,
        status: 'pending',
      },
    })
    this.audit(admin, 'export.requested', 'admin_export', job.id, undefined, undefined, { entityType, masked } as any, undefined, context)

    // Queue semantics: create as pending, then process.
    await this.processExportJob(job.id, admin, context)

    return this.prisma.adminExportJob.findUnique({ where: { id: job.id } })
  }

  async listExportJobs(limit = 100) {
    return this.prisma.adminExportJob.findMany({
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 500),
      select: {
        id: true,
        requestedByUsername: true,
        requestedByRole: true,
        entityType: true,
        masked: true,
        status: true,
        rowCount: true,
        fileName: true,
        failureReason: true,
        completedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    })
  }

  async getExportJob(id: string) {
    const job = await this.prisma.adminExportJob.findUnique({ where: { id } })
    if (!job) throw new NotFoundException('Export job not found')
    return job
  }

  createSignedExportToken(exportJobId: string, expiresInMinutes: number, admin: { username: string; role: string }) {
    const minutes = Math.min(Math.max(expiresInMinutes || 15, 1), 240)
    const expiresAtMs = Date.now() + minutes * 60_000
    const payload = `${exportJobId}.${expiresAtMs}`
    const signature = createHmac('sha256', this.getAdminSigningSecret())
      .update(payload)
      .digest('hex')
    const token = `${payload}.${signature}`
    this.audit(admin as any, 'export.signed_url.created', 'admin_export', exportJobId, `expiresInMinutes=${minutes}`)
    return { token, expiresAt: new Date(expiresAtMs).toISOString() }
  }

  async getExportBySignedToken(exportJobId: string, token: string) {
    const parts = token.split('.')
    if (parts.length < 3) throw new ForbiddenException('Invalid download token')
    const signedId = parts[0]
    const expiresAtRaw = parts[1]
    const signature = parts.slice(2).join('.')
    if (signedId !== exportJobId) throw new ForbiddenException('Invalid download token')
    const expiresAtMs = Number(expiresAtRaw)
    if (!Number.isFinite(expiresAtMs) || Date.now() > expiresAtMs) throw new ForbiddenException('Download token expired')
    const payload = `${signedId}.${expiresAtMs}`
    const expected = createHmac('sha256', this.getAdminSigningSecret())
      .update(payload)
      .digest('hex')
    if (!/^[a-f0-9]{64}$/i.test(signature)) {
      throw new ForbiddenException('Invalid download token')
    }
    const sigBuf = Buffer.from(signature, 'hex')
    const expectedBuf = Buffer.from(expected, 'hex')
    if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
      throw new ForbiddenException('Invalid download token')
    }

    const job = await this.getExportJob(exportJobId)
    if (job.status !== 'completed' || !job.fileContent) {
      throw new BadRequestException('Export is not ready')
    }
    return job
  }

  private async getBaseEntityEvents(entityType: string, entityId: string) {
    const t = entityType.toLowerCase()
    const event = (id: string, timestamp: Date, message: string) => ({
      id,
      type: 'system',
      timestamp,
      actor: 'system',
      actorRole: 'system',
      message,
    })

    if (t === 'user') {
      const user = await this.prisma.user.findUnique({ where: { id: entityId }, select: { id: true, createdAt: true, updatedAt: true } })
      if (!user) return []
      return [event(`user-created-${user.id}`, user.createdAt, 'User created'), event(`user-updated-${user.id}`, user.updatedAt, 'User updated')]
    }
    if (t === 'employer') {
      const employer = await this.prisma.employerProfile.findUnique({ where: { id: entityId }, select: { id: true, createdAt: true, updatedAt: true } })
      if (!employer) return []
      return [event(`employer-created-${employer.id}`, employer.createdAt, 'Employer profile created'), event(`employer-updated-${employer.id}`, employer.updatedAt, 'Employer profile updated')]
    }
    if (t === 'seeker') {
      const seeker = await this.prisma.seekerProfile.findUnique({ where: { id: entityId }, select: { id: true, createdAt: true, updatedAt: true } })
      if (!seeker) return []
      return [event(`seeker-created-${seeker.id}`, seeker.createdAt, 'Seeker profile created'), event(`seeker-updated-${seeker.id}`, seeker.updatedAt, 'Seeker profile updated')]
    }
    if (t === 'job') {
      const job = await this.prisma.job.findUnique({ where: { id: entityId }, select: { id: true, createdAt: true, updatedAt: true, publishedAt: true, closedAt: true } })
      if (!job) return []
      return [
        event(`job-created-${job.id}`, job.createdAt, 'Job created'),
        ...(job.publishedAt ? [event(`job-published-${job.id}`, job.publishedAt, 'Job published')] : []),
        ...(job.closedAt ? [event(`job-closed-${job.id}`, job.closedAt, 'Job closed')] : []),
        event(`job-updated-${job.id}`, job.updatedAt, 'Job updated'),
      ]
    }
    if (t === 'report') {
      const report = await this.prisma.report.findUnique({ where: { id: entityId }, select: { id: true, createdAt: true, resolvedAt: true } })
      if (!report) return []
      return [
        event(`report-created-${report.id}`, report.createdAt, 'Report created'),
        ...(report.resolvedAt ? [event(`report-resolved-${report.id}`, report.resolvedAt, 'Report resolved')] : []),
      ]
    }
    if (t === 'payment') {
      const payment = await this.prisma.payment.findUnique({ where: { id: entityId }, select: { id: true, createdAt: true, capturedAt: true } })
      if (!payment) return []
      return [
        event(`payment-created-${payment.id}`, payment.createdAt, 'Payment created'),
        ...(payment.capturedAt ? [event(`payment-captured-${payment.id}`, payment.capturedAt, 'Payment captured')] : []),
      ]
    }
    if (t === 'gst') {
      const gst = await this.prisma.employerGst.findUnique({ where: { id: entityId }, select: { id: true, createdAt: true, verifiedAt: true } })
      if (!gst) return []
      return [
        event(`gst-created-${gst.id}`, gst.createdAt, 'GST record created'),
        ...(gst.verifiedAt ? [event(`gst-verified-${gst.id}`, gst.verifiedAt, 'GST verified')] : []),
      ]
    }
    if (t === 'kyc') {
      const seeker = await this.prisma.seekerProfile.findUnique({ where: { id: entityId }, select: { id: true, createdAt: true, kycVerifiedAt: true } })
      if (!seeker) return []
      return [
        event(`kyc-profile-created-${seeker.id}`, seeker.createdAt, 'KYC profile created'),
        ...(seeker.kycVerifiedAt ? [event(`kyc-verified-${seeker.id}`, seeker.kycVerifiedAt, 'KYC verified')] : []),
      ]
    }

    return []
  }

  async clearDummyData(batchId: string, admin: { id?: string; username: string; role: string }, context?: { ipAddress?: string; userAgent?: string }) {
    const isProd = (process.env.NODE_ENV || '').toLowerCase() === 'production'
    const allowProd = (process.env.ADMIN_ALLOW_DUMMY_CLEAR_IN_PROD || '').toLowerCase() === 'true'
    if (isProd && !allowProd) {
      throw new ForbiddenException('Dummy data clear is blocked in production unless explicitly enabled')
    }
    const [users, seekers, employers, jobs, applications] = await Promise.all([
      this.prisma.user.deleteMany({ where: { isDummyData: true, dummyBatchId: batchId } }),
      this.prisma.seekerProfile.deleteMany({ where: { isDummyData: true, dummyBatchId: batchId } }),
      this.prisma.employerProfile.deleteMany({ where: { isDummyData: true, dummyBatchId: batchId } }),
      this.prisma.job.deleteMany({ where: { isDummyData: true, dummyBatchId: batchId } }),
      this.prisma.application.deleteMany({ where: { isDummyData: true, dummyBatchId: batchId } }),
    ])
    const clearedCounts = {
      users: users.count,
      seekers: seekers.count,
      employers: employers.count,
      jobs: jobs.count,
      applications: applications.count,
    }
    this.audit(admin, 'dummy_data.clear', 'dummy_batch', batchId, undefined, undefined, { batchId, clearedCounts } as any, undefined, context)
    return { success: true, batchId, clearedCounts }
  }

  private async processExportJob(
    exportJobId: string,
    admin: { id?: string; username: string; role: string },
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    const job = await this.prisma.adminExportJob.findUnique({ where: { id: exportJobId } })
    if (!job) return
    await this.prisma.adminExportJob.update({ where: { id: exportJobId }, data: { status: 'processing' } })
    try {
      const rows = await this.buildExportRows(job.entityType, job.masked, (job.filters ?? {}) as Record<string, unknown>)
      const csv = this.toCsv(rows)
      await this.prisma.adminExportJob.update({
        where: { id: exportJobId },
        data: {
          status: 'completed',
          rowCount: rows.length,
          fileName: `${job.entityType}-export-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`,
          fileContent: csv,
          fileMimeType: 'text/csv',
          completedAt: new Date(),
          failureReason: null,
        },
      })
      this.audit(admin, 'export.completed', 'admin_export', exportJobId, undefined, undefined, { rowCount: rows.length } as any, undefined, context)
    } catch (error: any) {
      await this.prisma.adminExportJob.update({
        where: { id: exportJobId },
        data: {
          status: 'failed',
          failureReason: error?.message?.slice(0, 500) || 'Export failed',
          completedAt: new Date(),
        },
      })
      this.audit(admin, 'export.failed', 'admin_export', exportJobId, error?.message)
    }
  }

  private async buildExportRows(entityType: string, masked: boolean, filters: Record<string, unknown>) {
    if (entityType === 'users') {
      const rows = await this.prisma.user.findMany({
        take: 2000,
        orderBy: { createdAt: 'desc' },
        where: {
          status: typeof filters.status === 'string' ? (filters.status as any) : undefined,
        },
      })
      return rows.map((u) => ({
        id: u.id,
        phone: masked ? this.maskPhone(u.phone) : u.phone,
        email: masked ? this.maskEmail(u.email) : (u.email || ''),
        accountType: u.accountType,
        status: u.status,
        createdAt: u.createdAt.toISOString(),
      }))
    }
    if (entityType === 'payments') {
      const rows = await this.prisma.payment.findMany({ take: 2000, orderBy: { createdAt: 'desc' }, include: { employer: true } })
      return rows.map((p) => ({
        id: p.id,
        employerId: p.employerId,
        employerCompany: p.employer?.companyName || '',
        amount: p.amount,
        status: p.status,
        razorpayOrderId: masked ? this.maskText(p.razorpayOrderId) : (p.razorpayOrderId || ''),
        razorpayPaymentId: masked ? this.maskText(p.razorpayPaymentId) : (p.razorpayPaymentId || ''),
        createdAt: p.createdAt.toISOString(),
      }))
    }
    if (entityType === 'reports') {
      const rows = await this.prisma.report.findMany({ take: 2000, orderBy: { createdAt: 'desc' } })
      return rows.map((r) => ({
        id: r.id,
        reportedType: r.reportedType,
        reason: r.reason,
        details: masked ? this.maskText(r.details) : (r.details || ''),
        severity: r.severity,
        status: r.status,
        assignedTo: r.assignedAdminUsername || '',
        escalated: r.escalated ? 'yes' : 'no',
        createdAt: r.createdAt.toISOString(),
      }))
    }
    if (entityType === 'employers') {
      const rows = await this.prisma.employerProfile.findMany({ take: 2000, orderBy: { createdAt: 'desc' }, include: { user: true } })
      return rows.map((e) => ({
        id: e.id,
        companyName: e.companyName,
        contactName: masked ? this.maskText(e.contactName) : e.contactName,
        contactEmail: masked ? this.maskEmail(e.contactEmail) : (e.contactEmail || ''),
        phone: masked ? this.maskPhone(e.user?.phone) : (e.user?.phone || ''),
        status: e.user?.status || '',
        createdAt: e.createdAt.toISOString(),
      }))
    }
    if (entityType === 'seekers' || entityType === 'kyc') {
      const rows = await this.prisma.seekerProfile.findMany({ take: 2000, orderBy: { createdAt: 'desc' }, include: { user: true } })
      return rows.map((s) => ({
        id: s.id,
        userId: s.userId,
        fullName: masked ? this.maskText(s.fullName) : s.fullName,
        phone: masked ? this.maskPhone(s.user?.phone) : (s.user?.phone || ''),
        areaName: s.areaName || '',
        kycVerified: s.kycVerified ? 'yes' : 'no',
        createdAt: s.createdAt.toISOString(),
      }))
    }
    if (entityType === 'jobs') {
      const rows = await this.prisma.job.findMany({ take: 2000, orderBy: { createdAt: 'desc' }, include: { employer: true, location: true } })
      return rows.map((j) => ({
        id: j.id,
        title: j.title,
        employerId: j.employerId,
        companyName: j.employer?.companyName || '',
        areaName: j.areaName || j.location?.areaName || '',
        status: j.status,
        salaryMin: j.salaryMin,
        salaryMax: j.salaryMax,
        createdAt: j.createdAt.toISOString(),
      }))
    }
    if (entityType === 'gst') {
      const rows = await this.prisma.employerGst.findMany({ take: 2000, orderBy: { createdAt: 'desc' }, include: { employer: true } })
      return rows.map((g) => ({
        id: g.id,
        employerId: g.employerId,
        companyName: g.employer?.companyName || '',
        gstNumber: masked ? this.maskText(g.gstNumber) : g.gstNumber,
        legalName: g.legalName,
        verified: g.verified ? 'yes' : 'no',
        createdAt: g.createdAt.toISOString(),
      }))
    }
    throw new BadRequestException('Unsupported export entity type')
  }

  private toCsv(rows: Record<string, unknown>[]) {
    if (rows.length === 0) return 'no_data\n'
    const headers = Object.keys(rows[0])
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const body = rows.map((row) => headers.map((h) => esc(row[h])).join(','))
    return `${headers.join(',')}\n${body.join('\n')}\n`
  }

  private maskPhone(phone?: string | null) {
    if (!phone) return ''
    if (phone.length <= 4) return '****'
    return `${'*'.repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}`
  }

  private maskEmail(email?: string | null) {
    if (!email) return ''
    const [name, domain] = email.split('@')
    if (!domain) return this.maskText(email)
    const safeName = name.length <= 2 ? `${name[0] || '*'}*` : `${name.slice(0, 2)}***`
    return `${safeName}@${domain}`
  }

  private maskText(value?: string | null) {
    if (!value) return ''
    const trimmed = value.trim()
    if (trimmed.length <= 2) return '*'.repeat(trimmed.length)
    return `${trimmed.slice(0, 1)}${'*'.repeat(Math.max(1, trimmed.length - 2))}${trimmed.slice(-1)}`
  }

  async createAdminNotification(input: {
    adminUserId?: string
    targetRole?: string
    type: string
    severity?: string
    title: string
    message: string
    entityType?: string
    entityId?: string
  }) {
    return this.prisma.adminNotification.create({
      data: {
        adminUserId: input.adminUserId,
        targetRole: input.targetRole,
        type: input.type,
        severity: input.severity || 'info',
        title: input.title,
        message: input.message,
        entityType: input.entityType,
        entityId: input.entityId,
      },
    })
  }

  private audit(
    admin: { id?: string; username: string; role: string },
    action: string,
    entityType: string,
    entityId?: string,
    reason?: string,
    oldValue?: Record<string, unknown> | null,
    newValue?: Record<string, unknown> | null,
    metadata?: Record<string, unknown>,
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    const entry: AdminAudit = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      at: new Date().toISOString(),
      adminUsername: admin.username,
      adminRole: admin.role,
      action,
      entityType,
      entityId,
      oldValue: oldValue ?? undefined,
      newValue: newValue ?? undefined,
      reason,
      metadata,
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    }
    AdminService.auditLogs.push(entry)
    void this.prisma.adminAuditLog.create({
      data: {
        adminUserId: admin.id,
        adminUsername: admin.username,
        adminRole: admin.role,
        action,
        entityType,
        entityId,
        oldValue: oldValue as any,
        newValue: newValue as any,
        reason,
        metadata: metadata as any,
        ipAddress: context?.ipAddress,
        userAgent: context?.userAgent,
      },
    }).catch(() => undefined)
  }

  auditAction(
    admin: { id?: string; username: string; role: string },
    action: string,
    entityType: string,
    entityId?: string,
    reason?: string,
    oldValue?: Record<string, unknown> | null,
    newValue?: Record<string, unknown> | null,
    metadata?: Record<string, unknown>,
    context?: { ipAddress?: string; userAgent?: string },
  ) {
    this.audit(admin, action, entityType, entityId, reason, oldValue, newValue, metadata, context)
  }
}

