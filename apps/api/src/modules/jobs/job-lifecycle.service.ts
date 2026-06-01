import { ConflictException, ForbiddenException, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { ClosedReason, JobStatus, PausedReason } from '@prisma/client'
import { v4 as uuidv4 } from 'uuid'
import { PrismaService } from '../../database/prisma.service'
import { NotificationsService } from '../notifications/notifications.service'
import { ConfigService } from '@nestjs/config'

const ACTIVE_DAYS = 15
const WARNING_DAYS = 13
const AUTO_CLOSE_DAYS = 30

@Injectable()
export class JobLifecycleService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobLifecycleService.name)
  private timer: NodeJS.Timeout | null = null

  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
    private configService: ConfigService,
  ) {}

  onModuleInit() {
    const useBullmq = String(this.configService.get('ENABLE_BULLMQ_WORKERS') || 'false').toLowerCase() === 'true'
    if (useBullmq) return
    this.timer = setInterval(() => {
      void this.runScheduledTasks()
    }, 60 * 60 * 1000)
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer)
  }

  async initializePublishedLifecycle(jobId: string, now = new Date()) {
    return this.prisma.job.update({
      where: { id: jobId },
      data: this.buildActiveCycleUpdate(now),
    })
  }

  buildActiveCycleUpdate(now = new Date()) {
    return {
      status: JobStatus.active,
      pausedReason: null,
      publishedAt: now,
      lastActivatedAt: now,
      autoPauseAt: new Date(now.getTime() + ACTIVE_DAYS * 24 * 60 * 60 * 1000),
      autoCloseAt: null,
      day13WarningSentAt: null,
      activeCycleId: uuidv4(),
      isManuallyPaused: false,
    }
  }

  async keepActive(jobId: string, employerId: string, now = new Date()) {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } })
    if (!job || job.employerId !== employerId) throw new ForbiddenException('You can only keep your own active jobs active')
    if (job.status !== JobStatus.active) throw new ForbiddenException('Only active jobs can reset the active timer')
    return this.prisma.job.update({
      where: { id: jobId },
      data: this.buildActiveCycleUpdate(now),
    })
  }

  async runScheduledTasks(now = new Date()) {
    await this.sendDay13Warnings(now)
    await this.autoPauseDueJobs(now)
    await this.autoCloseDueJobs(now)
  }

  async sendDay13Warnings(now = new Date()) {
    const warningThreshold = new Date(now.getTime() + (ACTIVE_DAYS - WARNING_DAYS) * 24 * 60 * 60 * 1000)
    const jobs = await this.prisma.job.findMany({
      where: {
        status: JobStatus.active,
        isManuallyPaused: false,
        autoPauseAt: { lte: warningThreshold, gt: now },
        day13WarningSentAt: null,
      },
      include: { employer: true },
    })

    for (const job of jobs) {
      await this.notificationsService.notifyJobExpiring(job.employer.userId, job.title, 2)
      await this.prisma.job.update({
        where: { id: job.id },
        data: { day13WarningSentAt: now },
      })
    }

    return jobs.length
  }

  async autoPauseDueJobs(now = new Date()) {
    const jobs = await this.prisma.job.findMany({
      where: {
        status: JobStatus.active,
        isManuallyPaused: false,
        autoPauseAt: { lte: now },
      },
      include: { employer: true },
    })

    for (const job of jobs) {
      await this.prisma.job.update({
        where: { id: job.id },
        data: {
          status: JobStatus.paused,
          pausedReason: PausedReason.auto_expire,
          autoCloseAt: new Date(now.getTime() + ACTIVE_DAYS * 24 * 60 * 60 * 1000),
        },
      })
      await this.notificationsService.notifyJobPaused(job.employer.userId, job.title, 'Auto-paused after 15 days')
    }

    return jobs.length
  }

  async autoCloseDueJobs(now = new Date()) {
    const jobs = await this.prisma.job.findMany({
      where: {
        status: JobStatus.paused,
        isManuallyPaused: false,
        pausedReason: PausedReason.auto_expire,
        autoCloseAt: { lte: now },
      },
      include: { employer: true },
    })

    for (const job of jobs) {
      await this.prisma.job.update({
        where: { id: job.id },
        data: {
          status: JobStatus.closed,
          closedReason: ClosedReason.auto,
          closedAt: now,
        },
      })
    }

    return jobs.length
  }

  getTitleSimilarity(a: string, b: string) {
    const na = this.normalizeTitle(a)
    const nb = this.normalizeTitle(b)
    if (!na || !nb) return 0
    if (na === nb) return 100
    const distance = this.levenshtein(na, nb)
    const maxLen = Math.max(na.length, nb.length)
    const levScore = maxLen === 0 ? 100 : ((maxLen - distance) / maxLen) * 100
    const setA = new Set(na.split(' '))
    const setB = new Set(nb.split(' '))
    const intersection = [...setA].filter((token) => setB.has(token)).length
    const union = new Set([...setA, ...setB]).size
    const tokenScore = union === 0 ? 100 : (intersection / union) * 100
    return Math.round(Math.max(levScore, tokenScore))
  }

  normalizeTitle(input: string) {
    const substitutions: Record<string, string> = {
      '0': 'o',
      '1': 'i',
      '3': 'e',
      '5': 's',
      '@': 'a',
      '$': 's',
      '+': 'plus',
      '&': 'and',
    }
    const stopWords = new Set(['the', 'a', 'an', 'for', 'of', 'job', 'required', 'needed'])
    const normalized = input
      .toLowerCase()
      .replace(/[0135@$+&]/g, (c) => substitutions[c] || c)
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .filter((token) => token && !stopWords.has(token))
      .sort()
      .join(' ')
    return normalized
  }

  async findDuplicateJob(params: { employerId: string; categoryId: string; title: string; latitude: number; longitude: number }) {
    const jobs = await this.prisma.job.findMany({
      where: {
        employerId: params.employerId,
        categoryId: params.categoryId,
        status: { in: [JobStatus.active, JobStatus.paused] },
      },
    })

    for (const job of jobs) {
      const distance = this.calculateDistance(params.latitude, params.longitude, job.latitude, job.longitude)
      if (distance > 500) continue
      const similarity = this.getTitleSimilarity(params.title, job.title)
      if (similarity >= 80) {
        return { job, distanceMeters: Math.round(distance), similarity }
      }
    }
    return null
  }

  async enforceRepostCooldown(job: any, now = new Date()) {
    const windowStart = job.repostWindowStart && new Date(job.repostWindowStart).getTime() > now.getTime() - 30 * 24 * 60 * 60 * 1000
      ? new Date(job.repostWindowStart)
      : now
    const repostCount = windowStart.getTime() === now.getTime() ? 0 : job.repostCount
    if (job.repostBlocked && job.repostCooldownUntil && new Date(job.repostCooldownUntil) > now) {
      throw new ConflictException({
        message: 'Repost blocked and sent to admin review',
        code: 'REPOST_BLOCKED',
        repostCooldownUntil: job.repostCooldownUntil,
      })
    }

    if (repostCount === 0) {
      const allowedAt = new Date((job.lastRepostAt || job.closedAt || job.updatedAt || now).getTime() + 72 * 60 * 60 * 1000)
      if (allowedAt > now) {
        throw new ConflictException({ message: 'First repost is available after 72 hours', code: 'REPOST_COOLDOWN', repostCooldownUntil: allowedAt.toISOString() })
      }
    } else if (repostCount === 1) {
      const allowedAt = new Date((job.lastRepostAt || job.closedAt || job.updatedAt || now).getTime() + 7 * 24 * 60 * 60 * 1000)
      if (allowedAt > now) {
        throw new ConflictException({ message: 'Second repost within 30 days is available after 7 days', code: 'REPOST_COOLDOWN', repostCooldownUntil: allowedAt.toISOString() })
      }
    } else if (repostCount >= 2) {
      const until = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
      await this.prisma.job.update({
        where: { id: job.id },
        data: { repostBlocked: true, repostBlockReason: 'admin_review', repostCooldownUntil: until },
      })
      throw new ConflictException({ message: 'Repost blocked and sent to admin review', code: 'REPOST_BLOCKED', repostCooldownUntil: until.toISOString() })
    }

    return { windowStart, repostCount }
  }

  private levenshtein(a: string, b: string) {
    const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0))
    for (let i = 0; i <= a.length; i++) dp[i][0] = i
    for (let j = 0; j <= b.length; j++) dp[0][j] = j
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
      }
    }
    return dp[a.length][b.length]
  }

  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
    const R = 6371e3
    const φ1 = (lat1 * Math.PI) / 180
    const φ2 = (lat2 * Math.PI) / 180
    const Δφ = ((lat2 - lat1) * Math.PI) / 180
    const Δλ = ((lon2 - lon1) * Math.PI) / 180
    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return R * c
  }
}
