import { Module } from '@nestjs/common'
import { JobsService } from './jobs.service'
import { JobsController } from './jobs.controller'
import { CategoriesController } from './categories.controller'
import { PrismaModule } from '../../database/prisma.module'
import { AuthModule } from '../auth/auth.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { MatchingModule } from '../matching/matching.module'
import { JobLifecycleService } from './job-lifecycle.service'
import { QualityModule } from '../quality/quality.module'

@Module({
  imports: [PrismaModule, AuthModule, NotificationsModule, MatchingModule, QualityModule],
  controllers: [JobsController, CategoriesController],
  providers: [JobsService, JobLifecycleService],
  exports: [JobsService, JobLifecycleService],
})
export class JobsModule {}
