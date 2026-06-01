import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import KycGateModal from '../components/KycGateModal'
import { parseApiMessage, toast } from '../lib/toast'
import { apiFetch, apiGet, apiPost, apiDelete, ApiError, readAuth } from '../lib/apiClient'

interface Job {
  id: string
  title: string
  category: { name: string }
  location: { areaName?: string }
  employer: { 
    companyName: string
    user: { phone: string }
    gstNumbers?: Array<{ verified: boolean }>
    responseTimeMinutes?: number
    responseTimeLabel?: string
  }
  salaryMin: number
  salaryMax: number
  experienceRequired: string
  workingHoursStart: string
  workingHoursEnd: string
  workingDays: number[]
  genderPreference: string
  skills: Array<{ skill: { id: string; name: string } }>
  distanceMeters?: number
  createdAt: string
  publishedAt: string
  status: string
  matchScore?: number
  freshnessBadge?: string
  salaryRemark?: string | null
  employerVerified?: boolean
  employerResponseBadge?: string | null
  notes?: string
}

interface SeekerProfile {
  skills: Array<{ skill: { id: string; name: string } }>
  kycVerified: boolean
  expectedSalaryMin?: number
  expectedSalaryMax?: number
}

interface QueuedApplyItem {
  id: string
  jobId: string
  queuedAt: string
  status: 'pending' | 'failed' | 'synced' | 'skipped'
  message?: string
}

const experienceLabels: Record<string, string> = {
  fresher: 'Fresher',
  one_to_two: '1-2 Years',
  two_to_five: '2-5 Years',
  any: 'Any Experience',
}

const dayLabels: Record<number, string> = {
  0: 'Sun',
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
}

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [job, setJob] = useState<Job | null>(null)
  const [seekerProfile, setSeekerProfile] = useState<SeekerProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [applying, setApplying] = useState(false)
  const [applied, setApplied] = useState(false)
  const [saved, setSaved] = useState(false)
  const [showKycModal, setShowKycModal] = useState(false)
  const [cooldownEndsAt, setCooldownEndsAt] = useState<string | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0)
  const [categoryNudge, setCategoryNudge] = useState<string | null>(null)
  const [applyQueueMessage, setApplyQueueMessage] = useState<string | null>(null)
  const APPLY_QUEUE_KEY = 'applications_queue_v1'

  const readQueue = (): QueuedApplyItem[] => {
    try {
      return JSON.parse(localStorage.getItem(APPLY_QUEUE_KEY) || '[]') as QueuedApplyItem[]
    } catch {
      return []
    }
  }

  const writeQueue = (items: QueuedApplyItem[]) => {
    localStorage.setItem(APPLY_QUEUE_KEY, JSON.stringify(items))
  }

  const syncApplyQueue = async () => {
    if (!navigator.onLine) return
    const auth = JSON.parse(localStorage.getItem('auth') || '{}')
    if (!auth.accessToken || auth.accountType !== 'jobseeker') return
    const queue = readQueue()
    if (!queue.length) return

    const updated: QueuedApplyItem[] = []
    for (const item of queue) {
      if (item.status === 'synced' || item.status === 'skipped') {
        updated.push(item)
        continue
      }
      try {
        await apiPost('/api/v1/applications', { jobId: item.jobId }, { redirectOn401: false })
        updated.push({ ...item, status: 'synced', message: 'Application synced successfully.' })
        if (item.jobId === id) setApplied(true)
        continue
      } catch (e) {
        const message = e instanceof ApiError ? String((e.body as { message?: string })?.message || e.message) : 'Failed to sync application'
        if (/already applied|duplicate/i.test(message)) {
          updated.push({ ...item, status: 'skipped', message: 'Skipped duplicate application during sync.' })
        } else if (/closed|paused|expired|no longer accepting/i.test(message)) {
          updated.push({ ...item, status: 'failed', message: 'Sync failed: job was closed/paused before reconnect.' })
        } else {
          updated.push({ ...item, status: 'failed', message })
        }
      }
    }

    writeQueue(updated)
  }

  useEffect(() => {
    fetchJob()
    fetchSeekerProfile()
    checkIfApplied()
    checkIfSaved()
  }, [id])

  useEffect(() => {
    void syncApplyQueue()
    const onOnline = () => {
      void syncApplyQueue()
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [id])

  const fetchJob = async () => {
    try {
      const auth = readAuth()
      const data = await apiFetch<Job>(`/api/v1/jobs/${id}`, {
        redirectOn401: false,
        headers: auth.accessToken ? { Authorization: `Bearer ${auth.accessToken}` } : {},
      })
      setJob(data)
    } catch {
      /* ignore */
    } finally {
      setLoading(false)
    }
  }

  const fetchSeekerProfile = async () => {
    try {
      const auth = readAuth()
      if (!auth.accessToken || auth.accountType !== 'jobseeker') return
      const data = await apiGet<SeekerProfile>('/api/v1/seeker/profile')
      setSeekerProfile(data)
    } catch {
      /* ignore */
    }
  }

  const checkIfApplied = async () => {
    try {
      const auth = readAuth()
      if (!auth.accessToken) return
      const data = await apiGet<{ applied?: boolean }>(`/api/v1/applications/job/${id}/status`)
      setApplied(data.applied || false)
    } catch {
      /* ignore */
    }
  }

  const checkIfSaved = async () => {
    try {
      const auth = readAuth()
      if (!auth.accessToken) return
      const data = await apiGet<Array<{ jobId: string }>>('/api/v1/jobs/saved')
      setSaved(data.some((s) => s.jobId === id))
    } catch {
      /* ignore */
    }
  }

  const handleApply = async () => {
    const auth = JSON.parse(localStorage.getItem('auth') || '{}')
    if (!auth.accessToken) {
      navigate('/signin')
      return
    }

    if (auth.accountType !== 'jobseeker') {
      toast.error('Only job seekers can apply for jobs')
      return
    }

    // Check KYC status
    if (!seekerProfile?.kycVerified) {
      setShowKycModal(true)
      return
    }

    setApplying(true)
    try {
      if (!navigator.onLine) {
        const queue = readQueue()
        const exists = queue.some((item) => item.jobId === id && (item.status === 'pending' || item.status === 'failed'))
        if (!exists) {
          writeQueue([
            ...queue,
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              jobId: id!,
              queuedAt: new Date().toISOString(),
              status: 'pending',
              message: 'Queued offline. Will auto-sync when internet returns.',
            },
          ])
        }
        const offlineMsg = 'No internet connection. Application queued and will sync automatically when online.'
        setApplyQueueMessage(offlineMsg)
        toast.success(offlineMsg)
        return
      }
      const data = await apiPost<{ categoryNudge?: string }>('/api/v1/applications', { jobId: id })
      setApplied(true)
      toast.success('Application submitted successfully!')
      if (data.categoryNudge) {
        setCategoryNudge(data.categoryNudge)
      }
    } catch (e) {
      if (e instanceof ApiError) {
        const body = e.body as { code?: string; cooldownEndsAt?: string; remainingSeconds?: number; message?: string }
        if (body?.code === 'COOLDOWN_ACTIVE') {
          setCooldownEndsAt(body.cooldownEndsAt || null)
          setRemainingSeconds(body.remainingSeconds || 0)
        } else {
          toast.error(parseApiMessage(body, e.message))
        }
      } else {
        toast.error('Network error')
      }
    } finally {
      setApplying(false)
    }
  }

  // Countdown timer for cooldown
  useEffect(() => {
    if (remainingSeconds > 0) {
      const timer = setInterval(() => {
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            setCooldownEndsAt(null)
            return 0
          }
          return prev - 1
        })
      }, 1000)
      return () => clearInterval(timer)
    }
  }, [remainingSeconds])

  const formatCooldownTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const handleToggleSave = async () => {
    const auth = JSON.parse(localStorage.getItem('auth') || '{}')
    if (!auth.accessToken) {
      navigate('/signin')
      return
    }

    try {
      if (saved) {
        await apiDelete(`/api/v1/jobs/${id}/save`)
      } else {
        await apiPost(`/api/v1/jobs/${id}/save`)
      }
      setSaved(!saved)
    } catch {
      toast.error('Failed to update saved status')
    }
  }

  const formatSalary = (min: number, max: number) => {
    const formatNum = (n: number) => {
      if (n >= 100000) return `${(n / 100000).toFixed(1)}L`
      if (n >= 1000) return `${n / 1000}k`
      return n.toString()
    }
    return `₹${formatNum(min)} - ₹${formatNum(max)}`
  }

  const formatDistance = (meters?: number) => {
    if (!meters) return ''
    if (meters < 1000) return `${Math.round(meters)}m`
    return `${(meters / 1000).toFixed(1)}km`
  }

  const formatPostedDate = (publishedAt: string) => {
    const now = new Date()
    const published = new Date(publishedAt)
    const diffMs = now.getTime() - published.getTime()
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
    
    if (diffDays === 0) return 'Posted today'
    if (diffDays === 1) return 'Posted yesterday'
    if (diffDays < 7) return `Posted ${diffDays} days ago`
    return published.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  // Calculate skills breakdown
  const getSkillsBreakdown = () => {
    if (!job || !seekerProfile) return { matched: [], missing: [], total: 0, matchedCount: 0 }
    
    const jobSkillIds = job.skills.map((js) => js.skill.id)
    const seekerSkillIds = seekerProfile.skills.map((ss) => ss.skill.id)
    
    const matched = job.skills.filter((js) => seekerSkillIds.includes(js.skill.id))
    const missing = job.skills.filter((js) => !seekerSkillIds.includes(js.skill.id))
    
    return {
      matched,
      missing,
      total: jobSkillIds.length,
      matchedCount: matched.length,
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#37352f]"></div>
      </div>
    )
  }

  if (!job) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500">Job not found</p>
      </div>
    )
  }

  const skillsBreakdown = getSkillsBreakdown()
  const isClosed = job.status === 'closed'
  const isPaused = job.status === 'paused'
  const isReadOnly = isClosed || isPaused

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 pb-32">
      {/* Back Button */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-4"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back
      </button>

      {/* Match Score Badge */}
      {job.matchScore !== undefined && job.matchScore > 0 && (
        <div className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-semibold mb-4 ${
          job.matchScore >= 80 ? 'bg-green-100 text-green-700' :
          job.matchScore >= 60 ? 'bg-[rgba(55,53,47,0.08)] text-[#37352f]' :
          job.matchScore >= 50 ? 'bg-yellow-100 text-yellow-700' :
          'bg-gray-100 text-gray-600'
        }`}>
          {job.matchScore}% Match
        </div>
      )}

      {/* Job Header Card */}
      <div className="notion-page-card mb-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">{job.title}</h1>
            <div className="flex items-center gap-2">
              <p className="text-lg text-[#37352f] font-medium">{job.employer.companyName}</p>
              {job.employerVerified && (
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-[rgba(55,53,47,0.08)] text-[#37352f] rounded text-xs font-medium">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  Verified
                </span>
              )}
              {job.employerResponseBadge && (
                <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-medium">
                  {job.employerResponseBadge}
                </span>
              )}
            </div>
          </div>
          <button
            onClick={handleToggleSave}
            className="p-2 hover:bg-gray-100 rounded-full transition"
          >
            <svg 
              className={`w-6 h-6 ${saved ? 'text-[#37352f] fill-current' : 'text-gray-400'}`} 
              fill={saved ? 'currentColor' : 'none'} 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
            </svg>
          </button>
        </div>

        {/* Job Meta Info */}
        <div className="flex flex-wrap gap-4 text-sm text-gray-600 mb-4">
          <span className="flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            {job.location.areaName || 'Location not specified'}
            {job.distanceMeters !== undefined && (
              <span className="text-gray-400">({formatDistance(job.distanceMeters)})</span>
            )}
          </span>
          <span className="flex items-center gap-1">
            💰 {formatSalary(job.salaryMin, job.salaryMax)}
          </span>
          <span className="flex items-center gap-1">
            🕐 {experienceLabels[job.experienceRequired] || job.experienceRequired}
          </span>
        </div>

        {/* Posted Date / Freshness */}
        <div className="text-sm text-gray-400">
          {job.freshnessBadge || formatPostedDate(job.publishedAt)}
        </div>

        {/* Salary Remark */}
        {job.salaryRemark && (
          <div className={`mt-4 px-4 py-3 rounded-xl text-sm ${
            job.salaryRemark.includes('Below') 
              ? 'bg-orange-50 text-orange-700' 
              : job.salaryRemark.includes('Above')
              ? 'bg-green-50 text-green-700'
              : 'bg-[rgba(55,53,47,0.06)] text-[#37352f]'
          }`}>
            {job.salaryRemark}
          </div>
        )}
      </div>

      {/* Skills Breakdown */}
      {skillsBreakdown.total > 0 && (
        <div className="notion-page-card mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Required Skills</h2>
            <span className="text-sm text-gray-500">
              {skillsBreakdown.matchedCount} of {skillsBreakdown.total} match
            </span>
          </div>

          {/* Skills User Has */}
          {skillsBreakdown.matched.length > 0 && (
            <div className="mb-4">
              <p className="text-sm text-green-600 font-medium mb-2">✓ You have these skills:</p>
              <div className="flex flex-wrap gap-2">
                {skillsBreakdown.matched.map((skill) => (
                  <span key={skill.skill.id} className="px-3 py-1.5 bg-green-50 text-green-700 rounded-lg text-sm">
                    {skill.skill.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Skills User Doesn't Have */}
          {skillsBreakdown.missing.length > 0 && (
            <div>
              <p className="text-sm text-red-600 font-medium mb-2">✗ Missing these skills:</p>
              <div className="flex flex-wrap gap-2">
                {skillsBreakdown.missing.map((skill) => (
                  <span key={skill.skill.id} className="px-3 py-1.5 bg-red-50 text-red-700 rounded-lg text-sm">
                    {skill.skill.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Job Details */}
      <div className="notion-page-card mb-6">
        <h2 className="text-lg font-semibold mb-4">Job Details</h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between py-3 border-b border-gray-100">
            <span className="text-gray-600">Salary</span>
            <span className="font-medium">{formatSalary(job.salaryMin, job.salaryMax)}</span>
          </div>
          <div className="flex items-center justify-between py-3 border-b border-gray-100">
            <span className="text-gray-600">Experience</span>
            <span className="font-medium">{experienceLabels[job.experienceRequired]}</span>
          </div>
          <div className="flex items-center justify-between py-3 border-b border-gray-100">
            <span className="text-gray-600">Working Hours</span>
            <span className="font-medium">{job.workingHoursStart} - {job.workingHoursEnd}</span>
          </div>
          <div className="flex items-center justify-between py-3 border-b border-gray-100">
            <span className="text-gray-600">Working Days</span>
            <span className="font-medium">
              {job.workingDays.map((d) => dayLabels[d]).join(', ')}
            </span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-gray-600">Gender Preference</span>
            <span className="font-medium capitalize">{job.genderPreference}</span>
          </div>
        </div>
      </div>

      {/* Company Info */}
      <div className="notion-page-card mb-6">
        <h2 className="text-lg font-semibold mb-4">Company Information</h2>
        <div className="space-y-3">
          <div>
            <p className="text-sm text-gray-500">Company Name</p>
            <p className="font-medium">{job.employer.companyName}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Contact</p>
            <p className="font-medium">{job.employer.user.phone}</p>
          </div>
          {job.employerVerified && (
            <div className="flex items-center gap-2 text-green-600">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <span className="text-sm font-medium">GST Verified Employer</span>
            </div>
          )}
        </div>
      </div>

      {/* Notes Section (only if not empty) */}
      {job.notes && (
        <div className="notion-page-card mb-6">
          <h2 className="text-lg font-semibold mb-4">Additional Notes</h2>
          <p className="text-gray-600 whitespace-pre-line">{job.notes}</p>
        </div>
      )}

      {/* Status Badge for Closed/Paused Jobs */}
      {isClosed && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 mb-6">
          <p className="text-red-700 font-medium text-center">This job is closed and no longer accepting applications</p>
        </div>
      )}
      {isPaused && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-4 mb-6">
          <p className="text-yellow-700 font-medium text-center">This job is currently paused</p>
        </div>
      )}

      {/* Sticky Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 z-40 shadow-lg">
        <div className="max-w-3xl mx-auto flex gap-3">
          {isReadOnly ? (
            <button
              disabled
              className="flex-1 py-3 bg-gray-300 text-gray-500 rounded-xl font-semibold cursor-not-allowed"
            >
              {isClosed ? 'Job Closed' : 'Job Paused'}
            </button>
          ) : applied ? (
            <button
              disabled
              className="flex-1 py-3 bg-green-600 text-white rounded-xl font-semibold cursor-default"
            >
              ✓ Applied
            </button>
          ) : (
            <>
              {applyQueueMessage && (
                <div className="fixed bottom-20 left-4 right-4 max-w-3xl mx-auto bg-[rgba(55,53,47,0.04)] border border-[rgba(55,53,47,0.09)] rounded-lg p-4 shadow-lg">
                  <div className="flex items-start gap-3">
                    <div className="flex-1">
                      <p className="text-sm text-[#37352f]">{applyQueueMessage}</p>
                      <button onClick={() => setApplyQueueMessage(null)} className="text-xs text-[#37352f] mt-1 hover:underline">Dismiss</button>
                    </div>
                  </div>
                </div>
              )}
              <button
                onClick={handleToggleSave}
                className={`px-6 py-3 border-2 rounded-xl font-medium transition ${
                  saved 
                    ? 'border-[#37352f] text-[#37352f] bg-[rgba(55,53,47,0.06)]' 
                    : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                {saved ? 'Saved' : 'Save'}
              </button>
              {/* Category Nudge */}
              {categoryNudge && (
                <div className="fixed bottom-20 left-4 right-4 max-w-3xl mx-auto bg-yellow-50 border border-yellow-200 rounded-xl p-4 shadow-lg">
                  <div className="flex items-start gap-3">
                    <svg className="w-5 h-5 text-yellow-600 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <div className="flex-1">
                      <p className="text-sm text-yellow-800">{categoryNudge}</p>
                      <button onClick={() => setCategoryNudge(null)} className="text-xs text-yellow-600 mt-1 hover:underline">Dismiss</button>
                    </div>
                  </div>
                </div>
              )}

              {/* Cooldown Timer */}
              {cooldownEndsAt && remainingSeconds > 0 && (
                <div className="fixed bottom-20 left-4 right-4 max-w-3xl mx-auto bg-red-50 border border-red-200 rounded-xl p-4 shadow-lg">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <div>
                        <p className="text-sm font-medium text-red-800">Application limit reached</p>
                        <p className="text-xs text-red-600">You can apply again in {formatCooldownTime(remainingSeconds)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <button
                onClick={handleApply}
                disabled={applying || (cooldownEndsAt !== null && remainingSeconds > 0)}
                className={`flex-1 py-3 rounded-xl font-semibold transition ${
                  !seekerProfile?.kycVerified
                    ? 'bg-orange-600 hover:bg-orange-700 text-white'
                    : cooldownEndsAt && remainingSeconds > 0
                    ? 'bg-gray-400 text-white cursor-not-allowed'
                    : 'bg-[#37352f] hover:bg-[#2f2d28] text-white'
                } disabled:opacity-50`}
              >
                {applying ? 'Applying...' : cooldownEndsAt && remainingSeconds > 0 ? `Wait ${formatCooldownTime(remainingSeconds)}` : !seekerProfile?.kycVerified ? 'Verify & Apply' : 'Apply Now'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* KYC Gate Modal */}
      <KycGateModal
        isOpen={showKycModal}
        onClose={() => setShowKycModal(false)}
        onVerified={() => {
          setShowKycModal(false)
          fetchSeekerProfile()
          handleApply()
        }}
        successMessage="Your identity has been verified. Continuing with your application…"
      />
    </div>
  )
}