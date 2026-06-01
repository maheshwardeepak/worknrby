import { useEffect, useState } from 'react'
import { parseApiMessage, toast } from '../../lib/toast'
import { apiPost, ApiError } from '../../lib/apiClient'
import { MotionModal } from '../animations/MotionModal'
import { NotionButton } from '../ui/NotionButton'
import { isValidEmail } from './profileUtils'
import { badgeVerified, inputClass, labelClass } from './profileStyles'

type EmailOtpVerificationProps = {
  initialEmail?: string | null
  emailVerified: boolean
  onVerified: (email: string) => void
}

export function EmailOtpVerification({ initialEmail, emailVerified, onVerified }: EmailOtpVerificationProps) {
  const [email, setEmail] = useState(initialEmail || '')
  const [modalOpen, setModalOpen] = useState(false)
  const [otp, setOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [sending, setSending] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null)

  useEffect(() => {
    setEmail(initialEmail || '')
  }, [initialEmail])

  const closeModal = () => {
    setModalOpen(false)
    setOtp('')
    setOtpSent(false)
    setDevOtpHint(null)
  }

  const sendOtp = async (emailToUse: string) => {
    setSending(true)
    try {
      const data = await apiPost<{ otp?: string; message?: string }>('/api/v1/auth/send-email-otp', {
        email: emailToUse.trim(),
      })
      setOtpSent(true)
      setDevOtpHint(data.otp ? String(data.otp) : null)
      toast.success(parseApiMessage(data, 'Verification code sent to your email.'))
    } catch (e) {
      setDevOtpHint(null)
      if (e instanceof ApiError) {
        toast.error(parseApiMessage(e.body as object, e.message))
      } else {
        toast.error('Network error. Please try again.')
      }
    }
    setSending(false)
  }

  const openVerifyModal = async () => {
    if (!isValidEmail(email)) {
      toast.error('Enter a valid email address.')
      return
    }
    setOtp('')
    setOtpSent(false)
    setDevOtpHint(null)
    setModalOpen(true)
    await sendOtp(email)
  }

  const handleVerify = async () => {
    if (!isValidEmail(email)) {
      toast.error('Enter a valid email address.')
      return
    }
    if (otp.length !== 6) {
      toast.error('Enter the 6-digit OTP.')
      return
    }
    setVerifying(true)
    try {
      const data = await apiPost<{ email?: string }>('/api/v1/auth/verify-email-otp', {
        email: email.trim(),
        otp,
      })
      toast.success('Email verified successfully.')
      onVerified(data.email || email.trim())
      closeModal()
    } catch (e) {
      if (e instanceof ApiError) {
        toast.error(parseApiMessage(e.body as object, e.message))
      } else {
        toast.error('Network error. Please try again.')
      }
    }
    setVerifying(false)
  }

  if (emailVerified) {
    return (
      <div className="flex items-center justify-between gap-4 py-2.5 border-b border-gray-100 last:border-b-0">
        <div className="min-w-0">
          <p className="text-sm text-gray-900">Email</p>
          <p className="mt-0.5 text-sm text-gray-500 truncate">{initialEmail || email}</p>
        </div>
        <span className={badgeVerified}>Verified</span>
      </div>
    )
  }

  return (
    <>
      <div className="py-2.5 border-b border-gray-100">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1 min-w-0">
            <label htmlFor="profile-email" className={labelClass}>
              Email address
            </label>
            <input
              id="profile-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputClass}
            />
          </div>
          <button
            type="button"
            onClick={() => void openVerifyModal()}
            disabled={sending || !email.trim()}
            className="shrink-0 text-sm font-medium text-gray-900 hover:text-gray-600 underline underline-offset-2 disabled:opacity-40 disabled:no-underline sm:pb-2.5"
          >
            Verify
          </button>
        </div>
      </div>

      <MotionModal open={modalOpen} onClose={closeModal} titleId="email-verify-title" panelClassName="relative z-10 w-full max-w-sm rounded-lg border border-[rgba(55,53,47,0.09)] bg-white shadow-2xl">
        <div className="p-5">
          <h2 id="email-verify-title" className="text-base font-semibold text-[#37352f]">
            Verify email
          </h2>
          <p className="mt-1 text-sm text-[rgba(55,53,47,0.55)] truncate">{email}</p>

          {sending ? (
            <p className="mt-4 text-sm text-[rgba(55,53,47,0.55)]">Sending verification code…</p>
          ) : (
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="profile-email-otp" className={labelClass}>
                  Enter 6-digit code
                </label>
                <input
                  id="profile-email-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className={`${inputClass} text-center tracking-[0.3em] font-mono`}
                />
              </div>
              {devOtpHint ? <p className="text-xs text-[rgba(55,53,47,0.55)]">Dev OTP: {devOtpHint}</p> : null}
              {otpSent && !devOtpHint ? (
                <p className="text-xs text-[rgba(55,53,47,0.55)]">Check your inbox for the code.</p>
              ) : null}
            </div>
          )}

          <div className="mt-5 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <NotionButton variant="secondary" onClick={closeModal}>Cancel</NotionButton>
            <NotionButton
              onClick={() => void handleVerify()}
              disabled={verifying || sending || otp.length !== 6}
              loading={verifying}
            >
              Confirm
            </NotionButton>
          </div>
          {otpSent && !sending ? (
            <NotionButton
              variant="ghost"
              fullWidth
              className="mt-3"
              onClick={() => void sendOtp(email)}
              disabled={sending}
            >
              Resend code
            </NotionButton>
          ) : null}
        </div>
      </MotionModal>
    </>
  )
}
