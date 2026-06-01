import { badgeVerified } from './profileStyles'

type PhoneVerifiedCardProps = {
  phone: string
}

export function PhoneVerifiedCard({ phone }: PhoneVerifiedCardProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-2.5 border-b border-gray-100 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm text-gray-900">Phone</p>
        <p className="text-sm text-gray-500 tabular-nums mt-0.5">{phone}</p>
      </div>
      <span className={`${badgeVerified} shrink-0`}>Verified</span>
    </div>
  )
}
