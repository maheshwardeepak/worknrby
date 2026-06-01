import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { createHmac, timingSafeEqual } from 'crypto'
import { ConfigService } from '@nestjs/config'
import { PrismaService } from '../../database/prisma.service'

type PurchasePack = 10 | 25 | 50 | 100

const PACK_PRICE_PAISE: Record<PurchasePack, number> = {
  10: 50_000,
  25: 100_000,
  50: 175_000,
  100: 300_000,
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  private async assertEmployer(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, accountType: true, status: true },
    })
    if (!user || user.accountType !== 'employer') {
      throw new ForbiddenException('Only employers can access this endpoint')
    }
    if (user.status !== 'active') {
      throw new ForbiddenException('Employer account is not active')
    }
    const employer = await this.prisma.employerProfile.findUnique({
      where: { userId },
      select: { id: true },
    })
    if (!employer) throw new NotFoundException('Employer profile not found')
    return employer
  }

  private getWebhookSecret() {
    const secret = this.configService.get<string>('RAZORPAY_WEBHOOK_SECRET')
    if (!secret) {
      throw new ForbiddenException('Razorpay webhook secret is not configured')
    }
    return secret
  }

  async createPurchaseOrder(userId: string, pack: PurchasePack) {
    if (!(pack in PACK_PRICE_PAISE)) {
      throw new BadRequestException('Invalid credit pack')
    }
    const employer = await this.assertEmployer(userId)
    const amount = PACK_PRICE_PAISE[pack]
    const razorpayOrderId = `order_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    const payment = await this.prisma.payment.create({
      data: {
        employerId: employer.id,
        creditPackId: `pending_pack_${pack}_${Date.now()}`,
        amount,
        currency: 'INR',
        razorpayOrderId,
        status: 'created' as any,
      },
      select: {
        id: true,
        amount: true,
        currency: true,
        razorpayOrderId: true,
        status: true,
        createdAt: true,
      },
    })
    return {
      paymentId: payment.id,
      razorpayOrderId: payment.razorpayOrderId,
      amount: payment.amount,
      currency: payment.currency,
      keyId: this.configService.get<string>('RAZORPAY_KEY_ID') || null,
      packCredits: pack,
    }
  }

  async verifyPurchase(userId: string, input: { paymentId: string; razorpayPaymentId: string; razorpayOrderId: string; razorpaySignature?: string; packCredits: PurchasePack }) {
    const employer = await this.assertEmployer(userId)
    const payment = await this.prisma.payment.findUnique({ where: { id: input.paymentId } })
    if (!payment || payment.employerId !== employer.id) throw new NotFoundException('Payment not found')

    if (payment.status === ('captured' as any) && payment.creditPackId && !payment.creditPackId.startsWith('pending_pack_')) {
      return { success: true, paymentId: payment.id, alreadyProcessed: true }
    }

    if (payment.razorpayOrderId !== input.razorpayOrderId) {
      throw new BadRequestException('Razorpay order mismatch')
    }

    const enableSignatureVerification =
      String(this.configService.get<string>('ENABLE_RAZORPAY_SIGNATURE_VERIFY') || 'true').toLowerCase() === 'true'

    if (enableSignatureVerification) {
      const keySecret = this.configService.get<string>('RAZORPAY_KEY_SECRET')
      if (!keySecret) throw new ForbiddenException('RAZORPAY_KEY_SECRET is required to verify payment signatures')
      if (!input.razorpaySignature) throw new BadRequestException('Missing payment signature')

      const payload = `${input.razorpayOrderId}|${input.razorpayPaymentId}`
      const expected = createHmac('sha256', keySecret).update(payload).digest('hex')
      const left = Buffer.from(input.razorpaySignature, 'hex')
      const right = Buffer.from(expected, 'hex')
      if (left.length !== right.length || !timingSafeEqual(left, right)) {
        throw new BadRequestException('Invalid payment signature')
      }
    }

    const packPrice = PACK_PRICE_PAISE[input.packCredits]
    if (payment.amount !== packPrice) throw new BadRequestException('Payment amount mismatch for selected pack')

    const now = new Date()
    const expiresAt = new Date(now.getTime())
    expiresAt.setFullYear(expiresAt.getFullYear() + 1)

    const result = await this.prisma.$transaction(async (tx) => {
      const createdPack = await tx.creditPack.create({
        data: {
          employerId: employer.id,
          creditsPurchased: input.packCredits,
          creditsRemaining: input.packCredits,
          amountPaid: payment.amount,
          purchasedAt: now,
          expiresAt,
        },
      })
      await tx.creditTransaction.create({
        data: {
          employerId: employer.id,
          packId: createdPack.id,
          type: 'free_quota',
          credits: input.packCredits,
          reason: 'credit_pack_purchase',
        },
      })
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          creditPackId: createdPack.id,
          razorpayPaymentId: input.razorpayPaymentId,
          razorpaySignature: input.razorpaySignature || null,
          status: 'captured' as any,
          capturedAt: now,
          webhookStatus: 'verified',
          webhookLastError: null,
        },
      })
      return createdPack
    })

    return { success: true, paymentId: payment.id, creditPackId: result.id }
  }

  async listEmployerPayments(userId: string) {
    const employer = await this.assertEmployer(userId)
    return this.prisma.payment.findMany({
      where: { employerId: employer.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  }

  async handleRazorpayWebhook(signature: string | undefined, rawBody: string, event: any) {
    const secret = this.getWebhookSecret()
    if (!signature) throw new BadRequestException('Missing Razorpay signature header')
    const expected = createHmac('sha256', secret).update(rawBody).digest('hex')
    const left = Buffer.from(signature, 'hex')
    const right = Buffer.from(expected, 'hex')
    if (left.length !== right.length || !timingSafeEqual(left, right)) {
      throw new BadRequestException('Invalid webhook signature')
    }

    const payload = event?.payload?.payment?.entity || event?.payload?.order?.entity
    const eventType = String(event?.event || '')
    const orderId = String(payload?.order_id || payload?.id || '')
    const paymentId = String(payload?.id || '')
    if (!orderId) throw new BadRequestException('Webhook payload missing order id')

    const payment = await this.prisma.payment.findFirst({ where: { razorpayOrderId: orderId } })
    if (!payment) return { ok: true, ignored: true, reason: 'payment_not_found' }

    const isCaptured = eventType === 'payment.captured' || payload?.status === 'captured'
    const isFailed = eventType === 'payment.failed' || payload?.status === 'failed'

    if (isCaptured && payment.status !== ('captured' as any)) {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: 'captured' as any,
          capturedAt: new Date(),
          razorpayPaymentId: paymentId || payment.razorpayPaymentId,
          webhookStatus: 'success',
          webhookLastError: null,
        },
      })
    } else if (isFailed) {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: 'failed' as any,
          webhookStatus: 'failed',
          webhookLastError: 'payment_failed',
        },
      })
    } else {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          webhookStatus: 'received',
          webhookLastError: null,
        },
      })
    }

    return { ok: true }
  }
}

