import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { MotionModal } from '../components/animations/MotionModal'
import { NotionButton } from '../components/ui/NotionButton'
import { notionInput } from '../styles/notionTheme'
import { parseApiMessage, toast } from '../lib/toast'
import { apiGet, apiPost, apiFetch, ApiError } from '../lib/apiClient'

type CandidateFilter =
  | 'all'
  | 'strong'
  | 'new_today'
  | 'unlocked'
  | 'not_interested'
  | 'available_immediate'
  | 'available_7days'
  | 'available_15days'
  | 'available_30days'

interface CandidateSeeker {
  id: string
  fullName: string
  areaName?: string
  expectedSalaryMin?: number | null
  expectedSalaryMax?: number | null
  totalExperienceMonths: number
  skills: Array<{ skill: { id: string; name: string } }>
  profileStrengthLabel?: string
  kycVerified?: boolean
  availabilityStatus?: string
  phone?: string
}

interface Applicant {
  id: string
  seeker: CandidateSeeker
  matchScore: number
  distanceMeters: number
  salaryMatch: string
  status: string
  employerAction?: string | null
  appliedAt: string
  unlockedAt?: string
  contactedAt?: string
  contactMethod?: string
}

interface MatchedCandidate {
  id: string
  seeker: CandidateSeeker
  matchScore: number
  distanceMeters: number
  salaryMatch: string
  employerAction?: string | null
  matchedAt: string
  unlockedAt?: string
  isUnlocked?: boolean
  contactedAt?: string
  contactMethod?: string
}

interface JobInfo {
  id: string
  title: string
  status: string
  areaName?: string
  createdAt: string
  autoCloseAt?: string | null
  employer?: { companyName: string }
}

type TabType = 'applications' | 'matched'

const menuActions = getJobMenuActions()

export default function JobApplicantsPage() {
  const { jobId } = useParams<{ jobId: string }>()
  const navigate = useNavigate()
  const [job, setJob] = useState<JobInfo | null>(null)
  const [applicants, setApplicants] = useState<Applicant[]>([])
  const [matchedCandidates, setMatchedCandidates] = useState<MatchedCandidate[]>([])
  const [credits, setCredits] = useState(0)
  const [activeTab, setActiveTab] = useState<TabType>('applications')
  const [activeFilter, setActiveFilter] = useState<CandidateFilter>('all')
  const [showMenu, setShowMenu] = useState(false)
  const [loading, setLoading] = useState(true)
  const [listLoading, setListLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [reportState, setReportState] = useState<{ seekerId: string; reason: string; details: string } | null>(null)
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true)

  useEffect(() => {
    if (!jobId) return
    void loadPage()
  }, [jobId])

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  async function loadPage() {
    setLoading(true)
    setError(null)
    try {
      await Promise.all([fetchJobDetails(), fetchCredits(), refreshLists()])
    } catch (e) {
      console.error(e)
      setError('Failed to load this job. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function refreshLists() {
    setListLoading(true)
    try {
      await Promise.all([fetchApplicants(), fetchMatchedCandidates()])
    } finally {
      setListLoading(false)
    }
  }

  async function fetchJobDetails() {
    const data = await apiGet(`/api/v1/jobs/${jobId}`)
    setJob(data)
  }

  async function fetchApplicants() {
    setApplicants(await apiGet(`/api/v1/applications/job/${jobId}`))
  }

  async function fetchMatchedCandidates() {
    setMatchedCandidates(await apiGet(`/api/v1/jobs/${jobId}/matched-candidates`))
  }

  async function fetchCredits() {
    const data = await apiGet<{ freeQuotaRemaining?: number; paidCredits?: number }>('/api/v1/employer/profile')
    setCredits((data.freeQuotaRemaining || 0) + (data.paidCredits || 0))
  }

  async function handleUnlock(item: Applicant | MatchedCandidate) {
    if (!navigator.onLine) {
      toast.error('No internet. Unlock is disabled offline to prevent incorrect credit deduction.')
      return
    }
    if (credits <= 0) {
      toast.error('No credits remaining. Please purchase more.')
      return
    }

    setBusyId(item.id)
    try {
      const url =
        activeTab === 'applications'
          ? `/api/v1/applications/${item.id}/unlock`
          : `/api/v1/jobs/${jobId}/matched-candidates/${item.id}/unlock`
      await apiPost(url)
      setCredits((prev) => prev - 1)
      await refreshLists()
    } catch (e) {
      if (e instanceof ApiError) {
        toast.error(parseApiMessage(e.body as object, e.message))
      } else {
        toast.error('Failed to unlock')
      }
    } finally {
      setBusyId(null)
    }
  }

  async function handleContact(item: Applicant | MatchedCandidate, method: 'call' | 'whatsapp') {
    const seeker = item.seeker
    if (!seeker.phone) return

    setBusyId(item.id)
    try {
      const url =
        activeTab === 'applications'
          ? `/api/v1/applications/${item.id}/contact`
          : `/api/v1/jobs/${jobId}/matched-candidates/${item.id}/contact`
      await apiPost(url, { method })
    } finally {
      setBusyId(null)
    }

    if (method === 'call') {
      window.location.href = `tel:${seeker.phone}`
      return
    }

    window.open(buildWhatsappUrl(seeker.phone, seeker.fullName, job?.title || 'job', job?.employer?.companyName || 'our company'), '_blank')
  }

  async function handleAction(item: Applicant | MatchedCandidate, action: 'hired' | 'rejected') {
    setBusyId(item.id)
    try {
      const url =
        activeTab === 'applications'
          ? `/api/v1/applications/${item.id}/action`
          : `/api/v1/jobs/${jobId}/matched-candidates/${item.id}/action`
      await apiPost(url, { action })
      await refreshLists()
    } finally {
      setBusyId(null)
    }
  }

  async function handleJobAction(actionLabel: string) {
    const action = actionLabel === 'Pause job' ? 'pause' : actionLabel === 'Close job' ? 'close' : 'repost'

    if (action === 'repost') {
      navigate(`/post-job?edit=${jobId}`)
      return
    }

    const url = action === 'pause' ? '/api/v1/jobs/pause' : '/api/v1/jobs/close'
    await apiFetch(url, { method: 'PATCH', body: JSON.stringify({ jobId }) })
    await fetchJobDetails()
    setShowMenu(false)
  }

  async function submitReport() {
    if (!reportState || !jobId) return
    const context = buildReportContext(jobId, reportState.seekerId)
    await apiPost('/api/v1/reports', {
      reportedType: 'seeker',
      reportedJobId: context.jobId,
      reportedSeekerId: context.seekerId,
      reason: reportState.reason || 'Employer report',
      details: reportState.details || undefined,
    })
    setReportState(null)
  }

  const filteredItems = useMemo(
    () =>
      activeTab === 'applications'
        ? filterCandidateCards(applicants, activeFilter, 'applications')
        : filterCandidateCards(matchedCandidates, activeFilter, 'matched'),
    [activeTab, applicants, matchedCandidates, activeFilter],
  )

  const tabCounts = {
    applications: applicants.length,
    matched: matchedCandidates.length,
  }

  if (loading) {
    return <div className="max-w-4xl mx-auto px-4 py-8">Loading job details...</div>
  }

  if (error || !job) {
    return <div className="max-w-4xl mx-auto px-4 py-8 text-red-600">{error || 'Job not found'}</div>
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-20">
      <div className="mb-6">
        <Link to="/my-jobs" className="inline-flex items-center text-sm text-gray-500 hover:text-gray-700 mb-2">
          Back to My Jobs
        </Link>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{job.title}</h1>
            {job.areaName && <p className="text-gray-500 mt-1">{job.areaName}</p>}
          </div>
          <div className="relative">
            <div className="mb-2 flex justify-end">
              <span className={`px-3 py-1 rounded-full text-xs font-medium capitalize ${getStatusBadge(job.status)}`}>{job.status}</span>
            </div>
            <button onClick={() => setShowMenu((prev) => !prev)} className="p-2 hover:bg-gray-100 rounded-lg">
              <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01" />
              </svg>
            </button>
            {showMenu && (
              <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-lg border border-gray-200 z-10">
                {menuActions.map((label: string) => (
                  <button
                    key={label}
                    onClick={() => void handleJobAction(label)}
                    className={`w-full text-left px-4 py-3 hover:bg-gray-50 text-sm ${label === 'Close job' ? 'text-red-600' : 'text-gray-800'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-gray-50 rounded-xl p-4 mb-6 flex flex-wrap gap-4 text-sm">
        <span className="text-gray-600">{getPostedAgeLabel(job.createdAt)}</span>
        <span className="text-gray-400">•</span>
        <span className="text-gray-600">{getExpiryLabel(job.autoCloseAt)}</span>
      </div>

      <div className="bg-[rgba(55,53,47,0.06)] rounded-md p-4 mb-6 flex items-center justify-between">
        <div>
          <p className="text-sm text-blue-700 font-medium">Available Credits</p>
          <p className="text-xs text-blue-600">Each unlock costs 1 credit</p>
        </div>
        <div className="text-2xl font-bold text-blue-700">{credits}</div>
      </div>
      {!isOnline ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-6 text-sm text-amber-800">
          You are offline. Candidate unlock is disabled until internet is restored.
        </div>
      ) : null}

      <div className="flex gap-2 mb-4 border-b border-gray-200">
        {(['applications', 'matched'] as TabType[]).map((tab) => (
          <button
            key={tab}
            onClick={() => {
              setActiveTab(tab)
              setActiveFilter('all')
            }}
            className={`px-4 py-2 font-medium text-sm transition relative ${activeTab === tab ? 'text-[#37352f] border-b-2 border-[#37352f]' : 'text-gray-500 hover:text-gray-700'}`}
          >
            {tab === 'applications' ? 'Applications' : 'Matched candidates'}
            <span className={`ml-2 px-2 py-0.5 rounded-full text-xs ${activeTab === tab ? 'bg-[rgba(55,53,47,0.08)] text-[#37352f]' : 'bg-gray-100 text-gray-500'}`}>
              {tabCounts[tab]}
            </span>
          </button>
        ))}
      </div>

      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {[
          { value: 'all', label: 'All' },
          { value: 'strong', label: 'Strong' },
          { value: 'new_today', label: 'New today' },
          { value: 'unlocked', label: 'Unlocked' },
          { value: 'not_interested', label: 'Not interested' },
          { value: 'available_immediate', label: 'Immediate' },
          { value: 'available_7days', label: '7 days' },
          { value: 'available_15days', label: '15 days' },
          { value: 'available_30days', label: '30 days' },
        ].map((filter) => (
          <button
            key={filter.value}
            onClick={() => setActiveFilter(filter.value as CandidateFilter)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition ${activeFilter === filter.value ? 'bg-[#37352f] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {listLoading ? <div className="mb-4 text-sm text-gray-500">Refreshing candidates...</div> : null}

      {filteredItems.length === 0 ? (
        <div className="notion-page-card p-12 text-center">
          <p className="text-gray-500">No candidates match the current filter for this job.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item: Applicant | MatchedCandidate) => {
            const isApplication = activeTab === 'applications'
            const seeker = item.seeker
            const unlocked = isApplication ? Boolean((item as Applicant).unlockedAt) : Boolean((item as MatchedCandidate).isUnlocked || (item as MatchedCandidate).unlockedAt)
            const hired = isApplication ? (item as Applicant).status === 'hired' : item.employerAction === 'hired'
            const rejected = isApplication ? (item as Applicant).status === 'rejected' : item.employerAction === 'rejected'
            const dateLabel = isApplication ? 'Applied' : 'Matched'
            const dateValue = isApplication ? (item as Applicant).appliedAt : (item as MatchedCandidate).matchedAt

            return (
              <div key={item.id} className={`notion-page-card p-5 ${hired ? 'border-2 border-green-200' : rejected ? 'opacity-60' : ''}`}>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div>
                      <h3 className="font-semibold text-gray-900">{seeker.fullName}</h3>
                      <p className="text-sm text-gray-500">{seeker.areaName || 'Location not set'}</p>
                    </div>
                    {seeker.kycVerified && <span className="inline-flex items-center px-2 py-0.5 bg-[rgba(55,53,47,0.08)] text-[#37352f] rounded text-xs font-medium">Verified</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-1 bg-[rgba(55,53,47,0.08)] text-[#37352f] rounded-full text-xs font-medium">{Math.round(item.matchScore)}% match</span>
                    <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded-full text-xs">{formatDistance(item.distanceMeters)}</span>
                  </div>
                </div>

                {seeker.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {seeker.skills.slice(0, 5).map((s: { skill: { id: string; name: string } }, i: number) => (
                      <span key={`${item.id}-${i}`} className="px-2 py-0.5 bg-gray-100 rounded text-xs">
                        {s.skill.name}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-4 text-sm text-gray-600 mb-3">
                  <span>{seeker.totalExperienceMonths} months exp</span>
                  <span>{getAvailabilityLabel(seeker.availabilityStatus)}</span>
                  {seeker.profileStrengthLabel ? <span>{seeker.profileStrengthLabel}</span> : null}
                  <span>{getSalaryRemark(item.salaryMatch)}</span>
                </div>

                <div className="text-xs text-gray-400 mb-3">
                  {dateLabel} {new Date(dateValue).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </div>

                {unlocked ? (
                  <div className="bg-green-50 rounded-xl p-4 mb-4 text-sm">
                    <div className="font-medium text-gray-900">{seeker.phone || 'Phone unavailable'}</div>
                  </div>
                ) : (
                  <div className="bg-gray-50 rounded-xl p-4 mb-4">
                    <p className="text-sm text-gray-500 text-center">Unlock to see full name, phone, and contact options.</p>
                  </div>
                )}

                <div className="flex gap-2 flex-wrap">
                  {!unlocked ? (
                    <button
                      onClick={() => void handleUnlock(item)}
                      disabled={busyId === item.id || credits <= 0 || !isOnline}
                      className="flex-1 min-w-[120px] py-2 bg-[#37352f] text-white rounded-xl font-medium hover:bg-[#2f2d28] transition disabled:opacity-50"
                    >
                      {busyId === item.id ? 'Unlocking...' : 'Unlock (1 credit)'}
                    </button>
                  ) : (
                    <>
                      <button onClick={() => void handleContact(item, 'call')} disabled={busyId === item.id} className="px-4 py-2 bg-[rgba(55,53,47,0.08)] text-[#37352f] rounded-xl font-medium hover:bg-[rgba(55,53,47,0.12)] transition">
                        Call
                      </button>
                      <button onClick={() => void handleContact(item, 'whatsapp')} disabled={busyId === item.id} className="px-4 py-2 bg-green-100 text-green-700 rounded-xl font-medium hover:bg-green-200 transition">
                        WhatsApp
                      </button>
                    </>
                  )}
                  <button onClick={() => void handleAction(item, 'hired')} disabled={busyId === item.id || hired} className={`px-4 py-2 rounded-xl font-medium transition ${hired ? 'bg-green-100 text-green-700' : 'bg-green-600 text-white hover:bg-green-700'}`}>
                    {hired ? 'Hired' : 'Mark as Hired'}
                  </button>
                  <button onClick={() => void handleAction(item, 'rejected')} disabled={busyId === item.id || rejected} className={`px-4 py-2 rounded-xl font-medium transition ${rejected ? 'bg-red-100 text-red-700' : 'bg-red-100 text-red-600 hover:bg-red-200'}`}>
                    Not Interested
                  </button>
                  <button onClick={() => setReportState({ seekerId: seeker.id, reason: '', details: '' })} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition">
                    Report
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <MotionModal open={!!reportState} onClose={() => setReportState(null)} titleId="report-candidate-title">
        <div className="p-5">
          <h2 id="report-candidate-title" className="text-lg font-semibold text-[#37352f] mb-3">Report candidate</h2>
          <input
            value={reportState?.reason ?? ''}
            onChange={(e) => setReportState((s) => s ? { ...s, reason: e.target.value } : s)}
            placeholder="Reason"
            className={`${notionInput} mb-3`}
          />
          <textarea
            value={reportState?.details ?? ''}
            onChange={(e) => setReportState((s) => s ? { ...s, details: e.target.value } : s)}
            placeholder="Details"
            className={`${notionInput} mb-3 min-h-24 resize-none`}
          />
          <div className="flex gap-2 justify-end">
            <NotionButton variant="secondary" onClick={() => setReportState(null)}>Cancel</NotionButton>
            <NotionButton variant="danger" onClick={() => void submitReport()}>Submit report</NotionButton>
          </div>
        </div>
      </MotionModal>
    </div>
  )
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'active':
      return 'bg-green-100 text-green-700'
    case 'paused':
      return 'bg-yellow-100 text-yellow-700'
    case 'closed':
      return 'bg-gray-100 text-gray-700'
    default:
      return 'bg-gray-100 text-gray-700'
  }
}

function getAvailabilityLabel(status?: string) {
  switch (status) {
    case 'immediate':
      return 'Immediate'
    case 'within_7_days':
      return 'Within 7 days'
    case 'within_15_days':
      return 'Within 15 days'
    case 'within_30_days':
      return 'Within 30 days'
    default:
      return 'Availability not set'
  }
}

function formatDistance(meters: number) {
  if (meters < 1000) return `${Math.round(meters)}m`
  return `${(meters / 1000).toFixed(1)}km`
}

function getSalaryRemark(salaryMatch: string) {
  switch (salaryMatch) {
    case 'seeker_high':
      return 'Expected salary above range'
    case 'seeker_low':
      return 'Expected salary below range'
    default:
      return 'Expected salary in range'
  }
}

function sortCandidateCards<T extends { matchScore: number; distanceMeters: number }>(items: T[]) {
  return [...items].sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore
    return a.distanceMeters - b.distanceMeters
  })
}

function filterCandidateCards<T extends { status?: string | null; employerAction?: string | null; unlockedAt?: string | null; appliedAt?: string | null; matchedAt?: string | null; seeker: { availabilityStatus?: string } ; matchScore: number; distanceMeters: number }>(
  items: T[],
  filter: CandidateFilter,
  listKind: 'applications' | 'matched',
) {
  let filtered = [...items]
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  switch (filter) {
    case 'all':
      filtered = filtered.filter((item) => (listKind === 'applications' ? item.status : item.employerAction) !== 'rejected')
      break
    case 'strong':
      filtered = filtered.filter((item) => item.matchScore >= 70)
      break
    case 'new_today':
      filtered = filtered.filter((item) => {
        const source = listKind === 'applications' ? item.appliedAt : item.matchedAt
        return source ? new Date(source) >= todayStart : false
      })
      break
    case 'unlocked':
      filtered = filtered.filter((item) => Boolean(item.unlockedAt))
      break
    case 'not_interested':
      filtered = filtered.filter((item) => (listKind === 'applications' ? item.status : item.employerAction) === 'rejected')
      break
    case 'available_immediate':
      filtered = filtered.filter((item) => item.seeker.availabilityStatus === 'immediate')
      break
    case 'available_7days':
      filtered = filtered.filter((item) => item.seeker.availabilityStatus === 'within_7_days')
      break
    case 'available_15days':
      filtered = filtered.filter((item) => item.seeker.availabilityStatus === 'within_15_days')
      break
    case 'available_30days':
      filtered = filtered.filter((item) => item.seeker.availabilityStatus === 'within_30_days')
      break
  }

  return sortCandidateCards(filtered)
}

function getPostedAgeLabel(createdAt: string, now = new Date()) {
  const created = new Date(createdAt)
  const diffMs = now.getTime() - created.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  if (diffDays <= 0) return 'Posted today'
  if (diffDays === 1) return 'Posted yesterday'
  return `Posted ${diffDays} days ago`
}

function getExpiryLabel(autoCloseAt?: string | Date | null, now = new Date()) {
  if (!autoCloseAt) return 'Expiry not set'
  const expiry = new Date(autoCloseAt)
  const diffMs = expiry.getTime() - now.getTime()
  if (diffMs <= 0) return `Expired ${expiry.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
  const diffHours = Math.ceil(diffMs / (1000 * 60 * 60))
  if (diffHours < 24) return `Expires in ${diffHours}h`
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
  return `Expires in ${diffDays} days`
}

function getJobMenuActions() {
  return ['Pause job', 'Close job', 'Repost with changes']
}

function buildWhatsappUrl(phone: string, seekerName: string, jobTitle: string, companyName: string) {
  const message = `Hi ${seekerName}, this is regarding the ${jobTitle} role at ${companyName}. We reviewed your profile and would like to discuss next steps.`
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

function buildReportContext(jobId: string, seekerId: string) {
  return { jobId, seekerId }
}
