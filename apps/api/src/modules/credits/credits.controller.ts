import { Controller, Get, Req, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { CreditsService } from './credits.service'

@ApiTags('credits')
@Controller('employer/credits')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class CreditsController {
  constructor(private readonly creditsService: CreditsService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Get employer credit summary' })
  getSummary(@Req() req) {
    return this.creditsService.getEmployerCredits(req.user.userId)
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Get employer credit transaction history' })
  getTransactions(@Req() req) {
    return this.creditsService.getCreditTransactions(req.user.userId)
  }
}

