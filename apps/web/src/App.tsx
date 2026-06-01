import { useState, useEffect, useCallback, Suspense } from 'react'
import { Routes, Route, Link, useLocation, useNavigate, Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  JobsPage,
  JobDetailPage,
  SavedJobsPage,
  ApplicationsPage,
  PostJobPage,
  MyJobsPage,
  JobApplicantsPage,
  ProfilePage,
  EmployerProfilePage,
  NotificationsPage,
  EmployerDashboard,
  EmployerOnboardingPage,
  SeekerOnboardingPage,
  SignInPage,
  PageLoader,
} from './routes/lazyPages'
import { AnimatedRoutes } from './components/layout/AnimatedRoutes'
import { StaggerContainer, StaggerItem } from './components/animations/PageTransition'
import { appPageBg, navBar, navLinkActive, navLinkInactive, notionCardInteractive, notionTextMuted } from './styles/notionTheme'
import { parseApiMessage } from './lib/toast'
import { apiGet, apiPost, apiPut, apiFetchPublic, apiFetchWithToken, ApiError } from './lib/apiClient'

const API_URL = '/api/v1'

interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  userId: string | null
  accountType: string | null
}

function readStoredAuth(): AuthState {
  try {
    const saved = localStorage.getItem('auth')
    if (saved) return JSON.parse(saved) as AuthState
  } catch {
    /* ignore corrupt storage */
  }
  return { accessToken: null, refreshToken: null, userId: null, accountType: null }
}

function readStoredAdminAuth(): AdminAuthState {
  try {
    const saved = localStorage.getItem('adminAuth')
    if (saved) return JSON.parse(saved) as AdminAuthState
  } catch {
    /* ignore */
  }
  return { accessToken: null, username: null, role: null }
}

interface AdminAuthState {
  accessToken: string | null
  username: string | null
  role: string | null
}

interface QueuedApplyItem {
  id: string
  jobId: string
  queuedAt: string
  status: 'pending' | 'failed' | 'synced' | 'skipped'
  message?: string
}

interface QueuedProfileUpdate {
  endpoint: '/api/v1/employer/profile' | '/api/v1/seeker/profile'
  payload: Record<string, any>
  queuedAt: string
}

function JobSeekerHome() {
  const cards = [
    { to: '/jobs', title: 'Browse Jobs', desc: 'Find opportunities near you', icon: 'M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z' },
    { to: '/applications', title: 'My Applications', desc: 'Track your applications', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
    { to: '/profile', title: 'My Profile', desc: 'Update your information', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
  ]

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <motion.div
        className={`${notionCardInteractive} mb-6`}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <h2 className="text-xl font-semibold text-[#37352f] mb-2">Welcome!</h2>
        <p className={notionTextMuted}>Find your next job opportunity</p>
      </motion.div>
      <StaggerContainer className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((card) => (
          <StaggerItem key={card.to}>
            <Link to={card.to} className={`block ${notionCardInteractive} group`}>
              <div className="w-12 h-12 rounded-md bg-[rgba(55,53,47,0.06)] flex items-center justify-center mb-4 group-hover:bg-[rgba(55,53,47,0.1)] transition-colors">
                <svg className="w-6 h-6 text-[#37352f]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={card.icon} /></svg>
              </div>
              <h3 className="font-semibold text-[#37352f] mb-1">{card.title}</h3>
              <p className={`text-sm ${notionTextMuted}`}>{card.desc}</p>
            </Link>
          </StaggerItem>
        ))}
      </StaggerContainer>
    </div>
  )
}

function Dashboard({ auth, onLogout }: { auth: AuthState; onLogout: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<any>(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const isEmployer = auth.accountType === 'employer'
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const [applyQueue, setApplyQueue] = useState<QueuedApplyItem[]>([])
  const [profileQueue, setProfileQueue] = useState<QueuedProfileUpdate | null>(null)
  const [syncMessage, setSyncMessage] = useState<string>('')
  const [syncing, setSyncing] = useState(false)

  const loadQueues = useCallback(() => {
    try {
      const rawApply = localStorage.getItem('applications_queue_v1')
      const rawProfile = localStorage.getItem('profile_update_queue_v1')
      setApplyQueue(rawApply ? (JSON.parse(rawApply) as QueuedApplyItem[]) : [])
      setProfileQueue(rawProfile ? (JSON.parse(rawProfile) as QueuedProfileUpdate) : null)
    } catch {
      setApplyQueue([])
      setProfileQueue(null)
    }
  }, [])

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const data = await apiGet(`${API_URL}/auth/me`)
        setProfile(data)
      } catch {
        /* ignore */
      } finally {
        setLoading(false)
      }
    }
    
    fetchProfile()
    fetchUnreadCount()
    loadQueues()
  }, [auth.accessToken])

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true)
      void handleSyncQueues()
    }
    const onOffline = () => setIsOnline(false)
    const onStorage = () => loadQueues()
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('storage', onStorage)
    }
  }, [loadQueues])

  const handleSyncQueues = async () => {
    if (!navigator.onLine || !auth.accessToken) return
    setSyncing(true)
    setSyncMessage('')
    try {
      const nextApplyQueue: QueuedApplyItem[] = []
      for (const item of applyQueue) {
        if (item.status === 'synced' || item.status === 'skipped') {
          nextApplyQueue.push(item)
          continue
        }
        try {
          await apiPost('/api/v1/applications', { jobId: item.jobId }, { redirectOn401: false })
          nextApplyQueue.push({ ...item, status: 'synced', message: 'Application synced successfully.' })
          continue
        } catch (e) {
          const message =
            e instanceof ApiError
              ? String((e.body as { message?: string })?.message || e.message)
              : 'Failed to sync application'
          if (/already applied|duplicate/i.test(message)) {
            nextApplyQueue.push({ ...item, status: 'skipped', message: 'Skipped duplicate application during sync.' })
          } else if (/closed|paused|expired|no longer accepting/i.test(message)) {
            nextApplyQueue.push({ ...item, status: 'failed', message: 'Sync failed: job was closed/paused before reconnect.' })
          } else {
            nextApplyQueue.push({ ...item, status: 'failed', message })
          }
        }
      }
      localStorage.setItem('applications_queue_v1', JSON.stringify(nextApplyQueue))
      setApplyQueue(nextApplyQueue)

      if (profileQueue) {
        try {
          await apiPut(profileQueue.endpoint, profileQueue.payload, { redirectOn401: false })
          localStorage.removeItem('profile_update_queue_v1')
          setProfileQueue(null)
        } catch {
          // keep queued update for retry
        }
      }
      const failedCount = nextApplyQueue.filter((x) => x.status === 'failed').length
      setSyncMessage(failedCount > 0 ? `Sync completed with ${failedCount} failed item(s).` : 'Offline queues synced successfully.')
    } finally {
      setSyncing(false)
    }
  }

  const fetchUnreadCount = async () => {
    try {
      const data = await apiGet<{ count: number }>(`${API_URL}/notifications/unread-count`)
      setUnreadCount(data.count)
    } catch {
      /* ignore */
    }
  }

  const navItems = isEmployer
    ? [
        { path: '/dashboard', label: 'Home', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
        { path: '/post-job', label: 'Post Job', icon: 'M12 4v16m8-8H4' },
        { path: '/my-jobs', label: 'My Jobs', icon: 'M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z' },
        { path: '/notifications', label: 'Notifications', icon: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9' },
        { path: '/profile', label: 'Profile', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
      ]
    : [
        { path: '/dashboard', label: 'Home', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
        { path: '/jobs', label: 'Browse Jobs', icon: 'M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z' },
        { path: '/saved-jobs', label: 'Saved', icon: 'M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z' },
        { path: '/applications', label: 'Applications', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
        { path: '/notifications', label: 'Notifications', icon: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9' },
        { path: '/profile', label: 'Profile', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
      ]

  // Redirect new employers to onboarding
  useEffect(() => {
    if (isEmployer && profile && !profile.companyName) {
      navigate('/employer/onboarding')
    }
  }, [isEmployer, profile])

  if (loading) {
    return (
      <div className={`${appPageBg} flex items-center justify-center`}>
        <motion.div
          className="h-10 w-10 rounded-full border-2 border-[rgba(55,53,47,0.12)] border-t-[#37352f]"
          animate={{ rotate: 360 }}
          transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
        />
      </div>
    )
  }

  return (
    <div className={appPageBg}>
      <nav className={navBar}>
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex justify-between items-center h-14">
            <Link to="/dashboard" className="text-lg font-semibold text-[#37352f]">Worknrby</Link>
            <div className="hidden md:flex items-center gap-0.5">
              {navItems.map((item) => (
                <Link key={item.path} to={item.path} className={`px-3 py-1.5 rounded-md text-sm font-medium transition flex items-center gap-1 ${location.pathname === item.path ? navLinkActive : navLinkInactive}`}>
                  {item.label}
                  {item.path === '/notifications' && unreadCount > 0 && (
                    <span className="bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">{unreadCount > 9 ? '9+' : unreadCount}</span>
                  )}
                </Link>
              ))}
            </div>
            <div className="flex items-center gap-4">
              <span className={`text-sm hidden sm:inline ${notionTextMuted}`}>{profile?.phone || auth.userId?.slice(0, 8)}</span>
              <button onClick={() => { localStorage.removeItem('auth'); onLogout() }} className="text-sm text-red-600 hover:text-red-700 font-medium">Logout</button>
            </div>
          </div>
        </div>
      </nav>

      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-[#fbfbfa]/95 backdrop-blur-md border-t border-[rgba(55,53,47,0.09)] z-50">
        <div className="flex justify-around py-2">
          {navItems.map((item) => (
            <Link key={item.path} to={item.path} className={`flex flex-col items-center px-3 py-1 relative ${location.pathname === item.path ? 'text-[#37352f]' : notionTextMuted}`}>
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} /></svg>
              <span className="text-xs mt-1">{item.label}</span>
              {item.path === '/notifications' && unreadCount > 0 && (
                <span className="absolute top-0 right-2 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center text-[10px]">{unreadCount > 9 ? '9+' : unreadCount}</span>
              )}
            </Link>
          ))}
        </div>
      </div>

      <main className="pb-20 md:pb-0">
        {!isOnline || applyQueue.length > 0 || profileQueue ? (
          <div className="max-w-6xl mx-auto px-4 pt-4">
            <div className={`rounded-xl border px-4 py-3 text-sm ${!isOnline ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-[rgba(55,53,47,0.04)] border-[rgba(55,53,47,0.09)] text-[#37352f]'}`}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  {!isOnline ? 'Offline mode active.' : 'Offline queue status.'}
                  {' '}
                  Apply queue: {applyQueue.filter((x) => x.status === 'pending').length} pending, {applyQueue.filter((x) => x.status === 'failed').length} failed.
                  {' '}
                  Profile queue: {profileQueue ? '1 pending' : 'none'}.
                  {syncMessage ? ` ${syncMessage}` : ''}
                </div>
                <button
                  type="button"
                  disabled={!isOnline || syncing || (!applyQueue.length && !profileQueue)}
                  onClick={() => void handleSyncQueues()}
                  className="px-3 py-1.5 rounded-lg bg-[rgba(55,53,47,0.08)] text-[#37352f] disabled:opacity-50"
                >
                  {syncing ? 'Syncing...' : 'Sync now'}
                </button>
              </div>
            </div>
          </div>
        ) : null}
        <AnimatedRoutes>
        <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={isEmployer ? <EmployerDashboard /> : <JobSeekerHome />} />
          <Route path="/dashboard" element={isEmployer ? <EmployerDashboard /> : <JobSeekerHome />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/jobs/:id" element={<JobDetailPage />} />
          <Route path="/saved-jobs" element={<SavedJobsPage />} />
          <Route path="/applications" element={<ApplicationsPage />} />
          <Route path="/post-job" element={<PostJobPage />} />
          <Route path="/my-jobs" element={<MyJobsPage />} />
          <Route path="/my-jobs/:jobId/applicants" element={<JobApplicantsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={isEmployer ? <EmployerProfilePage /> : <ProfilePage />} />
          <Route path="/onboarding" element={<SeekerOnboardingPage />} />
          <Route path="/employer/onboarding" element={<EmployerOnboardingPage />} />
        </Routes>
        </Suspense>
        </AnimatedRoutes>
      </main>
    </div>
  )
}

function AdminLoginPage({ onLogin }: { onLogin: (state: AdminAuthState) => void }) {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const data = await apiFetchPublic<{ accessToken: string; admin?: { username?: string; role?: string }; message?: string }>(
        '/api/v1/admin/auth/login',
        { method: 'POST', body: JSON.stringify({ username, password }) },
      )
      onLogin({
        accessToken: data.accessToken,
        username: data.admin?.username || username,
        role: data.admin?.role || 'super_admin',
      })
    } catch (e) {
      if (e instanceof ApiError) {
        setError(parseApiMessage(e.body as object, e.message))
      } else {
        setError('Network error. Please check your connection.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-2xl shadow-lg w-full max-w-md space-y-4">
        <h1 className="text-2xl font-bold text-gray-900">Admin Login</h1>
        {error ? <div className="bg-red-50 text-red-600 p-3 rounded text-sm">{error}</div> : null}
        <div>
          <label className="block text-sm text-gray-600 mb-1">Username</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-black text-white rounded-lg py-2 font-medium disabled:opacity-50"
        >
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </div>
  )
}

function AdminDashboardPage({
  auth,
  onLogout,
}: {
  auth: AdminAuthState
  onLogout: () => void
}) {
  const [stats, setStats] = useState<{
    users: number
    activeJobs: number
    openReports: number
    suspendedUsers: number
    activeEmployers: number
    highSeverityReports: number
    escalatedReports: number
    paymentFailures: number
    pendingKycReview: number
    suspiciousGst: number
    dummyUsers: number
  } | null>(null)
  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'admin_users' | 'users' | 'employers' | 'seekers' | 'jobs' | 'reports' | 'gst' | 'payments' | 'credits' | 'kyc' | 'dummy' | 'audit' | 'timeline' | 'exports' | 'notifications'
  >('dashboard')
  const [items, setItems] = useState<any[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [userSearch, setUserSearch] = useState('')
  const [userStatusFilter, setUserStatusFilter] = useState('')
  const [userDummyFilter, setUserDummyFilter] = useState('all')
  const [employerIdInput, setEmployerIdInput] = useState('')
  const [userIdInput, setUserIdInput] = useState('')
  const [creditAdjust, setCreditAdjust] = useState('0')
  const [creditReason, setCreditReason] = useState('')
  const [gstInput, setGstInput] = useState('')
  const [gstReason, setGstReason] = useState('')
  const [gstSearch, setGstSearch] = useState('')
  const [batchIdInput, setBatchIdInput] = useState('')
  const [newAdminUsername, setNewAdminUsername] = useState('')
  const [newAdminEmail, setNewAdminEmail] = useState('')
  const [newAdminRole, setNewAdminRole] = useState<'super_admin' | 'moderator' | 'support_agent' | 'finance_admin'>('moderator')
  const [newAdminPassword, setNewAdminPassword] = useState('')
  const [timelineEntityType, setTimelineEntityType] = useState('user')
  const [timelineEntityId, setTimelineEntityId] = useState('')
  const [noteText, setNoteText] = useState('')
  const [noteVisibility, setNoteVisibility] = useState('internal')
  const [exportEntityType, setExportEntityType] = useState('reports')
  const [exportMasked, setExportMasked] = useState(true)
  const [auditActionFilter, setAuditActionFilter] = useState('')
  const [auditEntityTypeFilter, setAuditEntityTypeFilter] = useState('')
  const [auditEntityIdFilter, setAuditEntityIdFilter] = useState('')
  const [auditAdminFilter, setAuditAdminFilter] = useState('')
  const [auditFromDate, setAuditFromDate] = useState('')
  const [auditToDate, setAuditToDate] = useState('')
  const [auditSearch, setAuditSearch] = useState('')
  const adminRole = auth.role || 'support_agent'
  const isSuperAdmin = adminRole === 'super_admin'
  const isModerator = adminRole === 'moderator'
  const isFinance = adminRole === 'finance_admin'

  const allowedTabs = [
    'dashboard',
    ...(isSuperAdmin ? ['admin_users'] : []),
    'users',
    'employers',
    'seekers',
    'jobs',
    'reports',
    'gst',
    'payments',
    'credits',
    'kyc',
    ...(isSuperAdmin ? ['dummy'] : []),
    'audit',
    'timeline',
    'exports',
    'notifications',
  ] as const

  const authedFetch = async (url: string, options?: RequestInit) => {
    if (!auth.accessToken) throw new Error('Not authenticated')
    return apiFetchWithToken(auth.accessToken, url, {
      method: options?.method,
      body: options?.body as string | undefined,
      headers: options?.headers as Record<string, string> | undefined,
    })
  }

  const buildAuditLogsUrl = () => {
    const params = new URLSearchParams()
    if (auditActionFilter.trim()) params.set('action', auditActionFilter.trim())
    if (auditEntityTypeFilter.trim()) params.set('entityType', auditEntityTypeFilter.trim())
    if (auditEntityIdFilter.trim()) params.set('entityId', auditEntityIdFilter.trim())
    if (auditAdminFilter.trim()) params.set('adminUsername', auditAdminFilter.trim())
    if (auditFromDate.trim()) params.set('from', auditFromDate.trim())
    if (auditToDate.trim()) params.set('to', auditToDate.trim())
    if (auditSearch.trim()) params.set('q', auditSearch.trim())
    params.set('limit', '200')
    return `/api/v1/admin/audit-logs?${params.toString()}`
  }

  const buildUsersUrl = () => {
    const params = new URLSearchParams()
    if (userSearch.trim()) params.set('q', userSearch.trim())
    if (userStatusFilter.trim()) params.set('status', userStatusFilter.trim())
    if (userDummyFilter === 'true' || userDummyFilter === 'false') params.set('isDummyData', userDummyFilter)
    const qs = params.toString()
    return `/api/v1/admin/users${qs ? `?${qs}` : ''}`
  }

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const data = await authedFetch('/api/v1/admin/dashboard')
        setStats(data)
      } catch {
        setError('Network error while loading admin dashboard')
      }
    }
    void fetchStats()
  }, [auth.accessToken])

  useEffect(() => {
    if (!allowedTabs.includes(activeTab as any)) {
      setActiveTab('dashboard')
    }
  }, [activeTab, adminRole])

  useEffect(() => {
    const loadTab = async () => {
      if (activeTab === 'dashboard') return
      setLoading(true)
      setError('')
      try {
        if (activeTab === 'admin_users') {
          const [admins, logins] = await Promise.all([
            authedFetch('/api/v1/admin/admin-users'),
            authedFetch('/api/v1/admin/admin-login-history?limit=50'),
          ])
          setItems([{ _section: 'admins', rows: admins }, { _section: 'logins', rows: logins }])
        }
        if (activeTab === 'users') setItems(await authedFetch(buildUsersUrl()))
        if (activeTab === 'employers') setItems(await authedFetch('/api/v1/admin/employers'))
        if (activeTab === 'seekers') setItems(await authedFetch('/api/v1/admin/seekers'))
        if (activeTab === 'jobs') setItems(await authedFetch('/api/v1/admin/jobs'))
        if (activeTab === 'reports') setItems(await authedFetch('/api/v1/admin/reports'))
        if (activeTab === 'gst') {
          const data = await authedFetch('/api/v1/admin/gst')
          setItems([
            ...(data.records || []),
            ...((data.blacklist || []).map((gst: string) => ({ id: `bl-${gst}`, gstNumber: gst, isBlacklistOnly: true }))),
          ])
        }
        if (activeTab === 'payments') setItems(await authedFetch('/api/v1/admin/payments'))
        if (activeTab === 'dummy') {
          const data = await authedFetch('/api/v1/admin/dummy-data')
          const merged = [
            ...(data.dummyUsers || []).map((x: any) => ({ ...x, kind: 'users' })),
            ...(data.dummySeekers || []).map((x: any) => ({ ...x, kind: 'seekers' })),
            ...(data.dummyEmployers || []).map((x: any) => ({ ...x, kind: 'employers' })),
            ...(data.dummyJobs || []).map((x: any) => ({ ...x, kind: 'jobs' })),
            ...(data.dummyApplications || []).map((x: any) => ({ ...x, kind: 'applications' })),
          ]
          setItems(merged)
        }
        if (activeTab === 'audit') setItems(await authedFetch(buildAuditLogsUrl()))
        if (activeTab === 'timeline') setItems([])
        if (activeTab === 'exports') setItems(await authedFetch('/api/v1/admin/exports?limit=100'))
        if (activeTab === 'notifications') setItems(await authedFetch('/api/v1/admin/notifications?limit=100'))
        if (activeTab === 'credits' || activeTab === 'kyc') setItems([])
      } catch (e: any) {
        setError(e.message || 'Failed to load admin data')
      } finally {
        setLoading(false)
      }
    }
    void loadTab()
  }, [activeTab])

  const handleUserStatus = async (userId: string, status: 'active' | 'suspended' | 'banned') => {
    try {
      await authedFetch(`/api/v1/admin/users/${userId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status, reason: `Changed from admin panel to ${status}` }),
      })
      setItems((prev) => prev.map((item) => (item.id === userId ? { ...item, status } : item)))
    } catch (e: any) {
      setError(e.message || 'Failed to update user status')
    }
  }

  const handleJobModeration = async (jobId: string, action: 'approve' | 'hide' | 'review') => {
    try {
      await authedFetch(`/api/v1/admin/jobs/${jobId}/moderation`, {
        method: 'PUT',
        body: JSON.stringify({ action, reason: `Action ${action} from admin panel` }),
      })
      setItems((prev) => prev.map((item) => (item.id === jobId ? { ...item, status: action === 'approve' ? 'active' : action === 'review' ? 'paused' : 'closed' } : item)))
    } catch (e: any) {
      setError(e.message || 'Failed to moderate job')
    }
  }

  const handleResolveReport = async (reportId: string, status: 'resolved' | 'dismissed') => {
    try {
      await authedFetch(`/api/v1/admin/reports/${reportId}/resolve`, {
        method: 'PUT',
        body: JSON.stringify({ status, resolutionNote: `Marked ${status} from admin panel` }),
      })
      setItems((prev) => prev.map((item) => (item.id === reportId ? { ...item, status } : item)))
    } catch (e: any) {
      setError(e.message || 'Failed to resolve report')
    }
  }

  const handleAssignReport = async (reportId: string) => {
    const adminUsername = window.prompt('Assign to admin username (existing admin user):')
    if (!adminUsername?.trim()) return
    const assignmentNote = window.prompt('Assignment note (optional):') || undefined
    try {
      const updated = await authedFetch(`/api/v1/admin/reports/${reportId}/assign`, {
        method: 'PUT',
        body: JSON.stringify({ adminUsername: adminUsername.trim(), assignmentNote }),
      })
      setItems((prev) => prev.map((item) => (item.id === reportId ? updated : item)))
    } catch (e: any) {
      setError(e.message || 'Failed to assign report')
    }
  }

  const handleEscalateReport = async (reportId: string) => {
    const escalationReason = window.prompt('Escalation reason:')
    try {
      const updated = await authedFetch(`/api/v1/admin/reports/${reportId}/escalate`, {
        method: 'PUT',
        body: JSON.stringify({ escalationReason: escalationReason || undefined }),
      })
      setItems((prev) => prev.map((item) => (item.id === reportId ? updated : item)))
    } catch (e: any) {
      setError(e.message || 'Failed to escalate report')
    }
  }

  const handleReportSafetyAction = async (
    reportId: string,
    action: 'reviewing' | 'suspend-entity' | 'reinstate-entity' | 'hide-job' | 'unhide-job' | 'send-warning',
  ) => {
    const note = window.prompt('Optional note/message:') || undefined
    try {
      const payload =
        action === 'send-warning'
          ? { warningMessage: note }
          : { note }
      await authedFetch(`/api/v1/admin/reports/${reportId}/${action}`, {
        method: action === 'reviewing' ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })
      setItems(await authedFetch('/api/v1/admin/reports'))
    } catch (e: any) {
      setError(e.message || 'Failed report safety action')
    }
  }

  const handleEmployerStatus = async (employerId: string, status: 'active' | 'suspended' | 'banned') => {
    try {
      await authedFetch(`/api/v1/admin/employers/${employerId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status, reason: `Changed from admin panel to ${status}` }),
      })
      setItems((prev) => prev.map((item) => (item.id === employerId ? { ...item, user: { ...item.user, status } } : item)))
    } catch (e: any) {
      setError(e.message || 'Failed to update employer status')
    }
  }

  const handleSeekerStatus = async (seekerId: string, status: 'active' | 'suspended' | 'banned') => {
    try {
      await authedFetch(`/api/v1/admin/seekers/${seekerId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status, reason: `Changed from admin panel to ${status}` }),
      })
      setItems((prev) => prev.map((item) => (item.id === seekerId ? { ...item, user: { ...item.user, status } } : item)))
    } catch (e: any) {
      setError(e.message || 'Failed to update seeker status')
    }
  }

  const handleBlacklistGst = async () => {
    if (!gstInput.trim()) return
    try {
      await authedFetch('/api/v1/admin/gst/blacklist', {
        method: 'POST',
        body: JSON.stringify({ gstNumber: gstInput.trim(), reason: gstReason || undefined }),
      })
      setGstInput('')
      setGstReason('')
      const data = await authedFetch('/api/v1/admin/gst')
      setItems([
        ...(data.records || []),
        ...((data.blacklist || []).map((gst: string) => ({ id: `bl-${gst}`, gstNumber: gst, isBlacklistOnly: true }))),
      ])
    } catch (e: any) {
      setError(e.message || 'Failed to blacklist GST')
    }
  }

  const handleUnblacklistGst = async (gstNumber: string) => {
    try {
      await authedFetch(`/api/v1/admin/gst/blacklist/${encodeURIComponent(gstNumber)}`, { method: 'DELETE' })
      setItems((prev) => prev.filter((x) => x.gstNumber !== gstNumber || !x.isBlacklistOnly))
    } catch (e: any) {
      setError(e.message || 'Failed to remove blacklist entry')
    }
  }

  const handleRetryGstVerification = async (gstNumber: string) => {
    try {
      await authedFetch('/api/v1/admin/gst/retry-verification', {
        method: 'POST',
        body: JSON.stringify({ gstNumber }),
      })
      const data = await authedFetch(`/api/v1/admin/gst${gstSearch.trim() ? `?q=${encodeURIComponent(gstSearch.trim())}` : ''}`)
      setItems([
        ...(data.records || []),
        ...((data.blacklist || []).map((gst: string) => ({ id: `bl-${gst}`, gstNumber: gst, isBlacklistOnly: true }))),
      ])
    } catch (e: any) {
      setError(e.message || 'Failed to retry GST verification')
    }
  }

  const handleMarkGstSuspicious = async (gstNumber: string) => {
    const reason = window.prompt('Reason for suspicious mark:') || undefined
    try {
      await authedFetch('/api/v1/admin/gst/mark-suspicious', {
        method: 'POST',
        body: JSON.stringify({ gstNumber, reason }),
      })
      const data = await authedFetch(`/api/v1/admin/gst${gstSearch.trim() ? `?q=${encodeURIComponent(gstSearch.trim())}` : ''}`)
      setItems([
        ...(data.records || []),
        ...((data.blacklist || []).map((gst: string) => ({ id: `bl-${gst}`, gstNumber: gst, isBlacklistOnly: true }))),
      ])
    } catch (e: any) {
      setError(e.message || 'Failed to mark GST suspicious')
    }
  }

  const handleSearchGst = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await authedFetch(`/api/v1/admin/gst${gstSearch.trim() ? `?q=${encodeURIComponent(gstSearch.trim())}` : ''}`)
      setItems([
        ...(data.records || []),
        ...((data.blacklist || []).map((gst: string) => ({ id: `bl-${gst}`, gstNumber: gst, isBlacklistOnly: true }))),
      ])
    } catch (e: any) {
      setError(e.message || 'Failed to search GST')
    } finally {
      setLoading(false)
    }
  }

  const handleLoadCredits = async () => {
    if (!employerIdInput.trim()) return
    setLoading(true)
    setError('')
    try {
      const data = await authedFetch(`/api/v1/admin/credits/${employerIdInput.trim()}`)
      setItems([data])
    } catch (e: any) {
      setError(e.message || 'Failed to load credits')
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  const handleAdjustCredits = async () => {
    if (!employerIdInput.trim()) return
    try {
      await authedFetch('/api/v1/admin/credits/adjust', {
        method: 'POST',
        body: JSON.stringify({
          employerId: employerIdInput.trim(),
          credits: Number(creditAdjust || 0),
          reason: creditReason || undefined,
        }),
      })
      await handleLoadCredits()
    } catch (e: any) {
      setError(e.message || 'Failed to adjust credits')
    }
  }

  const handlePaymentAction = async (paymentId: string, action: 'verify' | 'retry_webhook' | 'mark_refund' | 'mark_adjustment') => {
    const note = window.prompt('Optional note for audit log:') || undefined
    try {
      await authedFetch(`/api/v1/admin/payments/${paymentId}/reconcile`, {
        method: 'POST',
        body: JSON.stringify({ action, note }),
      })
      setItems(await authedFetch('/api/v1/admin/payments'))
    } catch (e: any) {
      setError(e.message || 'Failed to update payment')
    }
  }

  const handleLoadKyc = async () => {
    if (!userIdInput.trim()) return
    setLoading(true)
    setError('')
    try {
      const data = await authedFetch(`/api/v1/admin/kyc/${userIdInput.trim()}`)
      setItems([data])
    } catch (e: any) {
      setError(e.message || 'Failed to load KYC')
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  const handleKycAction = async (action: 'support-review' | 'reset-failed-attempts' | 'escalate-provider-issue') => {
    if (!userIdInput.trim()) return
    const note = window.prompt('Optional note:') || undefined
    try {
      await authedFetch(`/api/v1/admin/kyc/${userIdInput.trim()}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ note }),
      })
      await handleLoadKyc()
    } catch (e: any) {
      setError(e.message || 'Failed KYC action')
    }
  }

  const handleClearDummyBatch = async (batchId: string) => {
    try {
      await authedFetch(`/api/v1/admin/dummy-data/${batchId}`, { method: 'DELETE' })
      setItems((prev) => prev.filter((x) => x.dummyBatchId !== batchId))
    } catch (e: any) {
      setError(e.message || 'Failed to clear dummy batch')
    }
  }

  const handleCreateAdminUser = async () => {
    if (!newAdminUsername.trim() || !newAdminPassword.trim()) return
    try {
      await authedFetch('/api/v1/admin/admin-users', {
        method: 'POST',
        body: JSON.stringify({
          username: newAdminUsername.trim(),
          email: newAdminEmail.trim() || undefined,
          role: newAdminRole,
          password: newAdminPassword,
        }),
      })
      setNewAdminUsername('')
      setNewAdminEmail('')
      setNewAdminPassword('')
      const [admins, logins] = await Promise.all([
        authedFetch('/api/v1/admin/admin-users'),
        authedFetch('/api/v1/admin/admin-login-history?limit=50'),
      ])
      setItems([{ _section: 'admins', rows: admins }, { _section: 'logins', rows: logins }])
    } catch (e: any) {
      setError(e.message || 'Failed to create admin user')
    }
  }

  const handleLoadTimeline = async () => {
    if (!timelineEntityType || !timelineEntityId.trim()) return
    setLoading(true)
    setError('')
    try {
      const timeline = await authedFetch(
        `/api/v1/admin/timeline?entityType=${encodeURIComponent(timelineEntityType)}&entityId=${encodeURIComponent(timelineEntityId.trim())}&limit=200`,
      )
      setItems(timeline)
    } catch (e: any) {
      setError(e.message || 'Failed to load timeline')
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  const handleAddNote = async () => {
    if (!timelineEntityType || !timelineEntityId.trim() || !noteText.trim()) return
    try {
      await authedFetch('/api/v1/admin/notes', {
        method: 'POST',
        body: JSON.stringify({
          entityType: timelineEntityType,
          entityId: timelineEntityId.trim(),
          note: noteText.trim(),
          visibility: noteVisibility,
        }),
      })
      setNoteText('')
      await handleLoadTimeline()
    } catch (e: any) {
      setError(e.message || 'Failed to add note')
    }
  }

  const handleCreateExport = async () => {
    try {
      await authedFetch('/api/v1/admin/exports', {
        method: 'POST',
        body: JSON.stringify({
          entityType: exportEntityType,
          masked: exportMasked,
          filters: {},
        }),
      })
      setItems(await authedFetch('/api/v1/admin/exports?limit=100'))
    } catch (e: any) {
      setError(e.message || 'Failed to create export')
    }
  }

  const handleGenerateSignedUrl = async (exportId: string) => {
    try {
      const response = await authedFetch(`/api/v1/admin/exports/${exportId}/signed-url`, {
        method: 'POST',
        body: JSON.stringify({ expiresInMinutes: 30 }),
      })
      const absolute = `${window.location.origin}${response.url}`
      window.prompt('Signed download URL (valid for 30 min):', absolute)
    } catch (e: any) {
      setError(e.message || 'Failed to generate signed URL')
    }
  }

  const handleSearchAuditLogs = async () => {
    setLoading(true)
    setError('')
    try {
      setItems(await authedFetch(buildAuditLogsUrl()))
    } catch (e: any) {
      setError(e.message || 'Failed to load audit logs')
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  const handleMarkNotificationRead = async (notificationId: string) => {
    try {
      await authedFetch(`/api/v1/admin/notifications/${notificationId}/read`, { method: 'PUT' })
      setItems((prev) => prev.map((item) => (item.id === notificationId ? { ...item, read: true, readAt: new Date().toISOString() } : item)))
    } catch (e: any) {
      setError(e.message || 'Failed to mark notification read')
    }
  }

  const handleViewEntityDetail = async (tab: string, id: string) => {
    const routeMap: Record<string, string> = {
      users: `/api/v1/admin/users/${id}`,
      employers: `/api/v1/admin/employers/${id}`,
      seekers: `/api/v1/admin/seekers/${id}`,
      jobs: `/api/v1/admin/jobs/${id}`,
      reports: `/api/v1/admin/reports/${id}`,
      payments: `/api/v1/admin/payments/${id}`,
    }
    const url = routeMap[tab]
    if (!url) return
    try {
      const detail = await authedFetch(url)
      window.alert(JSON.stringify(detail, null, 2).slice(0, 4000))
    } catch (e: any) {
      setError(e.message || 'Failed to load detail')
    }
  }

  const handleSearchUsers = async () => {
    setLoading(true)
    setError('')
    try {
      setItems(await authedFetch(buildUsersUrl()))
    } catch (e: any) {
      setError(e.message || 'Failed to load users')
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  const handleAdminRoleChange = async (adminUserId: string, role: 'super_admin' | 'moderator' | 'support_agent' | 'finance_admin') => {
    try {
      await authedFetch(`/api/v1/admin/admin-users/${adminUserId}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role }),
      })
      const [admins, logins] = await Promise.all([
        authedFetch('/api/v1/admin/admin-users'),
        authedFetch('/api/v1/admin/admin-login-history?limit=50'),
      ])
      setItems([{ _section: 'admins', rows: admins }, { _section: 'logins', rows: logins }])
    } catch (e: any) {
      setError(e.message || 'Failed to update admin role')
    }
  }

  const handleAdminActiveToggle = async (adminUserId: string, active: boolean) => {
    try {
      await authedFetch(`/api/v1/admin/admin-users/${adminUserId}/active`, {
        method: 'PUT',
        body: JSON.stringify({ active, reason: `Set active=${active} from admin panel` }),
      })
      const [admins, logins] = await Promise.all([
        authedFetch('/api/v1/admin/admin-users'),
        authedFetch('/api/v1/admin/admin-login-history?limit=50'),
      ])
      setItems([{ _section: 'admins', rows: admins }, { _section: 'logins', rows: logins }])
    } catch (e: any) {
      setError(e.message || 'Failed to update admin active state')
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold">Worknrby Admin</h1>
            <p className="text-sm text-gray-500">{auth.username} ({auth.role})</p>
          </div>
          <button onClick={onLogout} className="text-sm text-red-600 font-medium">
            Logout
          </button>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex flex-wrap gap-2 mb-6">
          {[
            { id: 'dashboard', label: 'Dashboard' },
            { id: 'admin_users', label: 'Admin Users' },
            { id: 'users', label: 'Users' },
            { id: 'employers', label: 'Employers' },
            { id: 'seekers', label: 'Seekers' },
            { id: 'jobs', label: 'Jobs' },
            { id: 'reports', label: 'Reports' },
            { id: 'gst', label: 'GST' },
            { id: 'payments', label: 'Payments' },
            { id: 'credits', label: 'Credits' },
            { id: 'kyc', label: 'KYC' },
            { id: 'dummy', label: 'Dummy Data' },
            { id: 'audit', label: 'Audit logs' },
            { id: 'timeline', label: 'Notes & Timeline' },
            { id: 'exports', label: 'Exports' },
            { id: 'notifications', label: 'Admin Alerts' },
          ].filter((tab) => allowedTabs.includes(tab.id as any)).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg text-sm ${activeTab === tab.id ? 'bg-black text-white' : 'bg-white text-gray-700 border border-gray-200'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error ? <div className="bg-red-50 text-red-600 p-4 rounded-xl mb-4">{error}</div> : null}
        {activeTab === 'dashboard' && stats ? (
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl p-5 shadow-sm"><p className="text-sm text-gray-500">Users</p><p className="text-2xl font-bold">{stats.users}</p></div>
            <div className="bg-white rounded-xl p-5 shadow-sm"><p className="text-sm text-gray-500">Active jobs</p><p className="text-2xl font-bold">{stats.activeJobs}</p></div>
            <div className="bg-white rounded-xl p-5 shadow-sm"><p className="text-sm text-gray-500">Open reports</p><p className="text-2xl font-bold">{stats.openReports}</p></div>
            <div className="bg-white rounded-xl p-5 shadow-sm"><p className="text-sm text-gray-500">High severity reports</p><p className="text-2xl font-bold">{stats.highSeverityReports}</p></div>
            <div className="bg-white rounded-xl p-5 shadow-sm"><p className="text-sm text-gray-500">Escalated reports</p><p className="text-2xl font-bold">{stats.escalatedReports}</p></div>
            <div className="bg-white rounded-xl p-5 shadow-sm"><p className="text-sm text-gray-500">Payment failures</p><p className="text-2xl font-bold">{stats.paymentFailures}</p></div>
            <div className="bg-white rounded-xl p-5 shadow-sm"><p className="text-sm text-gray-500">Pending KYC review</p><p className="text-2xl font-bold">{stats.pendingKycReview}</p></div>
            <div className="bg-white rounded-xl p-5 shadow-sm"><p className="text-sm text-gray-500">Suspicious GST</p><p className="text-2xl font-bold">{stats.suspiciousGst}</p></div>
            <div className="bg-white rounded-xl p-5 shadow-sm"><p className="text-sm text-gray-500">Dummy users</p><p className="text-2xl font-bold">{stats.dummyUsers}</p></div>
          </div>
        ) : null}

        {activeTab !== 'dashboard' ? (
          loading ? (
            <p className="text-gray-500">Loading...</p>
          ) : (
            <div className="bg-white rounded-xl shadow-sm overflow-hidden">
              {activeTab === 'admin_users' && isSuperAdmin ? (
                <div className="p-4 border-b border-gray-100 grid sm:grid-cols-5 gap-2">
                  <input value={newAdminUsername} onChange={(e) => setNewAdminUsername(e.target.value)} placeholder="Username" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <input value={newAdminEmail} onChange={(e) => setNewAdminEmail(e.target.value)} placeholder="Email (optional)" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <select value={newAdminRole} onChange={(e) => setNewAdminRole(e.target.value as any)} className="border border-gray-300 rounded px-3 py-2 text-sm">
                    <option value="super_admin">super_admin</option>
                    <option value="moderator">moderator</option>
                    <option value="support_agent">support_agent</option>
                    <option value="finance_admin">finance_admin</option>
                  </select>
                  <input value={newAdminPassword} onChange={(e) => setNewAdminPassword(e.target.value)} placeholder="Password" type="password" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <button onClick={() => void handleCreateAdminUser()} className="bg-black text-white rounded px-3 py-2 text-sm">Create admin</button>
                </div>
              ) : null}
              {activeTab === 'users' ? (
                <div className="p-4 border-b border-gray-100 grid sm:grid-cols-4 gap-2">
                  <input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Phone/email/name/company/GST"
                    className="border border-gray-300 rounded px-3 py-2 text-sm"
                  />
                  <select value={userStatusFilter} onChange={(e) => setUserStatusFilter(e.target.value)} className="border border-gray-300 rounded px-3 py-2 text-sm">
                    <option value="">All status</option>
                    <option value="active">active</option>
                    <option value="suspended">suspended</option>
                    <option value="banned">banned</option>
                  </select>
                  <select value={userDummyFilter} onChange={(e) => setUserDummyFilter(e.target.value)} className="border border-gray-300 rounded px-3 py-2 text-sm">
                    <option value="all">All data</option>
                    <option value="true">Dummy only</option>
                    <option value="false">Real only</option>
                  </select>
                  <button onClick={() => void handleSearchUsers()} className="bg-black text-white rounded px-3 py-2 text-sm">Search users</button>
                </div>
              ) : null}
              {activeTab === 'gst' ? (
                <div className="p-4 border-b border-gray-100 grid sm:grid-cols-4 gap-2">
                  <input value={gstSearch} onChange={(e) => setGstSearch(e.target.value)} placeholder="Search GST/company" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <input value={gstInput} onChange={(e) => setGstInput(e.target.value)} placeholder="GST number" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <input value={gstReason} onChange={(e) => setGstReason(e.target.value)} placeholder="Reason (optional)" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <div className="flex gap-2">
                    <button onClick={() => void handleSearchGst()} className="bg-gray-800 text-white rounded px-3 py-2 text-sm">Search</button>
                    <button onClick={() => void handleBlacklistGst()} className="bg-black text-white rounded px-3 py-2 text-sm">Blacklist GST</button>
                  </div>
                </div>
              ) : null}
              {activeTab === 'credits' ? (
                <div className="p-4 border-b border-gray-100 grid sm:grid-cols-4 gap-2">
                  <input value={employerIdInput} onChange={(e) => setEmployerIdInput(e.target.value)} placeholder="Employer ID" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <input value={creditAdjust} onChange={(e) => setCreditAdjust(e.target.value)} placeholder="Credits (+/-)" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <input value={creditReason} onChange={(e) => setCreditReason(e.target.value)} placeholder="Reason" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <div className="flex gap-2">
                    <button onClick={() => void handleLoadCredits()} className="bg-gray-800 text-white rounded px-3 py-2 text-sm">Load</button>
                    <button onClick={() => void handleAdjustCredits()} className="bg-black text-white rounded px-3 py-2 text-sm">Adjust</button>
                  </div>
                </div>
              ) : null}
              {activeTab === 'kyc' ? (
                <div className="p-4 border-b border-gray-100 grid sm:grid-cols-5 gap-2">
                  <input value={userIdInput} onChange={(e) => setUserIdInput(e.target.value)} placeholder="User ID" className="border border-gray-300 rounded px-3 py-2 text-sm sm:col-span-2" />
                  <button onClick={() => void handleLoadKyc()} className="bg-black text-white rounded px-3 py-2 text-sm">Load KYC</button>
                  <button onClick={() => void handleKycAction('support-review')} className="bg-blue-700 text-white rounded px-3 py-2 text-sm">Support review</button>
                  <button onClick={() => void handleKycAction('reset-failed-attempts')} className="bg-amber-700 text-white rounded px-3 py-2 text-sm">Reset failed</button>
                  <button onClick={() => void handleKycAction('escalate-provider-issue')} className="bg-[#2f2d28] text-white rounded px-3 py-2 text-sm">Escalate provider</button>
                </div>
              ) : null}
              {activeTab === 'dummy' && isSuperAdmin ? (
                <div className="p-4 border-b border-gray-100 grid sm:grid-cols-3 gap-2">
                  <input value={batchIdInput} onChange={(e) => setBatchIdInput(e.target.value)} placeholder="Batch ID to clear" className="border border-gray-300 rounded px-3 py-2 text-sm sm:col-span-2" />
                  <button onClick={() => void handleClearDummyBatch(batchIdInput)} className="bg-red-600 text-white rounded px-3 py-2 text-sm">Clear Batch</button>
                </div>
              ) : null}
              {activeTab === 'timeline' ? (
                <div className="p-4 border-b border-gray-100 space-y-2">
                  <div className="grid sm:grid-cols-4 gap-2">
                    <select
                      value={timelineEntityType}
                      onChange={(e) => setTimelineEntityType(e.target.value)}
                      className="border border-gray-300 rounded px-3 py-2 text-sm"
                    >
                      <option value="user">user</option>
                      <option value="employer">employer</option>
                      <option value="seeker">seeker</option>
                      <option value="job">job</option>
                      <option value="report">report</option>
                      <option value="payment">payment</option>
                      <option value="gst">gst</option>
                      <option value="kyc">kyc</option>
                    </select>
                    <input
                      value={timelineEntityId}
                      onChange={(e) => setTimelineEntityId(e.target.value)}
                      placeholder="Entity ID"
                      className="border border-gray-300 rounded px-3 py-2 text-sm sm:col-span-2"
                    />
                    <button onClick={() => void handleLoadTimeline()} className="bg-black text-white rounded px-3 py-2 text-sm">
                      Load timeline
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-5 gap-2">
                    <input
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Add internal note"
                      className="border border-gray-300 rounded px-3 py-2 text-sm sm:col-span-3"
                    />
                    <select
                      value={noteVisibility}
                      onChange={(e) => setNoteVisibility(e.target.value)}
                      className="border border-gray-300 rounded px-3 py-2 text-sm"
                    >
                      <option value="internal">internal</option>
                      <option value="support">support</option>
                      <option value="restricted">restricted</option>
                    </select>
                    <button onClick={() => void handleAddNote()} className="bg-gray-900 text-white rounded px-3 py-2 text-sm">
                      Add note
                    </button>
                  </div>
                </div>
              ) : null}
              {activeTab === 'audit' ? (
                <div className="p-4 border-b border-gray-100 grid sm:grid-cols-4 gap-2">
                  <input value={auditActionFilter} onChange={(e) => setAuditActionFilter(e.target.value)} placeholder="Action" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <input value={auditEntityTypeFilter} onChange={(e) => setAuditEntityTypeFilter(e.target.value)} placeholder="Entity type" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <input value={auditEntityIdFilter} onChange={(e) => setAuditEntityIdFilter(e.target.value)} placeholder="Entity ID" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <input value={auditAdminFilter} onChange={(e) => setAuditAdminFilter(e.target.value)} placeholder="Admin username" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <input value={auditFromDate} onChange={(e) => setAuditFromDate(e.target.value)} type="datetime-local" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <input value={auditToDate} onChange={(e) => setAuditToDate(e.target.value)} type="datetime-local" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <input value={auditSearch} onChange={(e) => setAuditSearch(e.target.value)} placeholder="Search text" className="border border-gray-300 rounded px-3 py-2 text-sm" />
                  <button onClick={() => void handleSearchAuditLogs()} className="bg-black text-white rounded px-3 py-2 text-sm">Search logs</button>
                </div>
              ) : null}
              {activeTab === 'exports' ? (
                <div className="p-4 border-b border-gray-100 grid sm:grid-cols-4 gap-2">
                  <select value={exportEntityType} onChange={(e) => setExportEntityType(e.target.value)} className="border border-gray-300 rounded px-3 py-2 text-sm">
                    <option value="users">users</option>
                    <option value="employers">employers</option>
                    <option value="seekers">seekers</option>
                    <option value="jobs">jobs</option>
                    <option value="reports">reports</option>
                    <option value="payments">payments</option>
                    <option value="gst">gst</option>
                    <option value="kyc">kyc</option>
                  </select>
                  <label className="flex items-center gap-2 text-sm px-2">
                    <input type="checkbox" checked={exportMasked} onChange={(e) => setExportMasked(e.target.checked)} />
                    Masked by default
                  </label>
                  <button onClick={() => void handleCreateExport()} className="bg-black text-white rounded px-3 py-2 text-sm">
                    Create export job
                  </button>
                  <button onClick={async () => setItems(await authedFetch('/api/v1/admin/exports?limit=100'))} className="bg-gray-900 text-white rounded px-3 py-2 text-sm">
                    Refresh
                  </button>
                </div>
              ) : null}
              {items.length === 0 ? (
                <p className="p-4 text-gray-500">No records found.</p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {activeTab === 'admin_users'
                    ? (
                      <>
                        <div className="p-4 bg-gray-50 text-xs font-semibold text-gray-600">Admin users</div>
                        {(items.find((x) => x._section === 'admins')?.rows || []).map((item: any) => (
                          <div key={item.id} className="p-4 flex items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-medium text-gray-900">{item.username} ({item.role})</p>
                              <p className="text-xs text-gray-500">{item.email || 'no email'} • {item.active ? 'active' : 'inactive'} • last login: {item.lastLoginAt || 'never'}</p>
                            </div>
                            <div className="flex gap-2">
                              <select
                                value={item.role}
                                onChange={(e) => void handleAdminRoleChange(item.id, e.target.value as any)}
                                className="border border-gray-300 rounded px-2 py-1 text-xs"
                              >
                                <option value="super_admin">super_admin</option>
                                <option value="moderator">moderator</option>
                                <option value="support_agent">support_agent</option>
                                <option value="finance_admin">finance_admin</option>
                              </select>
                              <button onClick={() => void handleAdminActiveToggle(item.id, !item.active)} className={`px-2 py-1 text-xs rounded ${item.active ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>
                                {item.active ? 'Deactivate' : 'Activate'}
                              </button>
                            </div>
                          </div>
                        ))}
                        <div className="p-4 bg-gray-50 text-xs font-semibold text-gray-600">Recent admin login history</div>
                        {(items.find((x) => x._section === 'logins')?.rows || []).map((item: any) => (
                          <div key={item.id} className="p-4 flex items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-medium text-gray-900">{item.username} • {item.success ? 'success' : 'failed'}</p>
                              <p className="text-xs text-gray-500">{item.reason || '-'} • {item.ipAddress || '-'} • {item.createdAt}</p>
                            </div>
                          </div>
                        ))}
                      </>
                    )
                    : null}
                  {items.map((item) => (
                    item?._section ? null :
                    <div key={item.id || item.at} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {activeTab === 'users' ? `${item.phone} (${item.accountType})` :
                           activeTab === 'employers' ? `${item.companyName || '(No company name)'} (${item.user?.phone || 'no phone'})` :
                           activeTab === 'seekers' ? `${item.fullName || '(No name)'} (${item.user?.phone || 'no phone'})` :
                           activeTab === 'jobs' ? item.title :
                           activeTab === 'reports' ? item.reason :
                           activeTab === 'gst' ? (item.gstNumber || item.tradeName || item.legalName) :
                           activeTab === 'payments' ? item.id :
                           activeTab === 'credits' ? `Employer: ${item.employer?.companyName || item.employer?.id}` :
                           activeTab === 'kyc' ? `${item.userId} KYC` :
                           activeTab === 'dummy' ? `${item.kind || 'dummy'} batch ${item.dummyBatchId || 'unknown'}` :
                           activeTab === 'timeline' ? `${item.type || 'event'}: ${item.message || item.action || item.note || ''}` :
                           activeTab === 'exports' ? `${item.entityType} export (${item.masked ? 'masked' : 'unmasked'})` :
                           activeTab === 'notifications' ? `${item.title || 'Alert'} (${item.severity || 'info'})` :
                           `${item.action} (${item.entityType})`}
                        </p>
                        <p className="text-xs text-gray-500 truncate">
                          {activeTab === 'users' ? `status: ${item.status}` :
                           activeTab === 'employers' ? `status: ${item.user?.status}` :
                           activeTab === 'seekers' ? `status: ${item.user?.status}` :
                           activeTab === 'jobs' ? `status: ${item.status}` :
                           activeTab === 'reports' ? `status: ${item.status}${item.escalated ? ' • escalated' : ''}${item.assignedAdminUsername ? ` • assigned: ${item.assignedAdminUsername}` : ''}` :
                           activeTab === 'gst' ? (item.isBlacklistOnly ? 'blacklisted' : `verified: ${item.verified ? 'yes' : 'no'}${item.suspicious ? ' • suspicious' : ''}`) :
                           activeTab === 'payments' ? `status: ${item.status} • webhook: ${item.webhookStatus || '-'} • retries: ${item.webhookRetryCount ?? 0}` :
                           activeTab === 'credits' ? `free quota: ${item.employer?.freeQuotaRemaining ?? '-'}` :
                           activeTab === 'kyc' ? `verified: ${item.kycVerified ? 'yes' : 'no'} • retryCount: ${item.kycRetryCount ?? 0} • supportReview: ${item.kycSupportReview ? 'yes' : 'no'} • providerEscalated: ${item.kycProviderIssueEscalated ? 'yes' : 'no'}${item.duplicateHashConflict ? ' • duplicate-conflict' : ''}` :
                           activeTab === 'dummy' ? `count: ${item._count?.dummyBatchId ?? item._count ?? '-'}` :
                           activeTab === 'timeline' ? `${item.timestamp || '-'} by ${item.actor || 'system'} (${item.actorRole || 'system'})` :
                           activeTab === 'exports' ? `status: ${item.status} • rows: ${item.rowCount ?? '-'} • by ${item.requestedByUsername}` :
                           activeTab === 'notifications' ? `${item.message || '-'} • ${item.read ? 'read' : 'unread'} • ${item.createdAt}` :
                           `${item.at} by ${item.adminUsername}`}
                        </p>
                      </div>
                      {activeTab === 'users' && isSuperAdmin ? (
                        <div className="flex gap-2">
                          <button onClick={() => void handleUserStatus(item.id, 'active')} className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded">Active</button>
                          <button onClick={() => void handleUserStatus(item.id, 'suspended')} className="px-2 py-1 text-xs bg-yellow-100 text-yellow-700 rounded">Suspend</button>
                          <button onClick={() => void handleUserStatus(item.id, 'banned')} className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded">Ban</button>
                        </div>
                      ) : null}
                      {activeTab === 'jobs' && (isSuperAdmin || isModerator) ? (
                        <div className="flex gap-2">
                          <button onClick={() => void handleJobModeration(item.id, 'approve')} className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded">Approve</button>
                          <button onClick={() => void handleJobModeration(item.id, 'review')} className="px-2 py-1 text-xs bg-yellow-100 text-yellow-700 rounded">Review</button>
                          <button onClick={() => void handleJobModeration(item.id, 'hide')} className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded">Hide</button>
                        </div>
                      ) : null}
                      {activeTab === 'payments' && (isSuperAdmin || isFinance) ? (
                        <div className="flex gap-2">
                          <button onClick={() => void handlePaymentAction(item.id, 'verify')} className="px-2 py-1 text-xs bg-[rgba(55,53,47,0.08)] text-[#37352f] rounded">Verify</button>
                          <button onClick={() => void handlePaymentAction(item.id, 'retry_webhook')} className="px-2 py-1 text-xs bg-yellow-100 text-yellow-700 rounded">Retry webhook</button>
                          <button onClick={() => void handlePaymentAction(item.id, 'mark_adjustment')} className="px-2 py-1 text-xs bg-[rgba(55,53,47,0.08)] text-[#37352f] rounded">Adjustment</button>
                          <button onClick={() => void handlePaymentAction(item.id, 'mark_refund')} className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded">Refund</button>
                        </div>
                      ) : null}
                      {activeTab === 'reports' && (isSuperAdmin || isModerator) ? (
                        <div className="flex gap-2">
                          <button onClick={() => void handleResolveReport(item.id, 'resolved')} className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded">Resolve</button>
                          <button onClick={() => void handleResolveReport(item.id, 'dismissed')} className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded">Dismiss</button>
                          <button onClick={() => void handleAssignReport(item.id)} className="px-2 py-1 text-xs bg-[rgba(55,53,47,0.08)] text-[#37352f] rounded">Assign</button>
                          <button onClick={() => void handleEscalateReport(item.id)} className="px-2 py-1 text-xs bg-orange-100 text-orange-700 rounded">Escalate</button>
                          <button onClick={() => void handleReportSafetyAction(item.id, 'reviewing')} className="px-2 py-1 text-xs bg-yellow-100 text-yellow-700 rounded">Reviewing</button>
                          <button onClick={() => void handleReportSafetyAction(item.id, 'suspend-entity')} className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded">Suspend entity</button>
                          <button onClick={() => void handleReportSafetyAction(item.id, 'reinstate-entity')} className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded">Reinstate</button>
                          <button onClick={() => void handleReportSafetyAction(item.id, 'hide-job')} className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded">Hide job</button>
                          <button onClick={() => void handleReportSafetyAction(item.id, 'unhide-job')} className="px-2 py-1 text-xs bg-emerald-100 text-emerald-700 rounded">Unhide job</button>
                          <button onClick={() => void handleReportSafetyAction(item.id, 'send-warning')} className="px-2 py-1 text-xs bg-[rgba(55,53,47,0.08)] text-[#37352f] rounded">Send warning</button>
                        </div>
                      ) : null}
                      {activeTab === 'employers' && (isSuperAdmin || isModerator) ? (
                        <div className="flex gap-2">
                          <button onClick={() => void handleEmployerStatus(item.id, 'active')} className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded">Active</button>
                          <button onClick={() => void handleEmployerStatus(item.id, 'suspended')} className="px-2 py-1 text-xs bg-yellow-100 text-yellow-700 rounded">Suspend</button>
                          <button onClick={() => void handleEmployerStatus(item.id, 'banned')} className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded">Ban</button>
                        </div>
                      ) : null}
                      {activeTab === 'seekers' && (isSuperAdmin || isModerator) ? (
                        <div className="flex gap-2">
                          <button onClick={() => void handleSeekerStatus(item.id, 'active')} className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded">Active</button>
                          <button onClick={() => void handleSeekerStatus(item.id, 'suspended')} className="px-2 py-1 text-xs bg-yellow-100 text-yellow-700 rounded">Suspend</button>
                          <button onClick={() => void handleSeekerStatus(item.id, 'banned')} className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded">Ban</button>
                        </div>
                      ) : null}
                      {activeTab === 'gst' && item.gstNumber && (isSuperAdmin || isModerator) ? (
                        <div className="flex gap-2">
                          {!item.isBlacklistOnly ? (
                            <>
                              <button onClick={() => void handleRetryGstVerification(item.gstNumber)} className="px-2 py-1 text-xs bg-[rgba(55,53,47,0.08)] text-[#37352f] rounded">Retry verify</button>
                              <button onClick={() => void handleMarkGstSuspicious(item.gstNumber)} className="px-2 py-1 text-xs bg-orange-100 text-orange-700 rounded">Mark suspicious</button>
                            </>
                          ) : null}
                          <button onClick={() => void handleUnblacklistGst(item.gstNumber)} className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded">Remove blacklist</button>
                        </div>
                      ) : null}
                      {activeTab === 'dummy' && item.dummyBatchId && isSuperAdmin ? (
                        <div className="flex gap-2">
                          <button onClick={() => void handleClearDummyBatch(item.dummyBatchId)} className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded">Clear batch</button>
                        </div>
                      ) : null}
                      {activeTab === 'exports' ? (
                        <div className="flex gap-2">
                          <button onClick={() => void handleGenerateSignedUrl(item.id)} className="px-2 py-1 text-xs bg-[rgba(55,53,47,0.08)] text-[#37352f] rounded">Signed URL</button>
                        </div>
                      ) : null}
                      {activeTab === 'notifications' ? (
                        <div className="flex gap-2">
                          {!item.read ? (
                            <button onClick={() => void handleMarkNotificationRead(item.id)} className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded">Mark read</button>
                          ) : null}
                        </div>
                      ) : null}
                      {['users', 'employers', 'seekers', 'jobs', 'reports', 'payments'].includes(activeTab) ? (
                        <div className="flex gap-2">
                          <button onClick={() => void handleViewEntityDetail(activeTab, item.id)} className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded">View detail</button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        ) : null}
      </main>
    </div>
  )
}

export default function App() {
  const location = useLocation()
  const [auth, setAuth] = useState<AuthState>(readStoredAuth)
  const [adminAuth, setAdminAuth] = useState<AdminAuthState>(readStoredAdminAuth)
  const navigate = useNavigate()

  useEffect(() => {
    setAuth(readStoredAuth())
    setAdminAuth(readStoredAdminAuth())
  }, [])

  const handleLogin = (data: AuthState) => {
    setAuth(data)
    localStorage.setItem('auth', JSON.stringify(data))
  }

  const handleLogout = () => {
    setAuth({ accessToken: null, refreshToken: null, userId: null, accountType: null })
    localStorage.removeItem('auth')
    navigate('/signin', { replace: true })
  }

  const handleAdminLogin = (state: AdminAuthState) => {
    setAdminAuth(state)
    localStorage.setItem('adminAuth', JSON.stringify(state))
  }

  const handleAdminLogout = () => {
    setAdminAuth({ accessToken: null, username: null, role: null })
    localStorage.removeItem('adminAuth')
  }

  if (location.pathname.startsWith('/admin')) {
    return (
      <Routes>
        <Route
          path="/admin/login"
          element={adminAuth.accessToken ? <AdminDashboardPage auth={adminAuth} onLogout={handleAdminLogout} /> : <AdminLoginPage onLogin={handleAdminLogin} />}
        />
        <Route
          path="/admin"
          element={adminAuth.accessToken ? <AdminDashboardPage auth={adminAuth} onLogout={handleAdminLogout} /> : <AdminLoginPage onLogin={handleAdminLogin} />}
        />
      </Routes>
    )
  }

  if (auth.accessToken) {
    return <Routes><Route path="/*" element={<Dashboard auth={auth} onLogout={handleLogout} />} /></Routes>
  }

  return (
    <Routes>
      <Route path="/signin" element={<Suspense fallback={<PageLoader />}><SignInPage onLogin={handleLogin} /></Suspense>} />
      <Route path="/signup" element={<Navigate to="/signin" replace />} />
      <Route path="*" element={<Navigate to="/signin" replace />} />
    </Routes>
  )
}
