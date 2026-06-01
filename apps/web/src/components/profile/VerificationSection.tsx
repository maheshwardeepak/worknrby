import { EmailOtpVerification } from './EmailOtpVerification'
import { PhoneVerifiedCard } from './PhoneVerifiedCard'
import { VerificationCard } from './VerificationCard'
import { btnPrimary } from './profileStyles'
import type { SeekerProfileData } from './profileTypes'

export type VerificationSectionProps = {
  profile: SeekerProfileData | null
  phoneDisplay: string
  onEmailVerified: (email: string) => void
  onKycStart: () => void
}

export function VerificationSection({
  profile,
  phoneDisplay,
  onEmailVerified,
  onKycStart,
}: VerificationSectionProps) {
  return (
    <div>
      {profile?.phone ? (
        <PhoneVerifiedCard phone={phoneDisplay} />
      ) : (
        <VerificationCard
          title="Phone"
          subtitle="Sign in with your mobile number"
          verified={false}
          unverifiedLabel="Not linked"
        />
      )}
      <EmailOtpVerification
        initialEmail={profile?.email}
        emailVerified={Boolean(profile?.emailVerified)}
        onVerified={onEmailVerified}
      />
      <VerificationCard
        title="Identity (KYC)"
        subtitle="Required for some applications"
        verified={Boolean(profile?.kycVerified)}
        action={
          !profile?.kycVerified ? (
            <button type="button" onClick={onKycStart} className={`${btnPrimary} text-xs px-2.5 py-1`}>
              Verify
            </button>
          ) : undefined
        }
      />
    </div>
  )
}
