import { BadRequestException, Injectable } from '@nestjs/common'
import { AccountType, ClosedReason, JobStatus, NotificationType, ReportSeverity, ReportStatus, ReporterType, UserStatus } from '@prisma/client'
import { PrismaService } from '../../database/prisma.service'
import { CreateReportDto } from './dto/create-report.dto'
import { NotificationsService } from '../notifications/notifications.service'
import { AdminService } from '../admin/admin.service'

@Injectable()
export class ReportsService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
    private adminService: AdminService,
  ) {}

  async create(userId: string, dto: CreateReportDto) {
    if (!dto.reportedJobId && !dto.reportedSeekerId && !dto.reportedEmployerId) {
      throw new BadRequestException('A report target is required')
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { accountType: true },
    })

    const reporterType =
      user?.accountType === AccountType.jobseeker ? ReporterType.seeker : ReporterType.employer

    if (dto.reason.trim().toLowerCase() === 'other' && !dto.details?.trim()) {
      throw new BadRequestException('Details are required when reason is Other')
    }

    const severity = this.classifySeverity(dto.reason, dto.details)

    return this.prisma.report.create({
      data: {
        reporterType,
        reporterUserId: userId,
        reportedType: dto.reportedType,
        reportedJobId: dto.reportedJobId,
        reportedSeekerId: dto.reportedSeekerId,
        reportedEmployerId: dto.reportedEmployerId,
        reason: dto.reason,
        details: dto.details,
        severity,
        status: severity === ReportSeverity.high ? ReportStatus.reviewing : ReportStatus.pending,
      },
    }).then(async (report) => {
      await this.applyModerationRules(report.id)
      return report
    })
  }

  private classifySeverity(reason: string, details?: string) {
    const text = `${reason} ${details ?? ''}`.toLowerCase()
    if (text.includes('asked for money') || text.includes('payment scam') || text.includes('fraud')) {
      return ReportSeverity.high
    }
    if (text.includes('abuse') || text.includes('harass') || text.includes('threat')) {
      return ReportSeverity.high
    }
    if (text.includes('fake') || text.includes('spam') || text.includes('misleading')) {
      return ReportSeverity.medium
    }
    return ReportSeverity.low
  }

  private async applyModerationRules(reportId: string) {
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: {
        reportedJob: true,
        reportedSeeker: { include: { user: true } },
        reportedEmployer: { include: { user: true, jobs: true } },
      },
    })
    if (!report) return

    const reportedUserId = report.reportedSeeker?.userId ?? report.reportedEmployer?.userId ?? null
    if (reportedUserId) {
      await this.updateHealthScore(reportedUserId, report.severity)
    }

    const reportText = `${report.reason} ${report.details ?? ''}`.toLowerCase()
    const asksForMoney = reportText.includes('asked for money')

    // High severity reports immediately hide the target job.
    if (report.severity === ReportSeverity.high && report.reportedJobId) {
      await this.prisma.job.update({
        where: { id: report.reportedJobId },
        data: {
          status: JobStatus.closed,
          closedReason: ClosedReason.admin,
          closedAt: new Date(),
        },
      })
    }

    // 3+ reports from different users auto-suspend the reported account.
    if (reportedUserId) {
      const distinctReporterRows = await this.prisma.report.findMany({
        where: {
          OR: [
            report.reportedSeekerId ? { reportedSeekerId: report.reportedSeekerId } : undefined,
            report.reportedEmployerId ? { reportedEmployerId: report.reportedEmployerId } : undefined,
          ].filter(Boolean) as any,
        },
        select: { reporterUserId: true },
      })
      const distinctReporters = new Set(distinctReporterRows.map((r) => r.reporterUserId))
      if (distinctReporters.size >= 3) {
        await this.prisma.user.update({
          where: { id: reportedUserId },
          data: { status: UserStatus.suspended },
        })
      }
    }

    // Asked-for-money flow: suspend employer + hide all active jobs + notify applicants.
    if (asksForMoney && report.reportedEmployerId) {
      await this.adminService.createAdminNotification({
        type: 'asked_for_money_report',
        severity: 'high',
        title: 'Asked-for-money safety incident',
        message: `Report ${report.id} triggered asked-for-money urgent workflow`,
        entityType: 'report',
        entityId: report.id,
      })
      await this.prisma.report.update({
        where: { id: report.id },
        data: {
          escalated: true,
          escalatedAt: new Date(),
          escalatedBy: 'system',
          escalationReason: 'Asked-for-money safety trigger',
          status: ReportStatus.reviewing,
        },
      })
      const employer = await this.prisma.employerProfile.findUnique({
        where: { id: report.reportedEmployerId },
        include: {
          user: true,
          jobs: { where: { status: { in: [JobStatus.active, JobStatus.paused] } } },
        },
      })
      if (employer) {
        await this.prisma.user.update({
          where: { id: employer.userId },
          data: { status: UserStatus.suspended },
        })
        const impactedJobIds = employer.jobs.map((job) => job.id)
        if (impactedJobIds.length > 0) {
          await this.prisma.job.updateMany({
            where: { id: { in: impactedJobIds } },
            data: {
              status: JobStatus.closed,
              closedReason: ClosedReason.admin,
              closedAt: new Date(),
            },
          })
          const impactedApplications = await this.prisma.application.findMany({
            where: { jobId: { in: impactedJobIds } },
            select: { seeker: { select: { userId: true } }, job: { select: { id: true, title: true } } },
          })
          const deduped = new Map<string, { userId: string; jobId: string; title: string }>()
          for (const app of impactedApplications) {
            const key = `${app.seeker.userId}:${app.job.id}`
            if (!deduped.has(key)) {
              deduped.set(key, { userId: app.seeker.userId, jobId: app.job.id, title: app.job.title })
            }
          }
          for (const app of deduped.values()) {
            await this.notificationsService.createNotification(
              app.userId,
              NotificationType.report_resolved,
              'Safety alert',
              `A job you applied to (${app.title}) has been paused due to a safety complaint. Avoid any payment requests and wait for official updates.`,
              'job',
              app.jobId,
            )
          }
        }
      }
    }
  }

  private async updateHealthScore(userId: string, severity: ReportSeverity) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { healthScore: true } })
    if (!user) return
    const penalty = severity === ReportSeverity.high ? 30 : severity === ReportSeverity.medium ? 15 : 5
    const next = Math.max(0, Math.min(100, user.healthScore - penalty))
    await this.prisma.user.update({
      where: { id: userId },
      data: { healthScore: next },
    })
  }
}
