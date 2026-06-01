import { Module } from '@nestjs/common'
import { SeekerController } from './seeker.controller'
import { SeekerAddressController } from './seeker-address.controller'
import { SeekerAddressService } from './seeker-address.service'
import { PrismaModule } from '../../database/prisma.module'
import { MatchingModule } from '../matching/matching.module'

@Module({
  imports: [PrismaModule, MatchingModule],
  controllers: [SeekerController, SeekerAddressController],
  providers: [SeekerAddressService],
  exports: [SeekerAddressService],
})
export class SeekerModule {}
