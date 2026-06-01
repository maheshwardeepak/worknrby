import { Controller, Post, Body, UseGuards } from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { GstService } from './gst.service'
import { IsString } from 'class-validator'

class VerifyGstDto {
  @IsString()
  gstin!: string
}

@ApiTags('gst')
@Controller('gst')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class GstController {
  constructor(private gstService: GstService) {}

  @Post('verify')
  @ApiOperation({ summary: 'Verify GSTIN using Tally Solutions API' })
  async verify(@Body() dto: VerifyGstDto) {
    return this.gstService.verifyGst(dto.gstin)
  }
}