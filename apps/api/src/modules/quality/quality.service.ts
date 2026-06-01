import { Injectable } from '@nestjs/common'

export type JobQualityScreeningResult = {
  hardBlockReasons: string[]
  softFlagReasons: string[]
}

type JobScreeningInput = {
  salaryMin: number
  salaryMax: number
  notes?: string | null
}

@Injectable()
export class QualityService {
  private readonly scamKeywords = ['earn money', 'easy money', 'guaranteed income', 'join now', 'limited slots']
  private readonly mlmKeywords = ['mlm', 'network marketing', 'downline', 'upline', 'referral bonus']
  private readonly discriminatoryKeywords = ['only males', 'only females', 'no muslims', 'no christians', 'upper caste']

  screenJobPosting(input: JobScreeningInput): JobQualityScreeningResult {
    const hardBlockReasons: string[] = []
    const softFlagReasons: string[] = []

    if (input.salaryMin < 10000) {
      hardBlockReasons.push('Salary appears below minimum wage threshold')
    }
    if (input.salaryMax > 90000) {
      softFlagReasons.push('Salary appears significantly above market benchmark')
    }

    const notes = (input.notes || '').toLowerCase()
    if (notes) {
      const hasPhone = /\b[6-9]\d{9}\b/.test(notes)
      const hasEmail = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.test(notes)
      const hasUrl = /\bhttps?:\/\/[^\s]+/.test(notes)
      if (hasPhone) hardBlockReasons.push('Notes include phone number')
      if (hasEmail) hardBlockReasons.push('Notes include email address')
      if (hasUrl) hardBlockReasons.push('Notes include URL')

      if (this.scamKeywords.some((kw) => notes.includes(kw))) hardBlockReasons.push('Scam-like language detected')
      if (this.mlmKeywords.some((kw) => notes.includes(kw))) hardBlockReasons.push('MLM-like language detected')
      if (this.discriminatoryKeywords.some((kw) => notes.includes(kw))) hardBlockReasons.push('Discriminatory language detected')
    }

    return { hardBlockReasons, softFlagReasons }
  }
}

