import { ForbiddenException, Injectable } from '@nestjs/common'
import { PrismaService } from '../../database/prisma.service'

@Injectable()
export class CreditsService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertEmployer(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, accountType: true, status: true },
    })
    if (!user || user.accountType !== 'employer') {
      throw new ForbiddenException('Only employers can access credits')
    }
    if (user.status !== 'active') {
      throw new ForbiddenException('Employer account is not active')
    }
    const employer = await this.prisma.employerProfile.findUnique({
      where: { userId },
      select: { id: true, freeQuotaRemaining: true, freeQuotaResetDate: true },
    })
    if (!employer) throw new ForbiddenException('Employer profile not found')
    return employer
  }

  async getEmployerCredits(userId: string) {
    const employer = await this.assertEmployer(userId)
    const now = new Date()
    const packs = await this.prisma.creditPack.findMany({
      where: { employerId: employer.id, expiresAt: { gt: now }, creditsRemaining: { gt: 0 } },
      orderBy: { purchasedAt: 'asc' },
      select: { id: true, creditsRemaining: true, expiresAt: true, purchasedAt: true },
    })
    const paidCredits = packs.reduce((sum, p) => sum + p.creditsRemaining, 0)
    return {
      freeQuotaRemaining: employer.freeQuotaRemaining,
      freeQuotaResetDate: employer.freeQuotaResetDate,
      paidCredits,
      totalCredits: employer.freeQuotaRemaining + paidCredits,
      activePacks: packs,
    }
  }

  async getCreditTransactions(userId: string) {
    const employer = await this.assertEmployer(userId)
    return this.prisma.creditTransaction.findMany({
      where: { employerId: employer.id },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
  }
}

