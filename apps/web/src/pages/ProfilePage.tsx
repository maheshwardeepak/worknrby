import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { PageTransition } from '../components/animations/PageTransition'
import { ProfileSection } from '../components/profile/ProfileSection'
import { SeekerProfileView } from '../components/profile/SeekerProfileView'
import { ProfileFormActions } from '../components/profile/ProfileFormActions'
import { profilePageBg } from '../components/profile/profileStyles'
import { parseApiMessage, toast } from '../lib/toast'
import { apiFetch, ApiError, apiPut } from '../lib/apiClient'
import type { SeekerFormState, SeekerProfileData } from '../components/profile/profileTypes'
import { uniqueSkillIds } from '../components/profile/profileUtils'

interface ProfileData {
  fullName?: string
  areaName?: string
  profileStrengthScore?: number
  profileStrengthLabel?: string
  kycVerified?: boolean
  companyName?: string
  contactName?: string
  contactEmail?: string
}

interface QueuedProfileUpdate {
  endpoint: '/api/v1/employer/profile' | '/api/v1/seeker/profile'
  payload: Record<string, unknown>
  queuedAt: string
}

const emptySeekerForm = (): SeekerFormState => ({
  fullName: '',
  areaName: '',
  expectedSalaryMin: '',
  expectedSalaryMax: '',
  totalExperienceMonths: 0,
  availabilityStatus: 'not_sure',
  selectedSkillIds: [],
  experiences: [],
  education: [],
})

export default function ProfilePage() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [isEmployer, setIsEmployer] = useState(false)
  const [, setProfile] = useState<ProfileData | null>(null)
  const [seekerProfile, setSeekerProfile] = useState<SeekerProfileData | null>(null)
  const [seekerForm, setSeekerForm] = useState<SeekerFormState>(emptySeekerForm())
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const [queuedUpdateAt, setQueuedUpdateAt] = useState<string | null>(null)
  const [employerForm, setEmployerForm] = useState({ companyName: '', contactName: '', contactEmail: '' })
  const [employerSaving, setEmployerSaving] = useState(false)
  const PROFILE_QUEUE_KEY = 'profile_update_queue_v1'

  useEffect(() => {
    const auth = JSON.parse(localStorage.getItem('auth') || '{}')
    setIsEmployer(auth.accountType === 'employer')
    void fetchProfile(auth.accountType)
    setQueuedUpdateAt(readQueuedProfileUpdate()?.queuedAt || null)

    const onOnline = () => {
      setIsOnline(true)
      void syncQueuedProfileUpdate()
    }
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const readQueuedProfileUpdate = (): QueuedProfileUpdate | null => {
    try {
      const raw = localStorage.getItem(PROFILE_QUEUE_KEY)
      return raw ? (JSON.parse(raw) as QueuedProfileUpdate) : null
    } catch {
      return null
    }
  }

  const writeQueuedProfileUpdate = (item: QueuedProfileUpdate | null) => {
    if (!item) {
      localStorage.removeItem(PROFILE_QUEUE_KEY)
      setQueuedUpdateAt(null)
      return
    }
    localStorage.setItem(PROFILE_QUEUE_KEY, JSON.stringify(item))
    setQueuedUpdateAt(item.queuedAt)
  }

  const fetchProfile = async (accountType?: string) => {
    setLoading(true)
    try {
      const auth = JSON.parse(localStorage.getItem('auth') || '{}')
      if (!auth.accessToken) {
        setLoading(false)
        navigate('/signin', { replace: true })
        return
      }
      const type = accountType || auth.accountType
      const endpoint = type === 'employer' ? '/api/v1/employer/profile' : '/api/v1/seeker/profile'
      const data = await apiFetch<SeekerProfileData & ProfileData>(endpoint)
      if (!data) {
        toast.error('Profile not found. Please complete onboarding.')
        setLoading(false)
        return
      }
      setProfile(data)
      if (type === 'employer') {
        setEmployerForm({
          companyName: data?.companyName || '',
          contactName: data?.contactName || '',
          contactEmail: data?.contactEmail || '',
        })
      } else {
        const seeker: SeekerProfileData = data
        const nextForm: SeekerFormState = {
          fullName: seeker.fullName || '',
          areaName: seeker.areaName || '',
          expectedSalaryMin: seeker.expectedSalaryMin?.toString() || '',
          expectedSalaryMax: seeker.expectedSalaryMax?.toString() || '',
          totalExperienceMonths: seeker.totalExperienceMonths || 0,
          availabilityStatus: seeker.availabilityStatus || 'not_sure',
          selectedSkillIds: uniqueSkillIds(seeker.skills?.map((s) => s.id) || []),
          experiences: seeker.experiences || [],
          education:
            seeker.education?.map((e) => ({
              degree: e.degree,
              institution: e.institution || '',
              year: e.year != null ? String(e.year) : '',
            })) || [],
        }
        setSeekerProfile(seeker)
        setSeekerForm(nextForm)
      }
    } catch (e) {
      if (e instanceof ApiError && e.status !== 401) {
        toast.error(parseApiMessage(e.body as object, e.message))
      } else if (!(e instanceof ApiError)) {
        toast.error('Network error while loading profile')
      }
    }
    setLoading(false)
  }

  const syncQueuedProfileUpdate = async () => {
    const queued = readQueuedProfileUpdate()
    if (!queued || !navigator.onLine) return
    const auth = JSON.parse(localStorage.getItem('auth') || '{}')
    if (!auth.accessToken) return
    try {
      await apiPut(queued.endpoint, queued.payload, { redirectOn401: false })
      writeQueuedProfileUpdate(null)
      await fetchProfile()
    } catch {
      /* ignore */
    }
  }

  const handleSeekerSave = async (payload: Record<string, unknown>) => {
    if (!navigator.onLine) {
      writeQueuedProfileUpdate({
        endpoint: '/api/v1/seeker/profile',
        payload,
        queuedAt: new Date().toISOString(),
      })
      return { ok: true, message: 'Saved offline. Will sync when you are back online.' }
    }
    try {
      await apiPut('/api/v1/seeker/profile', payload)
      await fetchProfile('jobseeker')
      return { ok: true }
    } catch (e) {
      if (e instanceof ApiError) {
        return { ok: false, message: parseApiMessage(e.body as object, e.message) }
      }
      return { ok: false, message: 'Network error' }
    }
  }

  const handleSaveEmployer = async () => {
    setEmployerSaving(true)
    try {
      if (!navigator.onLine) {
        writeQueuedProfileUpdate({
          endpoint: '/api/v1/employer/profile',
          payload: employerForm,
          queuedAt: new Date().toISOString(),
        })
        toast.success('Saved offline. Will sync when you are back online.')
        return
      }
      await apiPut('/api/v1/employer/profile', employerForm)
      toast.success('Profile saved successfully.')
    } catch (e) {
      if (e instanceof ApiError) {
        toast.error(parseApiMessage(e.body as object, e.message))
      } else {
        toast.error('Network error')
      }
    }
    setEmployerSaving(false)
  }

  if (loading) {
    return (
      <div className={profilePageBg}>
        <PageTransition className="mx-auto w-full max-w-[960px] px-4 sm:px-6 lg:px-8 py-8">
          <div className="space-y-6">
            <div className="flex gap-4">
              <motion.div
                className="h-16 w-16 rounded-full bg-[rgba(55,53,47,0.08)]"
                animate={{ opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 1.4, repeat: Infinity }}
              />
              <div className="flex-1 space-y-3 pt-1">
                <motion.div className="h-7 w-48 rounded bg-[rgba(55,53,47,0.08)]" animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1.4, repeat: Infinity, delay: 0.1 }} />
                <motion.div className="h-4 w-32 rounded bg-[rgba(55,53,47,0.06)]" animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1.4, repeat: Infinity, delay: 0.2 }} />
              </div>
            </div>
            {[0, 1, 2, 3].map((i) => (
              <motion.div
                key={i}
                className="h-20 border-b border-[rgba(55,53,47,0.06)]"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
              />
            ))}
          </div>
        </PageTransition>
      </div>
    )
  }

  if (!isEmployer) {
    if (!seekerProfile) {
      return (
        <div className={profilePageBg}>
          <div className="mx-auto w-full max-w-[960px] px-4 py-16 text-center">
            <p className="text-[#37352f] font-medium">Could not load your profile.</p>
            <button
              type="button"
              onClick={() => void fetchProfile('jobseeker')}
              className="mt-4 text-sm font-medium text-[#37352f] underline"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return (
      <div className={profilePageBg}>
        <SeekerProfileView
          key={seekerProfile.fullName ?? 'profile'}
          initialProfile={seekerProfile}
          initialForm={seekerForm}
          isOnline={isOnline}
          queuedUpdateAt={queuedUpdateAt}
          onSyncQueue={syncQueuedProfileUpdate}
          onSave={handleSeekerSave}
        />
      </div>
    )
  }

  return (
    <div className={profilePageBg}>
      <div className="mx-auto w-full max-w-[960px] px-4 sm:px-6 lg:px-8 py-8 pb-12">
        <h1 className="text-2xl sm:text-[28px] font-semibold text-gray-900 tracking-tight mb-8 pb-6 border-b border-gray-200/70">
          Company profile
        </h1>
        <ProfileSection title="Company details" emoji="🏢" description="Information shown to jobseekers." hideEdit>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Company name *</label>
              <input
                type="text"
                value={employerForm.companyName}
                onChange={(e) => setEmployerForm({ ...employerForm, companyName: e.target.value })}
                className="w-full rounded-md border-0 bg-[#f7f7f5] px-3 py-2.5 text-sm ring-1 ring-inset ring-gray-200/80 focus:bg-white focus:ring-gray-300 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Contact name *</label>
              <input
                type="text"
                value={employerForm.contactName}
                onChange={(e) => setEmployerForm({ ...employerForm, contactName: e.target.value })}
                className="w-full rounded-md border-0 bg-[#f7f7f5] px-3 py-2.5 text-sm ring-1 ring-inset ring-gray-200/80 focus:bg-white focus:ring-gray-300 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Contact email</label>
              <input
                type="email"
                value={employerForm.contactEmail}
                onChange={(e) => setEmployerForm({ ...employerForm, contactEmail: e.target.value })}
                className="w-full rounded-md border-0 bg-[#f7f7f5] px-3 py-2.5 text-sm ring-1 ring-inset ring-gray-200/80 focus:bg-white focus:ring-gray-300 outline-none"
              />
            </div>
          </div>
        </ProfileSection>
        <ProfileFormActions
          saving={employerSaving}
          onCancel={() => navigate(-1)}
          onSave={() => void handleSaveEmployer()}
        />
      </div>
    </div>
  )
}
