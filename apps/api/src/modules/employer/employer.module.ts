import { Module } from '@nestjs/common'
import { EmployerController } from './employer.controller'
import { PrismaModule } from '../../database/prisma.module'

@Module({
  imports: [PrismaModule],
  controllers: [EmployerController],
})
export class EmployerModule {}