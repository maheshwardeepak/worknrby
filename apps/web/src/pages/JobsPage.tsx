import { useState, useEffect, useCallback, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { NotionPageShell } from '../components/layout/NotionPageShell'
import { NotionSpinner } from '../components/layout/NotionSpinner'
import { NotionButton } from '../components/ui/NotionButton'
import { ApiError, apiDelete, apiFetch, apiFetchPublic, apiGet, apiPost, readAuth } from '../lib/apiClient'
import { parseApiMessage, toast } from '../lib/toast'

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
  genderPreference: string
  skills: Array<{ skill: { id: string; name: string } }>
  distanceMeters?: number
  createdAt: string
  publishedAt: string
  matchScore: number
  freshnessBadge: string
  salaryRemark: string | null
  employerVerified: boolean
  employerResponseBadge: string | null
  autoCloseAt?: string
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
  one_to_two: '1-2 Yrs',
  two_to_five: '2-5 Yrs',
  any: 'Any',
}

// Match badge color based on score
const getMatchBadgeColor = (score: number): string => {
  if (score >= 80) return 'bg-green-100 text-green-700 border-green-200'
  if (score >= 60) return 'bg-[rgba(55,53,47,0.08)] text-[#37352f] border-blue-200'
  if (score >= 50) return 'bg-yellow-100 text-yellow-700 border-yellow-200'
  return 'bg-gray-100 text-gray-600 border-gray-200'
}

// Freshness badge color
const getFreshnessBadgeColor = (badge: string): string => {
  switch (badge) {
    case 'New':
    case 'Posted today':
      return 'bg-[rgba(55,53,47,0.08)] text-[#37352f]'
    case 'Posted yesterday':
      return 'bg-[rgba(55,53,47,0.08)] text-[#37352f]'
    case 'Expiring soon':
      return 'bg-orange-100 text-orange-700'
    case 'Paused':
      return 'bg-gray-100 text-gray-600'
    case 'Closed':
      return 'bg-red-100 text-red-600'
    default:
      return 'bg-gray-100 text-gray-600'
  }
}

export default function JobsPage() {
  const navigate = useNavigate()
  const [jobs, setJobs] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const [offlineNotice, setOfflineNotice] = useState<string>('')
  const [applyQueue, setApplyQueue] = useState<QueuedApplyItem[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [filters, setFilters] = useState({
    search: '',
    categoryId: '',
    minSalary: '',
    maxSalary: '',
    city: '',
    radiusKm: '4',
    experienceRequired: '',
    sortBy: 'match_score',
  })
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([])
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [savedJobs, setSavedJobs] = useState<Set<string>>(new Set())
  const observerRef = useRef<IntersectionObserver | null>(null)
  const APPLY_QUEUE_KEY = 'applications_queue_v1'

  const readQueue = useCallback((): QueuedApplyItem[] => {
    try {
      return JSON.parse(localStorage.getItem(APPLY_QUEUE_KEY) || '[]') as QueuedApplyItem[]
    } catch {
      return []
    }
  }, [])

  const writeQueue = useCallback((items: QueuedApplyItem[]) => {
    localStorage.setItem(APPLY_QUEUE_KEY, JSON.stringify(items))
    setApplyQueue(items)
  }, [])

  const syncApplyQueue = useCallback(async () => {
    if (!navigator.onLine) return
    const auth = readAuth()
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
        await apiPost('/api/v1/applications', { jobId: item.jobId })
        updated.push({ ...item, status: 'synced', message: 'Application synced successfully.' })
        setJobs((prev) => prev.filter((j) => j.id !== item.jobId))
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
  }, [readQueue, writeQueue])

  const getCacheKey = useCallback(
    () =>
      `jobs_cache_v1:${JSON.stringify({
        categoryId: filters.categoryId,
        minSalary: filters.minSalary,
        maxSalary: filters.maxSalary,
        experienceRequired: filters.experienceRequired,
        sortBy: filters.sortBy,
        radiusKm: filters.radiusKm,
        userLocation,
      })}`,
    [filters.categoryId, filters.minSalary, filters.maxSalary, filters.experienceRequired, filters.sortBy, filters.radiusKm, userLocation],
  )

  useEffect(() => {
    setApplyQueue(readQueue())
    const onOnline = () => {
      setIsOnline(true)
      setOfflineNotice('')
      void syncApplyQueue()
    }
    const onOffline = () => {
      setIsOnline(false)
      setOfflineNotice('You are offline. Showing cached jobs where available.')
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [readQueue, syncApplyQueue])

  // Load saved jobs on mount
  useEffect(() => {
    fetchSavedJobs()
  }, [])

  useEffect(() => {
    fetchCategories()
  }, [])

  useEffect(() => {
    // Reset and fetch jobs when filters change
    setPage(1)
    setJobs([])
    fetchJobs(1, true)
  }, [filters.categoryId, filters.minSalary, filters.maxSalary, filters.experienceRequired, filters.sortBy])

  // Infinite scroll observer
  const lastJobElementRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (loading || loadingMore) return
      if (observerRef.current) observerRef.current.disconnect()
      
      observerRef.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasMore) {
          setPage((prev) => prev + 1)
        }
      })
      
      if (node) observerRef.current.observe(node)
    },
    [loading, loadingMore, hasMore]
  )

  useEffect(() => {
    if (page > 1) {
      fetchJobs(page, false)
    }
  }, [page])

  const fetchSavedJobs = async () => {
    try {
      if (!readAuth().accessToken) return
      const data = await apiGet<Array<{ jobId: string }>>('/api/v1/jobs/saved')
      setSavedJobs(new Set(data.map((s) => s.jobId)))
    } catch {
      /* ignore — optional for guests */
    }
  }

  const fetchCategories = async () => {
    try {
      const data = await apiFetchPublic<Array<{ id: string; name: string }>>('/api/v1/categories')
      setCategories(data)
    } catch {
      toast.error('Failed to load categories')
    }
  }

  const fetchJobs = async (pageNum: number, reset: boolean = false) => {
    if (reset) {
      setLoading(true)
    } else {
      setLoadingMore(true)
    }
    
    try {
      if (!navigator.onLine) {
        if (reset) {
          const cached = localStorage.getItem(getCacheKey())
          if (cached) {
            const parsed = JSON.parse(cached) as { data: Job[]; meta?: { totalPages?: number } }
            setJobs(parsed.data || [])
            setHasMore(false)
            setOfflineNotice('Offline mode: loaded cached jobs.')
          } else {
            setJobs([])
            setOfflineNotice('No internet connection and no cached jobs for this filter yet.')
          }
        } else {
          setOfflineNotice('No internet connection. Cannot load more jobs while offline.')
        }
        return
      }
      const params = new URLSearchParams({
        page: String(pageNum), 
        limit: '20',
        radiusKm: filters.radiusKm,
        sortBy: filters.sortBy,
      })
      
      if (filters.categoryId) params.append('categoryId', filters.categoryId)
      if (filters.minSalary) params.append('minSalary', filters.minSalary)
      if (filters.maxSalary) params.append('maxSalary', filters.maxSalary)
      if (filters.experienceRequired) params.append('experienceRequired', filters.experienceRequired)
      
      if (userLocation) {
        params.append('latitude', String(userLocation.lat))
        params.append('longitude', String(userLocation.lng))
      }

      const data = await apiFetch<{ data: Job[]; meta: { totalPages: number } }>(
        `/api/v1/jobs?${params}`,
        { redirectOn401: false },
      )
      if (reset) {
        setJobs(data.data)
        localStorage.setItem(getCacheKey(), JSON.stringify({ data: data.data, meta: data.meta, cachedAt: new Date().toISOString() }))
        setOfflineNotice('')
      } else {
        setJobs((prev) => [...prev, ...data.data])
      }
      setHasMore(pageNum < data.meta.totalPages)
    } catch {
      if (reset && !navigator.onLine) {
        /* offline handled above */
      } else {
        toast.error('Failed to load jobs')
      }
    }
    setLoading(false)
    setLoadingMore(false)
  }

  const handleRefresh = () => {
    if (!navigator.onLine) {
      setOfflineNotice('No internet connection. Pull-to-refresh is unavailable offline.')
      return
    }
    setOfflineNotice('')
    setPage(1)
    setJobs([])
    fetchJobs(1, true)
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    setJobs([])
    fetchJobs(1, true)
  }

  const handleUseCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude })
          setPage(1)
          setJobs([])
        },
        (err) => {
          console.error('Geolocation error:', err)
        },
        { enableHighAccuracy: true }
      )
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

  const toggleSaveJob = async (jobId: string, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    const auth = readAuth()
    if (!auth.accessToken) {
      navigate('/signin')
      return
    }

    const isSaved = savedJobs.has(jobId)

    try {
      if (isSaved) {
        await apiDelete(`/api/v1/jobs/${jobId}/save`)
      } else {
        await apiPost(`/api/v1/jobs/${jobId}/save`)
      }
      setSavedJobs((prev) => {
        const newSet = new Set(prev)
        if (isSaved) newSet.delete(jobId)
        else newSet.add(jobId)
        return newSet
      })
    } catch {
      toast.error('Failed to update saved jobs')
    }
  }

  const handleApply = async (jobId: string, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    const auth = readAuth()
    if (!auth.accessToken) {
      navigate('/signin')
      return
    }

    if (auth.accountType !== 'jobseeker') {
      toast.error('Only job seekers can apply for jobs')
      return
    }

    try {
      if (!navigator.onLine) {
        const queue = readQueue()
        const exists = queue.some((item) => item.jobId === jobId && (item.status === 'pending' || item.status === 'failed'))
        if (!exists) {
          const next: QueuedApplyItem[] = [
            ...queue,
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              jobId,
              queuedAt: new Date().toISOString(),
              status: 'pending',
              message: 'Queued offline. Will auto-sync when internet returns.',
            },
          ]
          writeQueue(next)
        }
        toast.success('No internet. Application queued and will sync automatically when online.')
        return
      }
      await apiPost('/api/v1/applications', { jobId })
      toast.success('Application submitted successfully!')
      setJobs((prev) => prev.filter((j) => j.id !== jobId))
    } catch (e) {
      if (e instanceof ApiError) {
        toast.error(parseApiMessage(e.body as object, e.message))
      } else {
        toast.error('Network error')
      }
    }
  }

  const retryFailedSync = async () => {
    const queue: QueuedApplyItem[] = readQueue().map((item) =>
      item.status === 'failed' ? { ...item, status: 'pending' as const, message: 'Retrying...' } : item,
    )
    writeQueue(queue)
    await syncApplyQueue()
  }

  return (
    <NotionPageShell title="Browse Jobs" description="Find opportunities near you">
      {/* Search Bar */}
      <form onSubmit={handleSearch} className="mb-6">
        <div className="notion-page-card-compact">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Search jobs..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              className="flex-1 px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
            />
            <select
              value={filters.categoryId}
              onChange={(e) => setFilters({ ...filters, categoryId: e.target.value })}
              className="px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none sm:w-48"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
            <button
              type="submit"
              className="notion-btn-primary px-6 py-3"
            >
              Search
            </button>
          </div>

          {/* Filter Toggle */}
          <div className="flex items-center justify-between mt-3 pt-3 border-t">
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className="text-sm text-[#37352f] hover:text-[#37352f] font-medium flex items-center gap-1"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
              </svg>
              Filters
            </button>
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              className="px-3 py-2 bg-[rgba(55,53,47,0.06)] text-[#37352f] rounded-lg text-sm font-medium hover:bg-[rgba(55,53,47,0.1)] transition"
            >
              📍 Use Current Location
            </button>
          </div>

          {/* Advanced Filters */}
          {showFilters && (
            <div className="flex flex-wrap gap-3 mt-3 pt-3 border-t">
              <select
                value={filters.experienceRequired}
                onChange={(e) => setFilters({ ...filters, experienceRequired: e.target.value })}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm"
              >
                <option value="">All Experience</option>
                <option value="fresher">Fresher</option>
                <option value="one_to_two">1-2 Years</option>
                <option value="two_to_five">2-5 Years</option>
                <option value="any">Any</option>
              </select>
              <input
                type="number"
                placeholder="Min Salary"
                value={filters.minSalary}
                onChange={(e) => setFilters({ ...filters, minSalary: e.target.value })}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm w-28"
              />
              <input
                type="number"
                placeholder="Max Salary"
                value={filters.maxSalary}
                onChange={(e) => setFilters({ ...filters, maxSalary: e.target.value })}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm w-28"
              />
              <select
                value={filters.sortBy}
                onChange={(e) => setFilters({ ...filters, sortBy: e.target.value })}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm"
              >
                <option value="match_score">Best Match</option>
                <option value="distance">Nearest First</option>
                <option value="salary_high">Salary: High to Low</option>
                <option value="salary_low">Salary: Low to High</option>
                <option value="newest">Newest First</option>
              </select>
              <select
                value={filters.radiusKm}
                onChange={(e) => setFilters({ ...filters, radiusKm: e.target.value })}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm"
              >
                <option value="4">Within 4km</option>
                <option value="10">Within 10km</option>
                <option value="25">Within 25km</option>
                <option value="50">Within 50km</option>
              </select>
            </div>
          )}
        </div>
      </form>

      {/* Results Info */}
      {applyQueue.length > 0 && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-[rgba(55,53,47,0.04)] border border-[rgba(55,53,47,0.09)] text-[#37352f] text-sm">
          <div className="flex items-center justify-between">
            <p>
              Offline apply queue: {applyQueue.filter((i) => i.status === 'pending').length} pending, {applyQueue.filter((i) => i.status === 'failed').length} failed, {applyQueue.filter((i) => i.status === 'synced').length} synced, {applyQueue.filter((i) => i.status === 'skipped').length} skipped.
            </p>
            <button
              type="button"
              onClick={() => void retryFailedSync()}
              className="px-3 py-1.5 rounded-lg text-xs bg-[rgba(55,53,47,0.08)] text-[#37352f] hover:bg-[rgba(55,53,47,0.12)]"
            >
              Retry failed
            </button>
          </div>
        </div>
      )}
      {!isOnline && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
          {offlineNotice || 'You are offline. Showing cached jobs where available.'}
        </div>
      )}
      {isOnline && offlineNotice ? (
        <div className="mb-4 px-4 py-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-sm">
          {offlineNotice}
        </div>
      ) : null}
      {!loading && jobs.length > 0 && (
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm text-gray-500">
            Showing {jobs.length} jobs within {filters.radiusKm}km
          </p>
          <button
            type="button"
            onClick={handleRefresh}
            className="px-3 py-1.5 rounded-lg text-sm bg-gray-100 text-gray-700 hover:bg-gray-200"
          >
            Refresh jobs
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <NotionSpinner label="Loading jobs…" />
      ) : jobs.length === 0 ? (
        <div className="text-center py-12">
          <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-900 mb-1">No jobs found</h3>
          <p className="text-gray-500">Try adjusting your filters or search criteria</p>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {jobs.map((job, index) => {
              const isLast = index === jobs.length - 1
              return (
                <div
                  key={job.id}
                  ref={isLast ? lastJobElementRef : null}
                  className="block"
                >
                  <Link
                    to={`/jobs/${job.id}`}
                    className="notion-page-card p-5 hover:shadow-md transition group border border-gray-100"
                  >
                    {/* Top Row: Match Badge, Title, Distance */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          {job.matchScore > 0 && (
                            <span className={`px-2 py-1 rounded-full text-xs font-semibold border ${getMatchBadgeColor(job.matchScore)}`}>
                              {job.matchScore}% Match
                            </span>
                          )}
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getFreshnessBadgeColor(job.freshnessBadge)}`}>
                            {job.freshnessBadge}
                          </span>
                        </div>
                        <h3 className="font-semibold text-gray-900 group-hover:text-[#37352f] transition text-lg">
                          {job.title}
                        </h3>
                        <div className="flex items-center gap-2 mt-1">
                          <p className="text-sm text-gray-500">{job.employer.companyName}</p>
                          {job.employerVerified && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[rgba(55,53,47,0.08)] text-[#37352f] rounded text-xs">
                              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                              Verified
                            </span>
                          )}
                          {job.employerResponseBadge && (
                            <span className="px-1.5 py-0.5 bg-green-100 text-green-700 rounded text-xs">
                              {job.employerResponseBadge}
                            </span>
                          )}
                        </div>
                      </div>
                      {job.distanceMeters !== undefined && (
                        <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded-full text-xs font-medium whitespace-nowrap ml-2">
                          {formatDistance(job.distanceMeters)}
                        </span>
                      )}
                    </div>

                    {/* Salary Remark */}
                    {job.salaryRemark && (
                      <div className={`mb-3 px-3 py-2 rounded-lg text-xs ${
                        job.salaryRemark.includes('Below') 
                          ? 'bg-orange-50 text-orange-700' 
                          : job.salaryRemark.includes('Above')
                          ? 'bg-green-50 text-green-700'
                          : 'bg-[rgba(55,53,47,0.06)] text-[#37352f]'
                      }`}>
                        {job.salaryRemark}
                      </div>
                    )}

                    {/* Job Details Grid */}
                    <div className="flex flex-wrap gap-2 mb-3">
                      <span className="px-2 py-1 bg-gray-100 rounded-lg text-xs font-medium">
                        {formatSalary(job.salaryMin, job.salaryMax)}
                      </span>
                      <span className="px-2 py-1 bg-gray-100 rounded-lg text-xs font-medium">
                        {experienceLabels[job.experienceRequired] || job.experienceRequired}
                      </span>
                      {job.location.areaName && (
                        <span className="px-2 py-1 bg-gray-100 rounded-lg text-xs font-medium">
                          {job.location.areaName}
                        </span>
                      )}
                    </div>

                    {/* Skills */}
                    {job.skills.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-3">
                        {job.skills.slice(0, 4).map((s) => (
                          <span key={s.skill.id} className="px-2 py-0.5 bg-[rgba(55,53,47,0.06)] text-[#37352f] rounded text-xs">
                            {s.skill.name}
                          </span>
                        ))}
                        {job.skills.length > 4 && (
                          <span className="text-xs text-gray-400">+{job.skills.length - 4} more</span>
                        )}
                      </div>
                    )}

                    {/* Bottom Row: Apply CTA and Bookmark */}
                    <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                      <button
                        onClick={(e) => handleApply(job.id, e)}
                        className="px-4 py-2 bg-[#37352f] text-white rounded-lg text-sm font-medium hover:bg-[#2f2d28] transition"
                      >
                        Apply Now
                      </button>
                      <button
                        onClick={(e) => toggleSaveJob(job.id, e)}
                        className="p-2 hover:bg-gray-100 rounded-full transition"
                      >
                        <svg 
                          className={`w-5 h-5 ${savedJobs.has(job.id) ? 'text-[#37352f] fill-current' : 'text-gray-400'}`} 
                          fill={savedJobs.has(job.id) ? 'currentColor' : 'none'} 
                          stroke="currentColor" 
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                        </svg>
                      </button>
                    </div>
                  </Link>
                </div>
              )
            })}
          </div>

          {/* Loading More Indicator */}
          {loadingMore && (
            <div className="flex justify-center py-6">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#37352f]"></div>
            </div>
          )}

          {/* No More Jobs */}
          {!hasMore && jobs.length > 0 && (
            <div className="text-center py-6">
              <p className="text-gray-500 text-sm">No more jobs to load</p>
            </div>
          )}
        </>
      )}
    </NotionPageShell>
  )
}