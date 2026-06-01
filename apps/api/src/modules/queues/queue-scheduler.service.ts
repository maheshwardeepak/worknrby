import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Queue } from 'bullmq'
import Redis from 'ioredis'

type QueueMap = Record<string, Queue>

@Injectable()
export class QueueSchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QueueSchedulerService.name)
  private redis: Redis | null = null
  private queues: QueueMap = {}

  constructor(private readonly configService: ConfigService) {}

  private enabled() {
    return String(this.configService.get('ENABLE_BULLMQ_WORKERS') || 'false').toLowerCase() === 'true'
  }

  async onModuleInit() {
    if (!this.enabled()) return
    const redisUrl = this.configService.get<string>('REDIS_URL')
    if (!redisUrl) {
      this.logger.warn('BullMQ scheduler disabled: REDIS_URL is missing')
      return
    }
    this.redis = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1 })
    if (this.redis.status === 'wait') await this.redis.connect()

    const connection = this.redis
    const names = [
      'matching.queue',
      'notifications.queue',
      'job-lifecycle.queue',
      'credits.queue',
      'reports.queue',
      'skill-graph.queue',
    ]
    for (const name of names) {
      this.queues[name] = new Queue(name, { connection })
    }

    await this.registerRepeatables()
    this.logger.log('BullMQ repeatable schedules registered')
  }

  private async registerRepeatables() {
    await this.queues['job-lifecycle.queue'].upsertJobScheduler('hourly-lifecycle', { every: 60 * 60 * 1000 }, { name: 'run-lifecycle' })
    await this.queues['skill-graph.queue'].upsertJobScheduler('hourly-skill-graph', { every: 60 * 60 * 1000 }, { name: 'refresh-skill-graph' })
    await this.queues['credits.queue'].upsertJobScheduler('daily-credits', { pattern: '0 30 2 * * *' }, { name: 'run-credits-maintenance' })
    await this.queues['notifications.queue'].upsertJobScheduler('daily-digest', { pattern: '0 0 3 * * *' }, { name: 'run-digests' })
    await this.queues['reports.queue'].upsertJobScheduler('high-severity-reports', { every: 5 * 60 * 1000 }, { name: 'process-high-severity' })
  }

  async onModuleDestroy() {
    for (const q of Object.values(this.queues)) {
      await q.close().catch(() => undefined)
    }
    if (this.redis) await this.redis.quit().catch(() => undefined)
  }
}

