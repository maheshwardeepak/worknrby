import { Module } from '@nestjs/common'
import { PrismaModule } from '../../database/prisma.module'
import { AdminModule } from '../admin/admin.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { ReportsController } from './reports.controller'
import { ReportsService } from './reports.service'

@Module({
  imports: [PrismaModule, NotificationsModule, AdminModule],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
