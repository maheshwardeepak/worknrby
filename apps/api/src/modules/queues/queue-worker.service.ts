import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Worker } from 'bullmq'
import Redis from 'ioredis'
import { PrismaService } from '../../database/prisma.service'
import { JobLifecycleService } from '../jobs/job-lifecycle.service'
import { MatchingService } from '../matching/matching.service'
import { NotificationsService } from '../notifications/notifications.service'

@Injectable()
export class QueueWorkerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QueueWorkerService.name)
  private redis: Redis | null = null
  private workers: Worker[] = []

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly jobLifecycleService: JobLifecycleService,
    private readonly matchingService: MatchingService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private enabled() {
    return String(this.configService.get('ENABLE_BULLMQ_WORKERS') || 'false').toLowerCase() === 'true'
  }

  async onModuleInit() {
    if (!this.enabled()) return
    const redisUrl = this.configService.get<string>('REDIS_URL')
    if (!redisUrl) {
      this.logger.warn('BullMQ workers disabled: REDIS_URL is missing')
      return
    }
    this.redis = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1 })
    if (this.redis.status === 'wait') await this.redis.connect()
    const connection = this.redis

    this.workers.push(
      new Worker('job-lifecycle.queue', async (job) => {
        if (job.name === 'run-lifecycle') {
          await this.jobLifecycleService.runScheduledTasks()
          return { ok: true }
        }
        return { ignored: true }
      }, { connection }),
      new Worker('skill-graph.queue', async (job) => {
        if (job.name === 'refresh-skill-graph') {
          await this.matchingService.refreshSkillGraph()
          return { ok: true }
        }
        return { ignored: true }
      }, { connection }),
      new Worker('reports.queue', async (job) => {
        if (job.name === 'process-high-severity') {
          const count = await this.prisma.report.count({
            where: { severity: 'high', status: { in: ['pending', 'reviewing'] } },
          })
          return { highSeverityOpenReports: count }
        }
        return { ignored: true }
      }, { connection }),
      new Worker('notifications.queue', async (job) => {
        if (job.name === 'run-digests') {
          // Placeholder digest worker for v1 queue foundation.
          return { ok: true }
        }
        return { ignored: true }
      }, { connection }),
      new Worker('credits.queue', async (job) => {
        if (job.name === 'run-credits-maintenance') {
          const now = new Date()
          const expired = await this.prisma.creditPack.findMany({
            where: { expiresAt: { lte: now }, creditsRemaining: { gt: 0 } },
            select: { id: true, employerId: true, creditsRemaining: true, expiresAt: true },
          })
          for (const pack of expired) {
            await this.prisma.$transaction(async (tx) => {
              await tx.creditTransaction.create({
                data: {
                  employerId: pack.employerId,
                  packId: pack.id,
                  type: 'expired',
                  credits: -pack.creditsRemaining,
                  reason: 'auto_expired_pack_credits',
                },
              })
              await tx.creditPack.update({
                where: { id: pack.id },
                data: { creditsRemaining: 0 },
              })
            })
          }

          const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
          const expiringSoon = await this.prisma.creditPack.findMany({
            where: {
              expiresAt: { gt: now, lte: in30Days },
              creditsRemaining: { gt: 0 },
            },
            select: { employerId: true, creditsRemaining: true, expiresAt: true },
          })
          for (const pack of expiringSoon) {
            await this.notificationsService.notifyCreditExpiring(pack.employerId, pack.creditsRemaining, pack.expiresAt)
          }

          const resetDateStart = new Date(now.getFullYear(), now.getMonth(), 1)
          const employersToReset = await this.prisma.employerProfile.findMany({
            where: { freeQuotaResetDate: { lte: now } },
            select: { id: true, userId: true },
          })
          for (const employer of employersToReset) {
            const nextReset = new Date(resetDateStart.getFullYear(), resetDateStart.getMonth() + 1, 1)
            await this.prisma.employerProfile.update({
              where: { id: employer.id },
              data: {
                freeQuotaRemaining: 10,
                freeQuotaResetDate: nextReset,
              },
            })
            await this.notificationsService.notifyFreeQuotaReset(employer.userId)
          }

          return {
            expiredPacks: expired.length,
            expiringSoonNotified: expiringSoon.length,
            quotasReset: employersToReset.length,
          }
        }
        return { ignored: true }
      }, { connection }),
    )
    this.logger.log('BullMQ workers started')
  }

  async onModuleDestroy() {
    for (const worker of this.workers) {
      await worker.close().catch(() => undefined)
    }
    if (this.redis) await this.redis.quit().catch(() => undefined)
  }
}

