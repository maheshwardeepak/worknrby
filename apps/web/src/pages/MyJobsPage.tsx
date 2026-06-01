import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { parseApiMessage, toast } from '../lib/toast'
import { apiGet, apiFetch, ApiError } from '../lib/apiClient'

interface Job {
  id: string
  title: string
  status: string
  salaryMin: number
  salaryMax: number
  areaName: string | null
  category: { name: string }
  skills: { skill: { name: string } }[]
  createdAt: string
  publishedAt?: string
  lastActivatedAt?: string
  closedAt?: string
  pausedReason?: string
  autoCloseAt?: string
  autoPauseAt?: string
  repostCooldownUntil?: string
  repostBlocked?: boolean
  repostBlockReason?: string
  _count?: { applications: number }
  newToday?: number
}

type TabType = 'active' | 'paused' | 'closed'

export default function MyJobsPage() {
  const navigate = useNavigate()
  const [jobs, setJobs] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<TabType>('active')
  const [repostCooldowns, setRepostCooldowns] = useState<Record<string, number>>({})

  useEffect(() => {
    fetchJobs()
  }, [])

  // Update cooldown timers every second
  useEffect(() => {
    const interval = setInterval(() => {
      setRepostCooldowns((prev) => {
        const updated: Record<string, number> = {}
        let changed = false
        for (const [jobId, remaining] of Object.entries(prev)) {
          if (remaining > 0) {
            updated[jobId] = remaining - 1
            changed = true
          }
        }
        return changed ? updated : prev
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  const fetchJobs = async () => {
    setLoading(true)
    try {
      const data = await apiGet<Job[]>('/api/v1/jobs/my-jobs')
      setJobs(data)

      const cooldowns: Record<string, number> = {}
      const now = Date.now()
      for (const job of data) {
        if (job.repostCooldownUntil) {
          const cooldownEnd = new Date(job.repostCooldownUntil).getTime()
          const remaining = Math.max(0, Math.ceil((cooldownEnd - now) / 1000))
          if (remaining > 0) {
            cooldowns[job.id] = remaining
          }
        }
      }
      setRepostCooldowns(cooldowns)
    } catch {
      toast.error('Failed to load jobs')
    }
    setLoading(false)
  }

  const handleAction = async (action: string, jobId: string) => {
    try {
      let url = ''
      let method = 'PATCH'
      let body: Record<string, string> | undefined

      switch (action) {
        case 'pause':
          url = '/api/v1/jobs/pause'
          body = { jobId }
          break
        case 'activate':
          url = `/api/v1/jobs/activate/${jobId}`
          break
        case 'close':
          url = '/api/v1/jobs/close'
          body = { jobId }
          break
        case 'keep_active':
          url = '/api/v1/jobs/keep-active'
          body = { jobId }
          break
        case 'repost':
          url = `/api/v1/jobs/repost/${jobId}`
          method = 'POST'
          break
      }

      await apiFetch(url, {
        method,
        body: body ? JSON.stringify(body) : undefined,
      })
      fetchJobs()
    } catch (e) {
      if (e instanceof ApiError) {
        toast.error(parseApiMessage(e.body as object, e.message))
      } else {
        toast.error('Network error')
      }
    }
  }

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    if (mins > 0) return `${mins}m ${secs}s`
    return `${secs}s`
  }

  const getFilteredJobs = () => {
    return jobs.filter((job) => job.status === activeTab)
  }

  const getTabCounts = () => {
    return {
      active: jobs.filter((j) => j.status === 'active').length,
      paused: jobs.filter((j) => j.status === 'paused').length,
      closed: jobs.filter((j) => j.status === 'closed').length,
    }
  }

  const tabCounts = getTabCounts()
  const filteredJobs = getFilteredJobs()

  const getPauseReasonLabel = (reason?: string) => {
    switch (reason) {
      case 'employer_paused': return 'Paused by you'
      case 'no_credits': return 'No credits'
      case 'admin_action': return 'Admin'
      case 'auto_paused': return 'Auto-paused'
      default: return reason || 'Unknown'
    }
  }

  const getExpiryProgress = (createdAt: string) => {
    const created = new Date(createdAt).getTime()
    const now = Date.now()
    const expiryDays = 30
    const totalMs = expiryDays * 24 * 60 * 60 * 1000
    const elapsed = now - created
    const progress = Math.min(100, (elapsed / totalMs) * 100)
    return progress
  }

  const getAutoCloseCountdown = (autoCloseAt?: string) => {
    if (!autoCloseAt) return null
    const end = new Date(autoCloseAt).getTime()
    const now = Date.now()
    const remaining = Math.max(0, end - now)
    if (remaining === 0) return null
    const days = Math.floor(remaining / (24 * 60 * 60 * 1000))
    const hours = Math.floor((remaining % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000))
    return `${days}d ${hours}h until auto-close`
  }

  const getActiveDuration = (createdAt: string, closedAt?: string) => {
    const start = new Date(createdAt).getTime()
    const end = closedAt ? new Date(closedAt).getTime() : Date.now()
    const diffMs = end - start
    const days = Math.floor(diffMs / (24 * 60 * 60 * 1000))
    if (days === 0) return 'Less than a day'
    if (days === 1) return '1 day'
    return `${days} days`
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 pb-20">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Jobs</h1>
          <p className="text-gray-500 mt-1">Manage your job postings</p>
        </div>
        <Link to="/post-job" className="px-4 py-2 bg-[#37352f] text-white rounded-xl font-medium hover:bg-[#2f2d28] transition">+ Post New Job</Link>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-gray-200">
        {(['active', 'paused', 'closed'] as TabType[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 font-medium text-sm capitalize transition relative ${
              activeTab === tab
                ? 'text-[#37352f] border-b-2 border-[#37352f]'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab}
            <span className={`ml-2 px-2 py-0.5 rounded-full text-xs ${
              activeTab === tab ? 'bg-[rgba(55,53,47,0.08)] text-[#37352f]' : 'bg-gray-100 text-gray-500'
            }`}>
              {tabCounts[tab]}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="notion-page-card animate-pulse">
              <div className="h-6 bg-gray-200 rounded w-3/4 mb-3"></div>
              <div className="h-4 bg-gray-200 rounded w-1/2"></div>
            </div>
          ))}
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="notion-page-card p-12 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-1">No {activeTab} jobs</h3>
          <p className="text-gray-500 mb-4">
            {activeTab === 'active' ? 'Post your first job to start hiring' : activeTab === 'paused' ? 'No paused jobs' : 'No closed jobs'}
          </p>
          {activeTab === 'active' && (
            <Link to="/post-job" className="inline-block px-6 py-2 bg-[#37352f] text-white rounded-xl font-medium hover:bg-[#2f2d28] transition">Post a Job</Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredJobs.map((job) => (
            <div key={job.id} className="notion-page-card border border-transparent hover:border-[rgba(55,53,47,0.09)] transition">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">{job.title}</h3>
                      <p className="text-[#37352f] font-medium mt-1">
                        ₹{job.salaryMin.toLocaleString('en-IN')} - ₹{job.salaryMax.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${
                      job.status === 'active' ? 'bg-green-100 text-green-700' :
                      job.status === 'paused' ? 'bg-yellow-100 text-yellow-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>{job.status}</span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-gray-500">
                    <span>{job.category.name}</span>
                    {job.areaName && <span>• {job.areaName}</span>}
                    <span>• Posted {new Date(job.createdAt).toLocaleDateString('en-IN')}</span>
                  </div>

                  {/* Active Job Stats */}
                  {job.status === 'active' && (
                    <div className="mt-3 flex flex-wrap gap-4 text-sm">
                      <div className="flex items-center text-gray-600">
                        <svg className="w-4 h-4 mr-1 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                        {job._count?.applications || 0} candidates
                      </div>
                      {job.newToday !== undefined && job.newToday > 0 && (
                        <div className="flex items-center text-green-600">
                          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          {job.newToday} new today
                        </div>
                      )}
                    </div>
                  )}

                  {/* Expiry Progress for Active Jobs */}
                  {job.status === 'active' && (
                    <div className="mt-3">
                      <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
                        <span>Expiry progress</span>
                        <span>{Math.round(getExpiryProgress(job.createdAt))}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-1.5">
                        <div
                          className={`h-1.5 rounded-full transition-all ${
                            getExpiryProgress(job.createdAt) > 80 ? 'bg-red-500' :
                            getExpiryProgress(job.createdAt) > 50 ? 'bg-yellow-500' : 'bg-green-500'
                          }`}
                          style={{ width: `${getExpiryProgress(job.createdAt)}%` }}
                        ></div>
                      </div>
                    </div>
                  )}

                  {/* Pause Reason for Paused Jobs */}
                  {job.status === 'paused' && (
                    <div className="mt-3">
                      <p className="text-sm text-yellow-700">
                        <span className="font-medium">Reason:</span> {getPauseReasonLabel(job.pausedReason)}
                      </p>
                      {job.autoCloseAt && (
                        <p className="text-xs text-gray-500 mt-1">
                          ⏰ {getAutoCloseCountdown(job.autoCloseAt)}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Closed Job Info */}
                  {job.status === 'closed' && (
                    <div className="mt-3">
                      <p className="text-sm text-gray-500">
                        <span className="font-medium">Active duration:</span> {getActiveDuration(job.createdAt, job.closedAt)}
                      </p>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col gap-2 min-w-[120px]">
                  {job.status === 'active' && (
                    <>
                      <Link
                        to={`/my-jobs/${job.id}/applicants`}
                        className="px-3 py-2 bg-[rgba(55,53,47,0.06)] text-[#37352f] rounded-lg text-sm font-medium hover:bg-[rgba(55,53,47,0.08)] transition text-center"
                      >
                        View Candidates
                      </Link>
                      <button
                        onClick={() => handleAction('keep_active', job.id)}
                        className="px-3 py-2 bg-[rgba(55,53,47,0.06)] text-[#37352f] rounded-lg text-sm font-medium hover:bg-[rgba(55,53,47,0.1)] transition"
                      >
                        Keep Active
                      </button>
                      <button
                        onClick={() => handleAction('pause', job.id)}
                        className="px-3 py-2 bg-yellow-50 text-yellow-700 rounded-lg text-sm font-medium hover:bg-yellow-100 transition"
                      >
                        Pause
                      </button>
                      <button
                        onClick={() => handleAction('close', job.id)}
                        className="px-3 py-2 bg-red-50 text-red-700 rounded-lg text-sm font-medium hover:bg-red-100 transition"
                      >
                        Close
                      </button>
                    </>
                  )}

                  {job.status === 'paused' && (
                    <>
                      <button
                        onClick={() => handleAction('activate', job.id)}
                        className="px-3 py-2 bg-green-50 text-green-700 rounded-lg text-sm font-medium hover:bg-green-100 transition"
                      >
                        Play / Activate
                      </button>
                      <button
                        onClick={() => handleAction('close', job.id)}
                        className="px-3 py-2 bg-red-50 text-red-700 rounded-lg text-sm font-medium hover:bg-red-100 transition"
                      >
                        Close
                      </button>
                    </>
                  )}

                  {job.status === 'closed' && (
                    <>
                      <button
                        onClick={() => navigate(`/post-job?edit=${job.id}`)}
                        className="px-3 py-2 bg-[rgba(55,53,47,0.06)] text-[#37352f] rounded-lg text-sm font-medium hover:bg-[rgba(55,53,47,0.08)] transition"
                      >
                        Repost with Changes
                      </button>
                      {repostCooldowns[job.id] ? (
                        <button
                          disabled
                          className="px-3 py-2 bg-gray-100 text-gray-400 rounded-lg text-sm font-medium cursor-not-allowed relative group"
                        >
                          Repost
                          <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-gray-800 text-white text-xs rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition pointer-events-none">
                            Available in {formatDuration(repostCooldowns[job.id])}
                          </span>
                        </button>
                      ) : (
                        <button
                          onClick={() => handleAction('repost', job.id)}
                          className="px-3 py-2 bg-gray-50 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-100 transition"
                        >
                          Quick Repost
                        </button>
                      )}
                      {job.repostBlocked && (
                        <p className="text-xs text-red-600">
                          Repost blocked: {job.repostBlockReason || 'admin review'}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
