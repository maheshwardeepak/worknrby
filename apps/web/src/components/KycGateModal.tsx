import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { MotionModal } from './animations/MotionModal'
import { NotionButton } from './ui/NotionButton'
import { toast } from '../lib/toast'
import { apiPost, ApiError } from '../lib/apiClient'

interface KycGateModalProps {
  isOpen: boolean
  onClose: () => void
  onVerified: () => void
  successMessage?: string
}

type KycStep = 'choice' | 'digilocker' | 'photo-id' | 'processing' | 'success' | 'failed'

const stepVariants = {
  initial: { opacity: 0, x: 16 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -16 },
}

export default function KycGateModal({
  isOpen,
  onClose,
  onVerified,
  successMessage = 'Your identity has been verified.',
}: KycGateModalProps) {
  const [step, setStep] = useState<KycStep>('choice')
  const [, setAttempts] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isOpen) {
      setStep('choice')
      setAttempts(0)
      setError('')
    }
  }, [isOpen])

  const runVerification = async (method: 'digilocker' | 'photo-id') => {
    setStep('processing')
    setError('')
    try {
      const initiateData = await apiPost<{ alreadyVerified?: boolean; refHash?: string }>(
        '/api/v1/seeker/kyc/initiate',
        { method },
      )

      if (initiateData.alreadyVerified) {
        setStep('success')
        setTimeout(() => onVerified(), 800)
        return
      }

      const refHash = initiateData.refHash
      await new Promise((r) => setTimeout(r, method === 'digilocker' ? 1800 : 2500))

      const callbackData = await apiPost<{ error?: string; message?: string }>(
        '/api/v1/seeker/kyc/callback',
        { status: 'success', refHash },
      )

      if (callbackData.error) {
        throw new Error(callbackData.message || callbackData.error || 'Verification failed')
      }

      setStep('success')
      setTimeout(() => onVerified(), 1200)
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Verification failed'
      setAttempts((prev) => {
        const next = prev + 1
        toast.error(message)
        if (next >= 3) {
          setError(message)
          setStep('failed')
        } else {
          setError(message)
          setStep('choice')
        }
        return next
      })
    }
  }

  const handleDigilocker = () => void runVerification('digilocker')
  const handlePhotoId = () => setStep('photo-id')
  const handlePhotoSubmit = () => void runVerification('photo-id')
  const handleMaybeLater = () => onClose()
  const handleRetry = () => {
    setAttempts(0)
    setError('')
    setStep('choice')
  }
  const handleContactSupport = () => {
    toast.error('Contact support at support@worknrby.com')
  }

  return (
    <MotionModal open={isOpen} onClose={onClose} titleId="kyc-modal-title" panelClassName="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-[rgba(55,53,47,0.09)] bg-white shadow-2xl">
      <div className="p-6">
        <AnimatePresence mode="wait">
          {step === 'choice' && (
            <motion.div key="choice" variants={stepVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.2 }}>
              <h2 id="kyc-modal-title" className="text-xl font-semibold text-[#37352f] mb-2">Verify your identity</h2>
              <p className="text-[rgba(55,53,47,0.55)] mb-6 text-sm leading-relaxed">
                Takes about a minute. Required to apply for some jobs and build employer trust.
              </p>
              <div className="space-y-3">
                <NotionButton variant="secondary" fullWidth className="!justify-start !text-left p-4 h-auto" onClick={handleDigilocker}>
                  <div className="flex items-center gap-3 w-full">
                    <div className="w-10 h-10 bg-[rgba(55,53,47,0.06)] rounded-md flex items-center justify-center shrink-0">
                      <svg className="w-5 h-5 text-[#37352f]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                    </div>
                    <div className="text-left">
                      <h3 className="font-medium text-[#37352f]">DigiLocker</h3>
                      <p className="text-sm text-[rgba(55,53,47,0.55)] font-normal">Fastest — government ID via DigiLocker</p>
                    </div>
                  </div>
                </NotionButton>
                <NotionButton variant="secondary" fullWidth className="!justify-start !text-left p-4 h-auto" onClick={handlePhotoId}>
                  <div className="flex items-center gap-3 w-full">
                    <div className="w-10 h-10 bg-[rgba(55,53,47,0.06)] rounded-md flex items-center justify-center shrink-0">
                      <svg className="w-5 h-5 text-[#37352f]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <div className="text-left">
                      <h3 className="font-medium text-[#37352f]">Photo ID + Selfie</h3>
                      <p className="text-sm text-[rgba(55,53,47,0.55)] font-normal">Upload ID and take a selfie</p>
                    </div>
                  </div>
                </NotionButton>
              </div>
              <NotionButton variant="ghost" fullWidth className="mt-4" onClick={handleMaybeLater}>
                Maybe later
              </NotionButton>
            </motion.div>
          )}

          {step === 'photo-id' && (
            <motion.div key="photo-id" variants={stepVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.2 }}>
              <h2 className="text-xl font-semibold text-[#37352f] mb-2">Upload documents</h2>
              <p className="text-[rgba(55,53,47,0.55)] mb-6 text-sm">Take clear photos of your ID and a selfie (demo flow).</p>
              <div className="space-y-4">
                <div className="border border-dashed border-[rgba(55,53,47,0.2)] rounded-md p-6 text-center bg-[rgba(55,53,47,0.02)]">
                  <p className="text-sm text-[rgba(55,53,47,0.55)]">ID document (Aadhaar / PAN / Voter ID)</p>
                  <p className="mt-2 text-xs text-[rgba(55,53,47,0.4)]">Demo: no upload required</p>
                </div>
                <div className="border border-dashed border-[rgba(55,53,47,0.2)] rounded-md p-6 text-center bg-[rgba(55,53,47,0.02)]">
                  <p className="text-sm text-[rgba(55,53,47,0.55)]">Selfie for face match</p>
                  <p className="mt-2 text-xs text-[rgba(55,53,47,0.4)]">Demo: no upload required</p>
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <NotionButton variant="secondary" fullWidth onClick={() => setStep('choice')}>Back</NotionButton>
                <NotionButton fullWidth onClick={handlePhotoSubmit}>Submit</NotionButton>
              </div>
            </motion.div>
          )}

          {step === 'processing' && (
            <motion.div key="processing" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-8">
              <motion.div
                className="w-14 h-14 border-[3px] border-[rgba(55,53,47,0.12)] border-t-[#37352f] rounded-full mx-auto mb-4"
                animate={{ rotate: 360 }}
                transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
              />
              <h3 className="text-lg font-medium text-[#37352f] mb-2">Verifying your identity…</h3>
              <p className="text-[rgba(55,53,47,0.55)] text-sm">This usually takes 10–30 seconds</p>
            </motion.div>
          )}

          {step === 'success' && (
            <motion.div key="success" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-8">
              <motion.div
                className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              >
                <svg className="w-8 h-8 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </motion.div>
              <h3 className="text-lg font-medium text-[#37352f] mb-2">Verification successful</h3>
              <p className="text-[rgba(55,53,47,0.55)] text-sm">{successMessage}</p>
            </motion.div>
          )}

          {step === 'failed' && (
            <motion.div key="failed" variants={stepVariants} initial="initial" animate="animate" className="text-center py-4">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-[#37352f] mb-2">Verification failed</h3>
              <p className="text-[rgba(55,53,47,0.55)] text-sm mb-4">{error || 'We could not verify your identity.'}</p>
              <div className="space-y-3">
                <NotionButton fullWidth onClick={handleRetry}>Try again</NotionButton>
                <NotionButton variant="secondary" fullWidth onClick={handleContactSupport}>Contact support</NotionButton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionModal>
  )
}
