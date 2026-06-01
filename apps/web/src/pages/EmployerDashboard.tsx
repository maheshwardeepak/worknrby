import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { NotionPageShell } from '../components/layout/NotionPageShell'
import { NotionSpinner } from '../components/layout/NotionSpinner'
import { NotionButton } from '../components/ui/NotionButton'
import { apiGet, apiPost } from '../lib/apiClient'
import { toast } from '../lib/toast'

interface DashboardStats {
  totalJobs: number
  activeJobs: number
  pausedJobs: number
  closedJobs: number
  totalCandidates: number
  newToday: number
  hiredThisMonth: number
  creditsRemaining: number
  freeQuotaRemaining: number
  paidCredits: number
}

interface Job {
  id: string
  title: string
  status: string
  applicationsCount: number
  createdAt: string
}

interface ChecklistItem {
  id: string
  label: string
  completed: boolean
  action?: string
  actionUrl?: string
}

interface ChecklistData {
  items: ChecklistItem[]
  progress: number
  nextAction?: { label: string; url: string }
}

export default function EmployerDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [activeJobs, setActiveJobs] = useState<Job[]>([])
  const [pausedJobs, setPausedJobs] = useState<Job[]>([])
  const [checklist, setChecklist] = useState<ChecklistData | null>(null)
  const [checklistCollapsed, setChecklistCollapsed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [greeting, setGreeting] = useState('')
  const [companyVerified, setCompanyVerified] = useState(false)

  useEffect(() => {
    setTimeBasedGreeting()
    fetchDashboardData()
  }, [])

  const setTimeBasedGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) setGreeting('Good Morning')
    else if (hour < 17) setGreeting('Good Afternoon')
    else setGreeting('Good Evening')
  }

  const fetchDashboardData = async () => {
    setLoading(true)
    try {
      let profileData: {
        verified?: boolean
        freeQuotaRemaining?: number
        paidCredits?: number
        checklistCollapsed?: boolean
      } | null = null

      profileData = await apiGet('/api/v1/employer/profile')
      setCompanyVerified(profileData.verified || false)
      setStats((prev) => ({
        ...prev!,
        freeQuotaRemaining: profileData!.freeQuotaRemaining || 0,
        paidCredits: profileData!.paidCredits || 0,
        creditsRemaining: (profileData!.freeQuotaRemaining || 0) + (profileData!.paidCredits || 0),
      }))
      setChecklistCollapsed(profileData.checklistCollapsed || false)

      const jobs: Job[] = await apiGet('/api/v1/jobs/my-jobs')
      const active = jobs.filter((j) => j.status === 'active')
      const paused = jobs.filter((j) => j.status === 'paused')
      const closed = jobs.filter((j) => j.status === 'closed')

      setActiveJobs(active)
      setPausedJobs(paused)

      const now = new Date()
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

      let newTodayCount = 0
      let totalCandidates = 0
      let hiredThisMonthCount = 0

      for (const job of jobs) {
        try {
          const apps = await apiGet<Array<{ appliedAt: string; status: string; employerActionAt?: string }>>(
            `/api/v1/applications/job/${job.id}`,
          )
          totalCandidates += apps.length
          for (const app of apps) {
            const appliedAt = new Date(app.appliedAt)
            if (appliedAt >= todayStart) newTodayCount++
            if (app.status === 'hired' && app.employerActionAt && new Date(app.employerActionAt) >= monthStart) {
              hiredThisMonthCount++
            }
          }
        } catch {
          /* skip job apps on error */
        }
      }

      setStats({
        totalJobs: jobs.length,
        activeJobs: active.length,
        pausedJobs: paused.length,
        closedJobs: closed.length,
        totalCandidates,
        newToday: newTodayCount,
        hiredThisMonth: hiredThisMonthCount,
        creditsRemaining: (profileData?.freeQuotaRemaining || 0) + (profileData?.paidCredits || 0),
        freeQuotaRemaining: profileData?.freeQuotaRemaining || 0,
        paidCredits: profileData?.paidCredits || 0,
      })

      const checklistData = await apiGet<ChecklistData>('/api/v1/employer/checklist')
      setChecklist(checklistData)
    } catch {
      toast.error('Failed to load dashboard')
    }
    setLoading(false)
  }

  const handleToggleChecklist = async () => {
    const newState = !checklistCollapsed
    setChecklistCollapsed(newState)
    try {
      await apiPost('/api/v1/employer/checklist/collapse', { collapsed: newState })
    } catch {
      toast.error('Failed to save checklist preference')
    }
  }

  const totalCredits = (stats?.freeQuotaRemaining || 0) + (stats?.paidCredits || 0)
  const maxCreditsDisplay = Math.max(totalCredits, 10) // For progress bar visualization
  const creditPercentage = maxCreditsDisplay > 0 ? (totalCredits / maxCreditsDisplay) * 100 : 0
  const isZeroCredits = totalCredits === 0

  if (loading) {
    return (
      <NotionPageShell title="Dashboard">
        <NotionSpinner label="Loading dashboard…" />
      </NotionPageShell>
    )
  }

  return (
    <NotionPageShell
      title={`${greeting}!`}
      description="Here's your hiring overview"
      action={
        <Link to="/post-job">
          <NotionButton className="gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Post New Job
          </NotionButton>
        </Link>
      }
    >
      {companyVerified && (
        <span className="inline-flex items-center gap-1 mb-6 px-2 py-1 bg-[rgba(55,53,47,0.08)] text-[#37352f] rounded text-xs font-medium">
          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
          Company Verified
        </span>
      )}

      {/* Credit Bar */}
      <div className="notion-page-card p-5 mb-6">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-sm text-gray-500">Available Credits</p>
            <p className="text-2xl font-bold text-gray-900">{totalCredits}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-400">Free: {stats?.freeQuotaRemaining || 0}</p>
            <p className="text-xs text-gray-400">Paid: {stats?.paidCredits || 0}</p>
          </div>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
          <div
            className={`h-3 rounded-full transition-all ${isZeroCredits ? 'bg-red-500' : creditPercentage > 50 ? 'bg-green-500' : creditPercentage > 25 ? 'bg-yellow-500' : 'bg-orange-500'}`}
            style={{ width: `${Math.min(creditPercentage, 100)}%` }}
          ></div>
        </div>
        {isZeroCredits && (
          <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl">
            <p className="text-sm text-red-700 font-medium">⚠ You have no credits remaining. Add credits to unlock candidates.</p>
          </div>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="notion-page-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-gray-500">Active Jobs</span>
            <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <p className="text-2xl font-bold text-green-600">{stats?.activeJobs || 0}</p>
        </div>

        <div className="notion-page-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-gray-500">Total Candidates</span>
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
          </div>
          <p className="text-2xl font-bold text-blue-600">{stats?.totalCandidates || 0}</p>
        </div>

        <div className="notion-page-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-gray-500">New Today</span>
            <div className="w-10 h-10 bg-[rgba(55,53,47,0.08)] rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-[#37352f]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <p className="text-2xl font-bold text-[#37352f]">{stats?.newToday || 0}</p>
        </div>

        <div className="notion-page-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-gray-500">Hired This Month</span>
            <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
              </svg>
            </div>
          </div>
          <p className="text-2xl font-bold text-green-600">{stats?.hiredThisMonth || 0}</p>
        </div>
      </div>

      {/* Hiring Checklist */}
      {checklist && checklist.items.length > 0 && (
        <div className="notion-page-card mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold">Hiring Checklist</h2>
              <p className="text-sm text-gray-500">{checklist.progress}% complete</p>
            </div>
            <button onClick={handleToggleChecklist} className="p-2 hover:bg-gray-100 rounded-lg transition">
              <svg className={`w-5 h-5 text-gray-500 transition-transform ${checklistCollapsed ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>

          {!checklistCollapsed && (
            <>
              <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
                <div className="h-2 bg-[#37352f] rounded-full transition-all" style={{ width: `${checklist.progress}%` }}></div>
              </div>

              <div className="space-y-2">
                {checklist.items.map((item) => (
                  <div key={item.id} className={`flex items-center gap-3 p-3 rounded-lg ${item.completed ? 'bg-green-50' : 'bg-gray-50'}`}>
                    {item.completed ? (
                      <svg className="w-5 h-5 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : (
                      <div className="w-5 h-5 border-2 border-gray-300 rounded-full flex-shrink-0"></div>
                    )}
                    <span className={`text-sm flex-1 ${item.completed ? 'text-green-700 line-through' : 'text-gray-700'}`}>{item.label}</span>
                    {!item.completed && item.action && item.actionUrl && (
                      <Link to={item.actionUrl} className="text-xs text-[#37352f] hover:text-[#37352f] font-medium whitespace-nowrap">
                        {item.action} →
                      </Link>
                    )}
                  </div>
                ))}
              </div>

              {checklist.nextAction && (
                <div className="mt-4 pt-4 border-t">
                  <Link to={checklist.nextAction.url} className="block w-full py-3 bg-[#37352f] text-white rounded-xl font-medium text-center hover:bg-[#2f2d28] transition">
                    {checklist.nextAction.label} →
                  </Link>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Active Jobs */}
      <div className="notion-page-card mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Active Jobs</h2>
          <Link to="/my-jobs" className="text-sm text-[#37352f] hover:text-[#37352f] font-medium">View All →</Link>
        </div>

        {activeJobs.length === 0 ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <h3 className="text-gray-900 font-medium mb-1">No active jobs</h3>
            <p className="text-gray-500 text-sm mb-4">Post your first job to start hiring</p>
            <Link to="/post-job" className="inline-block px-4 py-2 bg-[#37352f] text-white rounded-xl text-sm font-medium hover:bg-[#2f2d28] transition">
              Post New Job
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {activeJobs.map((job) => (
              <Link key={job.id} to={`/my-jobs/${job.id}/applicants`} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition">
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-gray-900 truncate">{job.title}</h3>
                  <p className="text-sm text-gray-500">Posted {new Date(job.createdAt).toLocaleDateString('en-IN')}</p>
                </div>
                <div className="flex items-center gap-3 ml-4">
                  <span className="px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">Active</span>
                  <span className="text-sm text-gray-500">{job.applicationsCount || 0} applicants</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Paused Jobs Section */}
      {pausedJobs.length > 0 && (
        <div className="notion-page-card mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Paused Jobs</h2>
          </div>
          <div className="space-y-3">
            {pausedJobs.map((job) => (
              <div key={job.id} className="flex items-center justify-between p-4 bg-yellow-50 rounded-xl opacity-70">
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-gray-700 truncate">{job.title}</h3>
                  <p className="text-sm text-gray-500">Posted {new Date(job.createdAt).toLocaleDateString('en-IN')}</p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700">Paused</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </NotionPageShell>
  )
}