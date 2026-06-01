import { Body, Controller, Get, Headers, Post, Req, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { IsIn, IsOptional, IsString } from 'class-validator'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { PaymentsService } from './payments.service'

class PurchaseCreditsDto {
  @IsIn([10, 25, 50, 100] as const)
  packCredits!: 10 | 25 | 50 | 100
}

class VerifyPurchaseDto {
  @IsString()
  paymentId!: string

  @IsString()
  razorpayPaymentId!: string

  @IsString()
  razorpayOrderId!: string

  @IsOptional()
  @IsString()
  razorpaySignature?: string

  @IsIn([10, 25, 50, 100] as const)
  packCredits!: 10 | 25 | 50 | 100
}

@ApiTags('payments')
@Controller()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('employer/credits/purchase')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create Razorpay order for credit pack purchase' })
  createPurchase(@Req() req, @Body() dto: PurchaseCreditsDto) {
    return this.paymentsService.createPurchaseOrder(req.user.userId, dto.packCredits)
  }

  @Post('employer/credits/purchase/verify')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify payment and credit employer pack' })
  verifyPurchase(@Req() req, @Body() dto: VerifyPurchaseDto) {
    return this.paymentsService.verifyPurchase(req.user.userId, dto)
  }

  @Get('employer/payments')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List employer payment history' })
  listEmployerPayments(@Req() req) {
    return this.paymentsService.listEmployerPayments(req.user.userId)
  }

  @Post('payments/razorpay/webhook')
  @ApiOperation({ summary: 'Razorpay webhook handler' })
  handleWebhook(
    @Headers('x-razorpay-signature') signature: string | undefined,
    @Req() req: any,
  ) {
    const raw = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body || {})
    return this.paymentsService.handleRazorpayWebhook(signature, raw, req.body)
  }
}

