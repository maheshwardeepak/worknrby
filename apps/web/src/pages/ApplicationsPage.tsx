import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { NotionPageShell } from '../components/layout/NotionPageShell'
import { NotionSpinner } from '../components/layout/NotionSpinner'
import { NotionButton } from '../components/ui/NotionButton'
import { ApiError, apiGet, apiPost, readAuth } from '../lib/apiClient'
import { toast } from '../lib/toast'

interface Application {
  id: string
  status: string
  matchScore: number
  distanceMeters: number
  salaryMatch: string
  appliedAt: string
  unlockedAt?: string | null
  job: {
    id: string
    title: string
    salaryMin: number
    salaryMax: number
    areaName: string | null
    status: string
    category: { name: string }
    employer: { companyName?: string; user: { phone: string } }
  }
}

interface QueuedApplyItem {
  id: string
  jobId: string
  queuedAt: string
  status: 'pending' | 'failed' | 'synced' | 'skipped'
  message?: string
}

const getSeekerStatus = (app: Application): string => {
  if (app.job.status === 'closed') return 'job_closed'
  if (app.unlockedAt) return 'employer_interested'
  switch (app.status) {
    case 'applied':
      return 'Applied'
    case 'hired':
      return 'Hired'
    case 'unlocked':
      return 'Employer interested'
    case 'job_closed':
      return 'Job closed'
    default:
      return 'Applied'
  }
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'Applied':
      return 'bg-[rgba(55,53,47,0.08)] text-[#37352f]'
    case 'Employer interested':
      return 'bg-[rgba(55,53,47,0.08)] text-[#37352f]'
    case 'Hired':
      return 'bg-green-100 text-green-700'
    case 'Job closed':
      return 'bg-gray-100 text-gray-600'
    default:
      return 'bg-gray-100 text-gray-700'
  }
}

export default function ApplicationsPage() {
  const navigate = useNavigate()
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [queueItems, setQueueItems] = useState<QueuedApplyItem[]>([])
  const [syncingQueue, setSyncingQueue] = useState(false)
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true)

  const readQueue = (): QueuedApplyItem[] => {
    try {
      return JSON.parse(localStorage.getItem('applications_queue_v1') || '[]') as QueuedApplyItem[]
    } catch {
      return []
    }
  }

  const writeQueue = (items: QueuedApplyItem[]) => {
    localStorage.setItem('applications_queue_v1', JSON.stringify(items))
    setQueueItems(items)
  }

  useEffect(() => {
    void fetchApplications()
    setQueueItems(readQueue())
    const onOnline = () => {
      setIsOnline(true)
      void retryFailedQueuedApplications()
    }
    const onOffline = () => setIsOnline(false)
    const onStorage = () => setQueueItems(readQueue())
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const fetchApplications = async () => {
    setLoading(true)
    try {
      const data = await apiGet<Application[]>('/api/v1/applications/my-applications')
      setApplications(data.filter((app) => app.status !== 'viewed' && app.status !== 'rejected'))
    } catch {
      toast.error('Failed to load applications')
    }
    setLoading(false)
  }

  const formatSalary = (min: number, max: number) => {
    const formatNum = (n: number) => {
      if (n >= 100000) return `${(n / 100000).toFixed(1)}L`
      if (n >= 1000) return `${n / 1000}k`
      return n.toString()
    }
    return `₹${formatNum(min)} - ₹${formatNum(max)}`
  }

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

  const formatDistance = (meters: number) => {
    if (meters < 1000) return `${Math.round(meters)}m`
    return `${(meters / 1000).toFixed(1)}km`
  }

  const handleCardClick = (app: Application) => {
    const seekerStatus = getSeekerStatus(app)
    if (seekerStatus === 'Job closed') {
      navigate(`/jobs/${app.job.id}?readonly=true`)
    } else {
      navigate(`/jobs/${app.job.id}`)
    }
  }

  const retryFailedQueuedApplications = async () => {
    if (!navigator.onLine || !readAuth().accessToken) return
    setSyncingQueue(true)
    try {
      const retriable = readQueue().map((item) =>
        item.status === 'failed' ? { ...item, status: 'pending' as const, message: 'Retrying...' } : item,
      )
      const updated: QueuedApplyItem[] = []
      for (const item of retriable) {
        if (item.status !== 'pending') {
          updated.push(item)
          continue
        }
        try {
          await apiPost('/api/v1/applications', { jobId: item.jobId })
          updated.push({ ...item, status: 'synced', message: 'Application synced successfully.' })
        } catch (e) {
          const message = e instanceof ApiError ? e.message : 'Failed to sync application'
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
      await fetchApplications()
    } finally {
      setSyncingQueue(false)
    }
  }

  return (
    <NotionPageShell title="My Applications" description="Track your job application status" width="4xl">
      {queueItems.length > 0 && (
        <div className={`rounded-lg border p-4 mb-6 ${!isOnline ? 'bg-amber-50 border-amber-200' : 'bg-[rgba(55,53,47,0.04)] border-[rgba(55,53,47,0.09)]'}`}>
          <div className="flex items-center justify-between gap-3 mb-2">
            <p className={`text-sm font-medium ${!isOnline ? 'text-amber-800' : 'text-[#37352f]'}`}>
              Queued applications: {queueItems.filter((x) => x.status === 'pending').length} pending,{' '}
              {queueItems.filter((x) => x.status === 'failed').length} failed,{' '}
              {queueItems.filter((x) => x.status === 'synced').length} synced.
            </p>
            <NotionButton
              variant="secondary"
              size="sm"
              onClick={() => void retryFailedQueuedApplications()}
              disabled={!isOnline || syncingQueue}
            >
              {syncingQueue ? 'Retrying...' : 'Retry failed'}
            </NotionButton>
          </div>
          {queueItems
            .filter((x) => x.status === 'failed')
            .slice(0, 3)
            .map((item) => (
              <p key={item.id} className="text-xs text-red-700 mb-1">
                Job `{item.jobId}`: {item.message || 'Sync failed'}
              </p>
            ))}
          {!isOnline ? (
            <p className="text-xs text-amber-700 mt-1">Reconnect internet to sync queued applications.</p>
          ) : null}
        </div>
      )}

      {loading ? (
        <NotionSpinner label="Loading applications…" />
      ) : applications.length === 0 ? (
        <div className="notion-page-card p-12 text-center">
          <div className="w-16 h-16 bg-[rgba(55,53,47,0.06)] rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-[rgba(55,53,47,0.35)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-[#37352f] mb-1">No applications yet</h3>
          <p className="text-[rgba(55,53,47,0.55)] mb-4">Start applying to jobs to track your progress</p>
          <NotionButton onClick={() => navigate('/jobs')}>Browse Jobs</NotionButton>
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => {
            const seekerStatus = getSeekerStatus(app)
            const isClosed = seekerStatus === 'Job closed'

            return (
              <div
                key={app.id}
                onClick={() => handleCardClick(app)}
                className={`notion-page-card border border-transparent transition cursor-pointer ${
                  isClosed ? 'opacity-70 hover:border-[rgba(55,53,47,0.09)]' : 'hover:border-[rgba(55,53,47,0.16)]'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className={`text-lg font-semibold ${isClosed ? 'text-[rgba(55,53,47,0.45)]' : 'text-[#37352f]'}`}>
                          {app.job.title}
                        </h3>
                        <p className="text-[#37352f] font-medium mt-1">{formatSalary(app.job.salaryMin, app.job.salaryMax)}</p>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${getStatusColor(seekerStatus)}`}>
                        {seekerStatus}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-[rgba(55,53,47,0.55)]">
                      <span>{app.job.employer.companyName || 'Company'}</span>
                      {app.job.areaName && <span>• {app.job.areaName}</span>}
                      <span>• Applied on {formatDate(app.appliedAt)}</span>
                      {app.matchScore > 0 && <span>• {Math.round(app.matchScore)}% match</span>}
                      {app.distanceMeters > 0 && <span>• {formatDistance(app.distanceMeters)} away</span>}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </NotionPageShell>
  )
}
