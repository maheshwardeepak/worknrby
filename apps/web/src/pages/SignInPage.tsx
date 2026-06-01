import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { MotionButton } from '../components/animations/MotionButton'
import { AuthMarketingPanel } from '../components/auth/AuthMarketingPanel'
import { parseApiMessage, toast } from '../lib/toast'
import { apiFetchPublic, ApiError } from '../lib/apiClient'
import { authPanel, authInput, notionTextMuted } from '../styles/notionTheme'

const AUTH_SEND_OTP = '/api/v1/auth/send-otp'
const AUTH_VERIFY_OTP = '/api/v1/auth/verify-otp'

type AccountType = 'jobseeker' | 'employer'

interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  userId: string | null
  accountType: string | null
}

interface SignInPageProps {
  onLogin?: (auth: AuthState) => void
}

const roleConfig = {
  jobseeker: {
    title: 'Job Seeker',
    subtitle: 'Find your next opportunity',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    ),
  },
  employer: {
    title: 'Employer',
    subtitle: 'Hire talented professionals',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    ),
  },
}

export default function SignInPage({ onLogin }: SignInPageProps) {
  const navigate = useNavigate()
  const [accountType, setAccountType] = useState<AccountType | null>(null)
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [step, setStep] = useState<'role' | 'phone' | 'otp'>('role')
  const [loading, setLoading] = useState(false)
  const [resendTimer, setResendTimer] = useState(0)

  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer((prev) => prev - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [resendTimer])

  const handleSelectRole = (type: AccountType) => {
    setAccountType(type)
    setStep('phone')
  }

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    if (!/^[6-9]\d{9}$/.test(phone)) {
      toast.error('Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.')
      setLoading(false)
      return
    }

    try {
      await apiFetchPublic(AUTH_SEND_OTP, { method: 'POST', body: JSON.stringify({ phone }) })
      setStep('otp')
      setResendTimer(30)
      toast.success('OTP sent to your phone.')
    } catch (e) {
      if (e instanceof ApiError) {
        const data = (e.body || {}) as { message?: string; existingAccountType?: string }
        if (data.message?.includes('already registered')) {
          toast.error(
            `This phone number is already registered as a ${data.existingAccountType === 'jobseeker' ? 'Job Seeker' : 'Employer'}. Please select the correct account type.`,
          )
        } else if (data.message?.includes('Too many') || data.message?.includes('Maximum')) {
          toast.error(parseApiMessage(data, 'Too many attempts. Please wait before trying again.'))
        } else {
          toast.error(parseApiMessage(data, 'Failed to send OTP. Please try again.'))
        }
      } else {
        toast.error('Network error. Please check your connection.')
      }
    }
    setLoading(false)
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    if (!accountType) return

    try {
      const data = await apiFetchPublic<{
        accessToken: string
        refreshToken: string
        userId: string
        accountType: string
        profileComplete?: boolean
      }>(AUTH_VERIFY_OTP, {
        method: 'POST',
        body: JSON.stringify({ phone, otp, accountType }),
      })
      const authState: AuthState = {
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        userId: data.userId,
        accountType: data.accountType,
      }
      if (onLogin) {
        onLogin(authState)
      } else {
        localStorage.setItem('auth', JSON.stringify(authState))
      }
      toast.success(data.profileComplete ? 'Signed in successfully.' : 'Welcome! Let\'s set up your profile.')
      if (!data.profileComplete) {
        navigate(accountType === 'employer' ? '/employer/onboarding' : '/onboarding', { replace: true })
      } else {
        navigate('/dashboard', { replace: true })
      }
    } catch (e) {
      if (e instanceof ApiError) {
        const data = (e.body || {}) as { message?: string }
        if (data.message?.includes('account type') || data.message?.includes('registered as')) {
          toast.error('This phone number is registered as a different account type. Please go back and select the correct account type.')
        } else if (data.message?.includes('suspended') || data.message?.includes('banned')) {
          toast.error('Your account has been suspended or banned. Please contact support.')
        } else {
          toast.error(parseApiMessage(data, 'Invalid OTP'))
        }
      } else {
        toast.error('Network error. Please check your connection.')
      }
    }
    setLoading(false)
  }

  const handleBack = () => {
    if (step === 'otp') {
      setStep('phone')
      setOtp('')
    } else if (step === 'phone') {
      setStep('role')
      setPhone('')
      setAccountType(null)
    }
  }

  const config = accountType ? roleConfig[accountType] : null

  return (
    <div className="min-h-screen flex bg-[#fbfbfa]">
      <AuthMarketingPanel />

      <div className="flex-1 flex items-center justify-center px-4 py-10 sm:px-8 lg:px-12">
        <motion.div
          className="w-full max-w-md"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        >
          <motion.div
            className="mb-8 lg:hidden text-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
          >
            <h1 className="text-2xl font-semibold text-[#37352f] tracking-tight">Worknrby</h1>
            <p className={`mt-1 text-sm ${notionTextMuted}`}>Sign in or create an account</p>
          </motion.div>

          <motion.div
            className="hidden lg:block mb-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
          >
            <h1 className="text-2xl font-semibold text-[#37352f] tracking-tight">Welcome back</h1>
            <p className={`mt-1 text-sm ${notionTextMuted}`}>Sign in or create an account to continue</p>
          </motion.div>

        <AnimatePresence mode="wait">
          {step === 'role' && (
            <motion.div
              key="role"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.2 }}
            >
              <div className={authPanel}>
                <h2 className="text-xl font-semibold text-[#37352f] mb-2">Continue with</h2>
                <p className={`text-sm mb-6 ${notionTextMuted}`}>Choose how you want to use Worknrby</p>

                <div className="space-y-3">
                  {(['jobseeker', 'employer'] as AccountType[]).map((type) => (
                    <motion.button
                      key={type}
                      type="button"
                      onClick={() => handleSelectRole(type)}
                      className="w-full flex items-center gap-4 p-4 rounded-md border border-[rgba(55,53,47,0.09)] hover:bg-[rgba(55,53,47,0.04)] transition-colors text-left group"
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                    >
                      <div className="w-12 h-12 rounded-md flex items-center justify-center bg-[rgba(55,53,47,0.06)] text-[#37352f] group-hover:bg-[rgba(55,53,47,0.1)] transition-colors">
                        {roleConfig[type].icon}
                      </div>
                      <div>
                        <p className="font-medium text-[#37352f]">{roleConfig[type].title}</p>
                        <p className={`text-sm ${notionTextMuted}`}>{roleConfig[type].subtitle}</p>
                      </div>
                      <svg className="w-5 h-5 text-[rgba(55,53,47,0.35)] ml-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </motion.button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {step === 'phone' && config && (
            <motion.div
              key="phone"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              <div className={authPanel}>
                <button
                  type="button"
                  onClick={handleBack}
                  className={`flex items-center gap-1 text-sm mb-6 transition-colors ${notionTextMuted} hover:text-[#37352f]`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                  Back
                </button>

                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-md flex items-center justify-center bg-[rgba(55,53,47,0.06)] text-[#37352f]">
                    {config.icon}
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-[#37352f]">{config.title}</h2>
                    <p className={`text-sm ${notionTextMuted}`}>Enter your mobile number</p>
                  </div>
                </div>

                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label htmlFor="phone" className="block text-xs font-medium text-[rgba(55,53,47,0.55)] mb-1.5">
                      Mobile number
                    </label>
                    <div className="flex rounded-md overflow-hidden ring-1 ring-inset ring-[rgba(55,53,47,0.09)] focus-within:ring-[rgba(55,53,47,0.2)]">
                      <span className="inline-flex items-center px-3 bg-[rgba(55,53,47,0.04)] text-[rgba(55,53,47,0.55)] text-sm border-r border-[rgba(55,53,47,0.09)]">
                        +91
                      </span>
                      <input
                        id="phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="9876543210"
                        maxLength={10}
                        className={`flex-1 min-w-0 border-0 ${authInput}`}
                        required
                        autoFocus
                      />
                    </div>
                  </div>

                  <MotionButton type="submit" fullWidth loading={loading} size="lg">
                    Send OTP
                  </MotionButton>
                </form>
              </div>
            </motion.div>
          )}

          {step === 'otp' && config && (
            <motion.div
              key="otp"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              <div className={authPanel}>
                <button
                  type="button"
                  onClick={handleBack}
                  className={`flex items-center gap-1 text-sm mb-6 transition-colors ${notionTextMuted} hover:text-[#37352f]`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                  Back
                </button>

                <div className="text-center mb-6">
                  <h2 className="text-lg font-semibold text-[#37352f]">Verify OTP</h2>
                  <p className={`text-sm mt-1 ${notionTextMuted}`}>
                    Sent to <span className="font-medium text-[#37352f]">+91 {phone}</span>
                  </p>
                </div>

                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div>
                    <label htmlFor="otp" className="block text-xs font-medium text-[rgba(55,53,47,0.55)] mb-1.5">
                      6-digit code
                    </label>
                    <input
                      id="otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      maxLength={6}
                      className={`${authInput} text-center text-2xl tracking-widest`}
                      required
                      autoFocus
                    />
                  </div>

                  <MotionButton type="submit" fullWidth loading={loading} size="lg">
                    Continue
                  </MotionButton>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setStep('phone')}
                      className={`text-sm transition-colors ${notionTextMuted} hover:text-[#37352f]`}
                    >
                      Wrong number?
                    </button>
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={resendTimer > 0 || loading}
                      className={`text-sm font-medium transition-colors ${
                        resendTimer > 0
                          ? 'text-[rgba(55,53,47,0.35)] cursor-not-allowed'
                          : 'text-[#37352f] hover:text-[rgba(55,53,47,0.65)]'
                      }`}
                    >
                      {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend OTP'}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.p
          className={`text-center mt-6 text-xs ${notionTextMuted}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          By continuing, you agree to Worknrby&apos;s Terms of Service
        </motion.p>
        </motion.div>
      </div>
    </div>
  )
}
