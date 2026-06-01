import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { PrismaModule } from '../../database/prisma.module'
import { JobsModule } from '../jobs/jobs.module'
import { MatchingModule } from '../matching/matching.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { QueueSchedulerService } from './queue-scheduler.service'
import { QueueWorkerService } from './queue-worker.service'

@Module({
  imports: [ConfigModule, PrismaModule, JobsModule, MatchingModule, NotificationsModule],
  providers: [QueueSchedulerService, QueueWorkerService],
})
export class QueuesModule {}

