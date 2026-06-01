import { Module } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { JwtModule } from '@nestjs/jwt'
import { PrismaModule } from '../../database/prisma.module'
import { GstModule } from '../gst/gst.module'
import { AdminAuthService } from './admin-auth.service'
import { AdminController } from './admin.controller'
import { AdminAuthGuard } from './guards/admin-auth.guard'
import { AdminRoleGuard } from './guards/admin-role.guard'
import { AdminService } from './admin.service'

@Module({
  imports: [PrismaModule, JwtModule, GstModule],
  controllers: [AdminController],
  providers: [AdminAuthService, AdminAuthGuard, AdminRoleGuard, AdminService, Reflector],
  exports: [AdminAuthService, AdminAuthGuard, AdminRoleGuard, AdminService],
})
export class AdminModule {}
