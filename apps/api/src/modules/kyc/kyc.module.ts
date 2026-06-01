import { Module } from '@nestjs/common'
import { KycController } from './kyc.controller'
import { KycService } from './kyc.service'
import { PrismaModule } from '../../database/prisma.module'

@Module({
  imports: [PrismaModule],
  controllers: [KycController],
  providers: [KycService],
  exports: [KycService],
})
export class KycModule {}