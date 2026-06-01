import { Injectable, BadRequestException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import axios from 'axios'

export interface GstVerificationResult {
  valid: boolean
  gstin: string
  legalName: string
  tradeName: string
  status: string
  companyType: string
  registrationDate: string
  error?: string
}

@Injectable()
export class GstService {
  private readonly apiUrl: string

  constructor(private configService: ConfigService) {
    this.apiUrl = this.configService.get('GST_VERIFICATION_URL') || 
      'https://tallysolutions.com/wp-content/themes/tally/api/gstin-serach-api.php'
  }

  /**
   * Validate GSTIN format (15 characters: 2 state code + 10 PAN + 1 entity + 1 Z + 1 checksum)
   */
  validateGstFormat(gstin: string): boolean {
    const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/
    return gstRegex.test(gstin.toUpperCase())
  }

  /**
   * Verify GSTIN using Tally Solutions API
   */
  async verifyGst(gstin: string): Promise<GstVerificationResult> {
    const normalizedGstin = gstin.toUpperCase().trim()

    // Validate format first
    if (!this.validateGstFormat(normalizedGstin)) {
      throw new BadRequestException('Invalid GSTIN format. Must be 15 characters: 2 digits + 5 letters + 4 digits + 1 letter + 1 digit/letter + Z + 1 digit/letter')
    }

    try {
      // Tally endpoint expects x-www-form-urlencoded POST body (not query params)
      const payload = new URLSearchParams({ gstin: normalizedGstin })
      const response = await axios.post(this.apiUrl, payload.toString(), {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        },
        timeout: 10000,
      })

      const data = response.data
      const parsedStatus = (data?.gstin_status || data?.status || data?.sts || '')
        .toString()
        .trim()
        .toLowerCase()
      const isValid = data?.validation_status === 'VALID' || parsedStatus === 'active'

      // Parse response and support common key variants (status/sts)
      if (data && isValid) {
        return {
          valid: true,
          gstin: normalizedGstin,
          legalName: data.legal_name || data.lgnm || data.legalName || '',
          tradeName: data.trade_name || data.trdnam || data.tradeName || '',
          status: data.gstin_status || data.sts || data.status || 'Active',
          companyType: data.business_constitution || data.ctb || data.companyType || 'Proprietorship',
          registrationDate: data.registration_date || data.rgdt || data.registrationDate || '',
        }
      } else if (data && (parsedStatus === 'cancelled' || parsedStatus === 'suspended')) {
        throw new BadRequestException(`GSTIN is ${data.sts || data.status}. Only active GST registrations are accepted.`)
      } else {
        throw new BadRequestException('Invalid GSTIN or unable to verify. Please check the number and try again.')
      }
    } catch (error: any) {
      if (error.response?.status === 404 || error.response?.status === 400) {
        throw new BadRequestException('Invalid GSTIN. Please check the number and try again.')
      }
      
      // If API fails, provide a fallback for development
      console.error('GST verification API error:', error.message)
      
      // For development/testing: allow specific test GSTINs
      if (process.env.NODE_ENV === 'development') {
        // Allow test GSTINs in development
        if (normalizedGstin.startsWith('27AAAAA')) {
          return {
            valid: true,
            gstin: normalizedGstin,
            legalName: 'Test Company Private Limited',
            tradeName: 'Test Company',
            status: 'Active',
            companyType: 'Private Limited Company',
            registrationDate: '2020-01-01',
          }
        }
      }
      
      throw new BadRequestException('Unable to verify GSTIN. Please try again later.')
    }
  }
}