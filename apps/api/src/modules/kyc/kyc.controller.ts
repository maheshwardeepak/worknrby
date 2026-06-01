import { Controller, Post, Get, Body, UseGuards, Request, HttpCode } from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger'
import { KycService } from './kyc.service'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'

@ApiTags('kyc')
@Controller('seeker/kyc')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class KycController {
  constructor(private readonly kycService: KycService) {}

  @Post('initiate')
  @ApiOperation({ summary: 'Initiate KYC verification (mock)' })
  async initiateKyc(@Request() req, @Body() body: { provider?: string; method: 'digilocker' | 'photo-id' }) {
    return this.kycService.initiateKyc(req.user.userId, body.method)
  }

  @Post('callback')
  @HttpCode(200)
  @ApiOperation({ summary: 'Handle KYC provider callback (mock)' })
  async handleKycCallback(@Request() req, @Body() body: { status: 'success' | 'failed'; refHash?: string }) {
    return this.kycService.completeKyc(req.user.userId, body.status, body.refHash)
  }

  @Get('status')
  @ApiOperation({ summary: 'Get current KYC status' })
  async getKycStatus(@Request() req) {
    return this.kycService.getKycStatus(req.user.userId)
  }
}