import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../database/prisma.service'
import { createHash } from 'crypto'

@Injectable()
export class KycService {
  constructor(private prisma: PrismaService) {}

  /**
   * Initiate KYC verification (mock implementation)
   * In production, this would redirect to DigiLocker or IDfy SDK
   */
  async initiateKyc(userId: string, method: 'digilocker' | 'photo-id') {
    // Check if already verified
    const profile = await this.prisma.seekerProfile.findUnique({
      where: { userId },
      select: { kycVerified: true },
    })

    if (profile?.kycVerified) {
      return { alreadyVerified: true, message: 'KYC already completed' }
    }

    // Generate a mock reference hash
    const refHash = createHash('sha256')
      .update(`${userId}-${Date.now()}-${Math.random()}`)
      .digest('hex')

    // In production:
    // - For DigiLocker: Return auth URL for OAuth flow
    // - For Photo ID: Return upload presigned URLs
    
    return {
      method,
      refHash,
      // Mock: simulate provider redirect URL
      redirectUrl: method === 'digilocker' 
        ? `https://mock-digilocker.gov.in/auth?ref=${refHash}`
        : null,
      message: 'KYC initiated. Complete verification to proceed.',
    }
  }

  /**
   * Complete KYC verification (mock implementation)
   * In production, this would be called by the KYC provider webhook
   */
  async completeKyc(userId: string, status: 'success' | 'failed', refHash?: string) {
    if (status === 'success') {
      // Generate a deterministic hash for duplicate detection
      const kycRefHash = refHash || createHash('sha256')
        .update(`${userId}-kyc-${Date.now()}`)
        .digest('hex')

      // Check for duplicate KYC
      const existing = await this.prisma.seekerProfile.findUnique({
        where: { kycRefHash },
      })

      if (existing) {
        return { error: 'Duplicate KYC detected', code: 'DUPLICATE_KYC' }
      }

      // Update profile with KYC verification
      await this.prisma.seekerProfile.update({
        where: { userId },
        data: {
          kycVerified: true,
          kycRefHash,
          kycProvider: 'hyperverge', // Mock provider
          kycVerifiedAt: new Date(),
        },
      })

      return { verified: true, message: 'KYC verification successful' }
    } else {
      return { verified: false, message: 'KYC verification failed' }
    }
  }

  /**
   * Get current KYC status for a user
   */
  async getKycStatus(userId: string) {
    const profile = await this.prisma.seekerProfile.findUnique({
      where: { userId },
      select: {
        kycVerified: true,
        kycProvider: true,
        kycVerifiedAt: true,
      },
    })

    return {
      kycVerified: profile?.kycVerified || false,
      kycProvider: profile?.kycProvider,
      kycVerifiedAt: profile?.kycVerifiedAt,
    }
  }
}