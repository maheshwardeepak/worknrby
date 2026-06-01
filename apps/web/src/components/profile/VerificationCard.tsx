import type { ReactNode } from 'react'
import { badgePending, badgeVerified } from './profileStyles'

type VerificationCardProps = {
  title: string
  subtitle: string
  verified: boolean
  verifiedLabel?: string
  unverifiedLabel?: string
  action?: ReactNode
}

export function VerificationCard({
  title,
  subtitle,
  verified,
  verifiedLabel = 'Verified',
  unverifiedLabel = 'Not verified',
  action,
}: VerificationCardProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-2.5 border-b border-gray-100 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm text-gray-900">{title}</p>
        <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className={verified ? badgeVerified : badgePending}>
          {verified ? verifiedLabel : unverifiedLabel}
        </span>
        {action}
      </div>
    </div>
  )
}
