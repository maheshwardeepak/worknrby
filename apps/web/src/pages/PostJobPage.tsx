import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { NotionDialog } from '../components/animations/MotionModal'
import { NotionButton } from '../components/ui/NotionButton'
import { apiFetchPublic, apiGet, apiPost, ApiError } from '../lib/apiClient'

interface Category {
  id: string
  name: string
}

interface Skill {
  id: string
  name: string
}

interface Location {
  id: string
  label: string
  gstId?: string
}

interface MatchedCandidate {
  id: string
  name: string
  matchScore: number
  skills: string[]
}

// Job title suggestions for autocomplete
const JOB_TITLE_SUGGESTIONS = [
  'Delivery Partner', 'Sales Executive', 'Customer Support', 'Data Entry Operator',
  'Warehouse Associate', 'Retail Sales Associate', 'Telecaller', 'Field Executive',
  'Accountant', 'Receptionist', 'Security Guard', 'Housekeeping Staff',
  'Cook', 'Waiter', 'Driver', 'Mechanic', 'Electrician', 'Plumber',
  'Software Developer', 'Digital Marketing Executive', 'HR Coordinator',
]

// Category keywords for auto-detection
const CATEGORY_KEYWORDS: Record<string, string[]> = {
  'delivery': ['delivery', 'courier', 'logistics', 'shipping'],
  'sales': ['sales', 'business development', 'bd', 'marketing'],
  'support': ['support', 'customer service', 'helpdesk', 'call center'],
  'data_entry': ['data entry', 'typing', 'clerk', 'admin'],
  'warehouse': ['warehouse', 'storekeeper', 'inventory', 'stock'],
  'retail': ['retail', 'shop', 'store', 'cashier'],
  'telecalling': ['telecaller', 'telesales', 'cold calling'],
  'field_work': ['field', 'survey', 'collection', 'verification'],
  'accounts': ['accountant', 'accounts', 'finance', 'billing'],
  'reception': ['receptionist', 'front desk', 'office assistant'],
  'security': ['security', 'guard', 'bouncer'],
  'housekeeping': ['housekeeping', 'cleaning', 'maid', 'sweeping'],
  'food_service': ['cook', 'chef', 'waiter', 'server', 'kitchen'],
  'driving': ['driver', 'chauffeur', 'bike rider'],
  'technical': ['mechanic', 'electrician', 'plumber', 'technician', 'repair'],
  'it': ['developer', 'programmer', 'software', 'web', 'app'],
  'hr': ['hr', 'human resources', 'recruitment', 'talent'],
}

// Scam/MLM/discriminatory keywords for AI screening
const SCREENING_PATTERNS = {
  phoneNumbers: /\b[\d\s-]{10,}\b/g,
  emails: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
  urls: /\bhttps?:\/\/[^\s]+/g,
  scamKeywords: ['work from home', 'earn money', 'easy money', 'no experience needed', 'guaranteed income', 'instant payout', 'mlm', 'network marketing', 'pyramid scheme', 'join now', 'limited slots'],
  mlmIndicators: ['downline', 'upline', 'referral bonus', 'passive income', 'residual income', 'unilevel', 'binary plan'],
  discriminatory: ['only males', 'only females', 'no muslims', 'no christians', 'upper caste', 'fair skin', 'good looking', 'beautiful girls', 'handsome boys'],
}

export default function PostJobPage() {
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)
  const [formDirty, setFormDirty] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [categories, setCategories] = useState<Category[]>([])
  const [locations, setLocations] = useState<Location[]>([])
  const [availableSkills, setAvailableSkills] = useState<Skill[]>([])
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [showDiscardModal, setShowDiscardModal] = useState(false)
  const [matchedCandidates, setMatchedCandidates] = useState<MatchedCandidate[]>([])
  const [screeningResult, setScreeningResult] = useState<{ status: 'pass' | 'soft_flag' | 'hard_flag'; reasons: string[] } | null>(null)
  const [titleSuggestions, setTitleSuggestions] = useState<string[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [salaryMarketRef, setSalaryMarketRef] = useState<string>('')
  const [duplicateWarning, setDuplicateWarning] = useState<{ duplicateJobId: string; similarity: number; distanceMeters: number } | null>(null)

  const [formData, setFormData] = useState({
    title: '',
    categoryId: '',
    locationId: '',
    salaryMin: '15000',
    salaryMax: '25000',
    experienceRequired: 'fresher',
    workingHoursStart: '09:30',
    workingHoursEnd: '18:30',
    workingDays: [1, 2, 3, 4, 5, 6],
    genderPreference: 'any',
    notes: '',
    skillIds: [] as string[],
  })

  useEffect(() => {
    fetchCategories()
    fetchLocations()
    
    // Handle browser back/close with dirty form
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (formDirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [formDirty])

  useEffect(() => {
    if (formData.categoryId) {
      fetchSkills(formData.categoryId)
    }
  }, [formData.categoryId])

  // Auto-detect category from title
  useEffect(() => {
    if (formData.title.length > 3 && !formData.categoryId) {
      const titleLower = formData.title.toLowerCase()
      for (const [catId, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
        if (keywords.some(kw => titleLower.includes(kw))) {
          // Find matching category
          const match = categories.find(c => c.id === catId || c.name.toLowerCase().includes(keywords[0]))
          if (match) {
            setFormData(prev => ({ ...prev, categoryId: match.id }))
            break
          }
        }
      }
    }
  }, [formData.title, formData.categoryId, categories])

  // Show salary market reference
  useEffect(() => {
    const min = parseInt(formData.salaryMin) || 0
    const max = parseInt(formData.salaryMax) || 0
    if (min > 0 && max > 0) {
      const avg = (min + max) / 2
      if (avg < 10000) setSalaryMarketRef('Below market average for most roles')
      else if (avg < 20000) setSalaryMarketRef('Competitive for entry-level positions')
      else if (avg < 35000) setSalaryMarketRef('Good range for experienced candidates')
      else setSalaryMarketRef('Premium salary range')
    } else {
      setSalaryMarketRef('')
    }
  }, [formData.salaryMin, formData.salaryMax])

  // Title autocomplete
  useEffect(() => {
    if (formData.title.length >= 2) {
      const filtered = JOB_TITLE_SUGGESTIONS.filter(t => 
        t.toLowerCase().includes(formData.title.toLowerCase())
      ).slice(0, 5)
      setTitleSuggestions(filtered)
      setShowSuggestions(filtered.length > 0)
    } else {
      setTitleSuggestions([])
      setShowSuggestions(false)
    }
  }, [formData.title])

  const fetchCategories = async () => {
    try {
      const data = await apiFetchPublic<Category[]>('/api/v1/categories')
      setCategories(data)
    } catch {
      /* ignore */
    }
  }

  const fetchLocations = async () => {
    try {
      const data = await apiGet<Location[]>('/api/v1/employer/locations')
      setLocations(data)
      if (data.length > 0 && !formData.locationId) {
        setFormData((prev) => ({ ...prev, locationId: data[0].id }))
      }
    } catch {
      /* ignore */
    }
  }

  const fetchSkills = async (categoryId: string) => {
    try {
      const data = await apiFetchPublic<Skill[]>(`/api/v1/categories/${categoryId}/skills`)
      setAvailableSkills(data)
      setFormData((prev) => ({ ...prev, skillIds: [] }))
    } catch {
      /* ignore */
    }
  }

  const screenNotes = (notes: string): { status: 'pass' | 'soft_flag' | 'hard_flag'; reasons: string[] } => {
    const reasons: string[] = []
    let status: 'pass' | 'soft_flag' | 'hard_flag' = 'pass'

    // Check for phone numbers
    if (SCREENING_PATTERNS.phoneNumbers.test(notes)) {
      reasons.push('Contains phone number(s)')
      status = 'hard_flag'
    }

    // Check for emails
    if (SCREENING_PATTERNS.emails.test(notes)) {
      reasons.push('Contains email address(es)')
      status = 'hard_flag'
    }

    // Check for URLs
    if (SCREENING_PATTERNS.urls.test(notes)) {
      reasons.push('Contains URL(s)')
      status = 'hard_flag'
    }

    // Check for scam keywords
    const lowerNotes = notes.toLowerCase()
    const foundScam = SCREENING_PATTERNS.scamKeywords.filter(kw => lowerNotes.includes(kw))
    if (foundScam.length > 0) {
      reasons.push(`Potential scam indicators: ${foundScam.join(', ')}`)
      status = 'hard_flag'
    }

    // Check for MLM indicators
    const foundMlm = SCREENING_PATTERNS.mlmIndicators.filter(kw => lowerNotes.includes(kw))
    if (foundMlm.length > 0) {
      reasons.push(`MLM indicators: ${foundMlm.join(', ')}`)
      status = status === 'hard_flag' ? 'hard_flag' : 'soft_flag'
    }

    // Check for discriminatory text
    const foundDiscrim = SCREENING_PATTERNS.discriminatory.filter(kw => lowerNotes.includes(kw))
    if (foundDiscrim.length > 0) {
      reasons.push(`Discriminatory content: ${foundDiscrim.join(', ')}`)
      status = 'hard_flag'
    }

    return { status, reasons }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    // Validate required fields
    if (!formData.title.trim()) {
      setError('Job title is required')
      return
    }
    if (!formData.categoryId) {
      setError('Category is required')
      return
    }
    if (formData.skillIds.length < 2) {
      setError('Please select at least 2 required skills')
      return
    }
    if (formData.skillIds.length > 10) {
      setError('Maximum 10 skills allowed')
      return
    }

    const salaryMin = parseInt(formData.salaryMin)
    const salaryMax = parseInt(formData.salaryMax)

    if (salaryMin <= 0) {
      setError('Minimum salary must be greater than 0')
      return
    }
    if (salaryMax < salaryMin) {
      setError('Maximum salary must be greater than or equal to minimum salary')
      return
    }
    if (salaryMin > 500000 || salaryMax > 500000) {
      setError('Salary values seem unreasonable. Please verify.')
      return
    }

    if (!formData.locationId) {
      setError('Please select a work location')
      return
    }

    if (formData.workingDays.length === 0) {
      setError('Please select at least one working day')
      return
    }

    // Screen notes if provided
    let screeningStatus: 'pass' | 'soft_flag' | 'hard_flag' = 'pass'
    let screeningReasons: string[] = []
    if (formData.notes) {
      const screening = screenNotes(formData.notes)
      screeningStatus = screening.status
      screeningReasons = screening.reasons
      setScreeningResult(screening)

      if (screeningStatus === 'hard_flag') {
        setError(`Job held for review: ${screeningReasons.join('; ')}`)
        return
      }
    }

    setLoading(true)

    try {
      const data = await apiPost<{
        matchedCandidates?: MatchedCandidate[]
        code?: string
        duplicateJobId?: string
        similarity?: number
        distanceMeters?: number
        message?: string
      }>('/api/v1/jobs', {
        title: formData.title,
        categoryId: formData.categoryId,
        locationId: formData.locationId,
        salaryMin,
        salaryMax,
        experienceRequired: formData.experienceRequired,
        workingHoursStart: formData.workingHoursStart,
        workingHoursEnd: formData.workingHoursEnd,
        workingDays: formData.workingDays,
        genderPreference: formData.genderPreference,
        notes: formData.notes || null,
        skillIds: formData.skillIds,
        closeDuplicateJobId: duplicateWarning?.duplicateJobId,
        ignoreDuplicateWarning: Boolean(duplicateWarning),
      })
      setSuccess('Job posted successfully!')
      setMatchedCandidates(data.matchedCandidates || [])
      setShowConfirmModal(true)
      setFormDirty(false)
      setDuplicateWarning(null)
    } catch (e) {
      if (e instanceof ApiError) {
        const data = e.body as {
          code?: string
          duplicateJobId?: string
          similarity?: number
          distanceMeters?: number
          message?: string
        }
        if (data?.code === 'DUPLICATE_JOB_DETECTED') {
          setDuplicateWarning({
            duplicateJobId: data.duplicateJobId!,
            similarity: data.similarity!,
            distanceMeters: data.distanceMeters!,
          })
          setError('Possible duplicate detected. Review the warning below before posting.')
        } else {
          setError(data?.message || e.message || 'Failed to post job')
        }
      } else {
        setError('Network error. Please try again.')
      }
    }
    setLoading(false)
  }

  const toggleSkill = (skillId: string) => {
    setFormData((prev) => {
      const isSelected = prev.skillIds.includes(skillId)
      if (isSelected) {
        return { ...prev, skillIds: prev.skillIds.filter((id) => id !== skillId) }
      } else {
        if (prev.skillIds.length >= 10) {
          return prev
        }
        return { ...prev, skillIds: [...prev.skillIds, skillId] }
      }
    })
  }

  const handleTitleSelect = (title: string) => {
    setFormData(prev => ({ ...prev, title }))
    setShowSuggestions(false)
  }

  const handleNavigateAway = () => {
    if (formDirty) {
      setShowDiscardModal(true)
    } else {
      navigate(-1)
    }
  }

  const handleDiscard = () => {
    setFormDirty(false)
    setShowDiscardModal(false)
    navigate(-1)
  }

  const dayOptions = [
    { value: 1, label: 'Mon' },
    { value: 2, label: 'Tue' },
    { value: 3, label: 'Wed' },
    { value: 4, label: 'Thu' },
    { value: 5, label: 'Fri' },
    { value: 6, label: 'Sat' },
    { value: 0, label: 'Sun' },
  ]

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Post a New Job</h1>
          <p className="text-gray-500 mt-1">Fill in the details to create a job listing</p>
        </div>
        <button onClick={handleNavigateAway} className="text-sm text-gray-500 hover:text-gray-700">
          ← Back
        </button>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl mb-6">{error}</div>
      )}
      {duplicateWarning && (
        <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 p-4 rounded-xl mb-6">
          <p className="font-medium">Duplicate warning</p>
          <p className="text-sm mt-1">A similar job from your account exists within {duplicateWarning.distanceMeters}m with {duplicateWarning.similarity}% title similarity.</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => void formRef.current?.requestSubmit()}
              className="px-4 py-2 bg-yellow-600 text-white rounded-lg text-sm font-medium"
            >
              Close old + post this
            </button>
            <button
              type="button"
              onClick={() => setDuplicateWarning(null)}
              className="px-4 py-2 bg-white text-yellow-700 border border-yellow-300 rounded-lg text-sm font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {success && (
        <div className="bg-green-50 text-green-600 p-4 rounded-xl mb-6">{success}</div>
      )}

      {/* Screening Result Banner */}
      {screeningResult && screeningResult.status === 'soft_flag' && (
        <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 p-4 rounded-xl mb-6">
          <p className="font-medium">⚠ Job will be posted but flagged for review</p>
          <ul className="text-sm mt-1 list-disc list-inside">
            {screeningResult.reasons.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </div>
      )}

      <form ref={formRef} onSubmit={handleSubmit} className="notion-page-card space-y-6" onChange={() => setFormDirty(true)}>
        {/* Job Title with Autocomplete */}
        <div className="relative">
          <label className="block text-sm font-medium text-gray-700 mb-1">Job Title *</label>
          <input
            type="text"
            required
            minLength={3}
            maxLength={200}
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            onFocus={() => formData.title.length >= 2 && setShowSuggestions(titleSuggestions.length > 0)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
            placeholder="e.g., Delivery Partner, Sales Executive"
            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
          />
          {showSuggestions && (
            <div className="absolute z-10 w-full bg-white border border-gray-200 rounded-xl shadow-lg mt-1">
              {titleSuggestions.map((title) => (
                <button
                  key={title}
                  type="button"
                  onMouseDown={() => handleTitleSelect(title)}
                  className="w-full text-left px-4 py-2 hover:bg-[rgba(55,53,47,0.06)] text-sm"
                >
                  {title}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Category */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
          <select
            required
            value={formData.categoryId}
            onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
          >
            <option value="">Select a category</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
          <p className="text-xs text-gray-400 mt-1">Category auto-detected from title. You can override.</p>
        </div>

        {/* Skills */}
        {formData.categoryId && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Required Skills * (select 2-10)
            </label>
            {availableSkills.length === 0 ? (
              <p className="text-sm text-gray-500">Loading skills...</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {availableSkills.map((skill) => (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => toggleSkill(skill.id)}
                    className={`px-3 py-2 rounded-lg text-sm font-medium transition ${
                      formData.skillIds.includes(skill.id)
                        ? 'bg-[#37352f] text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {skill.name}
                  </button>
                ))}
              </div>
            )}
            <p className={`text-xs mt-2 ${formData.skillIds.length < 2 ? 'text-red-500' : 'text-gray-500'}`}>
              Selected: {formData.skillIds.length} / 10 (minimum 2 required)
            </p>
          </div>
        )}

        {/* Work Location */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Work Location *</label>
          <select
            required
            value={formData.locationId}
            onChange={(e) => setFormData({ ...formData, locationId: e.target.value })}
            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
          >
            <option value="">Select a location</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>{loc.label}{loc.gstId ? ' ✓' : ''}</option>
            ))}
          </select>
          <p className="text-xs text-gray-400 mt-1">Location must be linked to verified GST. Add locations from Profile.</p>
        </div>

        {/* Salary */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Min Salary (₹) *</label>
            <input
              type="number"
              required
              min="1"
              max="500000"
              value={formData.salaryMin}
              onChange={(e) => setFormData({ ...formData, salaryMin: e.target.value })}
              placeholder="15000"
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Max Salary (₹) *</label>
            <input
              type="number"
              required
              min="1"
              max="500000"
              value={formData.salaryMax}
              onChange={(e) => setFormData({ ...formData, salaryMax: e.target.value })}
              placeholder="25000"
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
            />
          </div>
        </div>
        {salaryMarketRef && (
          <p className="text-xs text-blue-600 -mt-2">💡 {salaryMarketRef}</p>
        )}

        {/* Experience */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Experience Required</label>
          <select
            value={formData.experienceRequired}
            onChange={(e) => setFormData({ ...formData, experienceRequired: e.target.value })}
            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
          >
            <option value="fresher">Fresher</option>
            <option value="one_to_two">1-2 Years</option>
            <option value="two_to_five">2-5 Years</option>
            <option value="any">Any</option>
          </select>
        </div>

        {/* Working Hours */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
            <input
              type="time"
              required
              value={formData.workingHoursStart}
              onChange={(e) => setFormData({ ...formData, workingHoursStart: e.target.value })}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
            <input
              type="time"
              required
              value={formData.workingHoursEnd}
              onChange={(e) => setFormData({ ...formData, workingHoursEnd: e.target.value })}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
            />
          </div>
        </div>

        {/* Working Days */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Working Days *</label>
          <div className="flex flex-wrap gap-2">
            {dayOptions.map((day) => (
              <button
                key={day.value}
                type="button"
                onClick={() => {
                  const days = formData.workingDays.includes(day.value)
                    ? formData.workingDays.filter((d) => d !== day.value)
                    : [...formData.workingDays, day.value]
                  setFormData({ ...formData, workingDays: days })
                }}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition ${
                  formData.workingDays.includes(day.value)
                    ? 'bg-[#37352f] text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {day.label}
              </button>
            ))}
          </div>
        </div>

        {/* Gender Preference */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Gender Preference</label>
          <select
            value={formData.genderPreference}
            onChange={(e) => setFormData({ ...formData, genderPreference: e.target.value })}
            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
          >
            <option value="any">Any</option>
            <option value="male">Male Only</option>
            <option value="female">Female Only</option>
          </select>
        </div>

        {/* Notes with Character Counter */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Additional Notes</label>
          <textarea
            rows={3}
            maxLength={500}
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder="Any additional requirements or benefits..."
            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none resize-none"
          />
          <p className={`text-xs mt-1 ${formData.notes.length > 450 ? 'text-orange-500' : 'text-gray-400'}`}>
            {formData.notes.length}/500 characters
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4 pt-4">
          <button
            type="button"
            onClick={handleNavigateAway}
            className="flex-1 px-6 py-3 border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!formData.locationId || loading}
            className="flex-1 px-6 py-3 bg-[#37352f] text-white rounded-xl font-medium hover:bg-[#2f2d28] transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Posting...' : 'Post Job'}
          </button>
        </div>
      </form>

      <NotionDialog
        open={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title="Job Posted Successfully!"
        description="Your job is now live and visible to candidates."
      >
        {matchedCandidates.length > 0 && (
          <div className="mb-4">
            <p className="text-sm font-medium text-[#37352f] mb-2">{matchedCandidates.length} matched candidates found:</p>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {matchedCandidates.slice(0, 5).map((c) => (
                <div key={c.id} className="flex items-center justify-between p-2 bg-[rgba(55,53,47,0.04)] rounded-md">
                  <span className="text-sm">{c.name}</span>
                  <span className="text-xs text-emerald-700 font-medium">{c.matchScore}% match</span>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="flex gap-2">
          <NotionButton variant="secondary" fullWidth onClick={() => { setShowConfirmModal(false); navigate('/my-jobs') }}>My Jobs</NotionButton>
          <NotionButton fullWidth onClick={() => { setShowConfirmModal(false); navigate('/dashboard') }}>View Candidates</NotionButton>
        </div>
      </NotionDialog>

      <NotionDialog
        open={showDiscardModal}
        onClose={() => setShowDiscardModal(false)}
        title="Discard Draft?"
        description="You have unsaved changes. Are you sure you want to leave?"
        maxWidth="sm"
      >
        <div className="flex gap-2">
          <NotionButton variant="secondary" fullWidth onClick={() => setShowDiscardModal(false)}>Stay</NotionButton>
          <NotionButton variant="danger" fullWidth onClick={handleDiscard}>Discard</NotionButton>
        </div>
      </NotionDialog>
    </div>
  )
}
