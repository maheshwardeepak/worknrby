import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { NotionPageShell } from '../components/layout/NotionPageShell'
import { NotionSpinner } from '../components/layout/NotionSpinner'
import { NotionButton } from '../components/ui/NotionButton'
import { apiFetch, apiDelete } from '../lib/apiClient'
import { toast } from '../lib/toast'

interface SavedJob {
  id: string
  jobId: string
  savedAt: string
  job: {
    id: string
    title: string
    category: { name: string }
    location: { areaName?: string }
    employer: { 
      companyName: string
      user: { phone: string }
    }
    salaryMin: number
    salaryMax: number
    experienceRequired: string
    skills: Array<{ skill: { id: string; name: string } }>
    distanceMeters?: number
    publishedAt: string
    status: string
  } | null
}

const experienceLabels: Record<string, string> = {
  fresher: 'Fresher',
  one_to_two: '1-2 Yrs',
  two_to_five: '2-5 Yrs',
  any: 'Any',
}

export default function SavedJobsPage() {
  const navigate = useNavigate()
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchSavedJobs()
  }, [])

  const fetchSavedJobs = async () => {
    setLoading(true)
    try {
      const data = await apiFetch<SavedJob[]>('/api/v1/jobs/saved')
      setSavedJobs(data)
    } catch {
      toast.error('Failed to load saved jobs')
    } finally {
      setLoading(false)
    }
  }

  const handleUnsave = async (jobId: string, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    try {
      await apiDelete(`/api/v1/jobs/${jobId}/save`)
      setSavedJobs((prev) => prev.filter((s) => s.jobId !== jobId))
    } catch {
      toast.error('Failed to remove saved job')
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

  if (loading) {
    return (
      <NotionPageShell title="Saved Jobs">
        <NotionSpinner label="Loading saved jobs…" />
      </NotionPageShell>
    )
  }

  return (
    <NotionPageShell title="Saved Jobs" description="Jobs you bookmarked for later">

      {savedJobs.length === 0 ? (
        <div className="text-center py-12">
          <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-900 mb-1">No saved jobs</h3>
          <p className="text-gray-500 mb-4">Save jobs you're interested in to view them later</p>
          <NotionButton onClick={() => navigate('/jobs')}>Browse Jobs</NotionButton>
        </div>
      ) : (
        <div className="space-y-4">
          {savedJobs.map((saved) => {
            const isClosed = saved.job && (saved.job.status === 'closed' || saved.job.status === 'paused')
            const isDeleted = !saved.job

            if (isDeleted || isClosed) {
              // Greyed out footprint for closed/deleted jobs
              return (
                <div
                  key={saved.id}
                  className="bg-gray-50 rounded-2xl border border-gray-200 p-5 opacity-60"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-500 line-through">
                        {saved.job?.title || 'Job no longer available'}
                      </h3>
                      <p className="text-sm text-gray-400">{saved.job?.employer.companyName || 'Unknown Company'}</p>
                      <p className="text-xs text-gray-400 mt-2">This job is no longer available</p>
                    </div>
                    <button
                      onClick={(e) => handleUnsave(saved.jobId, e)}
                      className="p-2 hover:bg-gray-200 rounded-full transition text-gray-400"
                      title="Remove"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>
              )
            }

            // Active saved job - tappable
            return (
              <Link
                key={saved.id}
                to={`/jobs/${saved.job!.id}`}
                className="block notion-page-card p-5 hover:shadow-md transition group border border-gray-100"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 group-hover:text-[#37352f] transition">
                      {saved.job!.title}
                    </h3>
                    <p className="text-sm text-gray-500">{saved.job!.employer.companyName}</p>
                  </div>
                  <button
                    onClick={(e) => handleUnsave(saved.jobId, e)}
                    className="p-2 hover:bg-gray-100 rounded-full transition text-[#37352f]"
                    title="Remove from saved"
                  >
                    <svg className="w-5 h-5 fill-current" fill="currentColor" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                    </svg>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 mb-3">
                  <span className="px-2 py-1 bg-gray-100 rounded-lg text-xs font-medium">
                    {formatSalary(saved.job!.salaryMin, saved.job!.salaryMax)}
                  </span>
                  <span className="px-2 py-1 bg-gray-100 rounded-lg text-xs font-medium">
                    {experienceLabels[saved.job!.experienceRequired] || saved.job!.experienceRequired}
                  </span>
                  {saved.job!.location.areaName && (
                    <span className="px-2 py-1 bg-gray-100 rounded-lg text-xs font-medium">
                      {saved.job!.location.areaName}
                    </span>
                  )}
                  {saved.job!.distanceMeters !== undefined && (
                    <span className="px-2 py-1 bg-gray-100 rounded-lg text-xs font-medium">
                      {formatDistance(saved.job!.distanceMeters)}
                    </span>
                  )}
                </div>

                {saved.job!.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {saved.job!.skills.slice(0, 4).map((s) => (
                      <span key={s.skill.id} className="px-2 py-0.5 bg-[rgba(55,53,47,0.06)] text-[#37352f] rounded text-xs">
                        {s.skill.name}
                      </span>
                    ))}
                    {saved.job!.skills.length > 4 && (
                      <span className="text-xs text-gray-400">+{saved.job!.skills.length - 4} more</span>
                    )}
                  </div>
                )}

                <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-xs text-gray-400">
                    Saved {new Date(saved.savedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </span>
                  <span className="text-sm text-[#37352f] font-medium">View & Apply →</span>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </NotionPageShell>
  )
}