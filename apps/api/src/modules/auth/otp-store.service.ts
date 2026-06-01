import { Injectable, OnModuleDestroy } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import Redis from 'ioredis'

export type OtpEntryRecord = {
  otp: string
  expiresAt: string
  attempts: number
  lockedUntil?: string
}

@Injectable()
export class OtpStoreService implements OnModuleDestroy {
  private redis: Redis | null = null

  constructor(private readonly configService: ConfigService) {
    const redisUrl = this.configService.get<string>('REDIS_URL')
    if (redisUrl) {
      this.redis = new Redis(redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
      })
    }
  }

  async onModuleDestroy() {
    if (this.redis) {
      await this.redis.quit().catch(() => undefined)
    }
  }

  private key(phone: string) {
    return `otp:${phone}`
  }

  private async ensureConnected() {
    if (!this.redis) return
    if (this.redis.status === 'wait') {
      await this.redis.connect()
    }
  }

  async get(phone: string): Promise<OtpEntryRecord | null> {
    if (!this.redis) return null
    await this.ensureConnected()
    const raw = await this.redis.get(this.key(phone))
    if (!raw) return null
    try {
      return JSON.parse(raw) as OtpEntryRecord
    } catch {
      return null
    }
  }

  async set(phone: string, entry: OtpEntryRecord, ttlSeconds = 3600) {
    if (!this.redis) return
    await this.ensureConnected()
    await this.redis.set(this.key(phone), JSON.stringify(entry), 'EX', ttlSeconds)
  }

  async del(phone: string) {
    if (!this.redis) return
    await this.ensureConnected()
    await this.redis.del(this.key(phone))
  }
}

