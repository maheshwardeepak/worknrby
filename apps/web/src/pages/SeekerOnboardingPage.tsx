import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { forwardGeocodeArea, isPlaceholderAreaName, reverseGeocodeArea } from '../lib/geocoding'
import { parseApiMessage, toast } from '../lib/toast'
import { apiFetchPublic, apiGet, apiPut, apiPost, ApiError } from '../lib/apiClient'

type ApiCategory = { id: string; name: string; slug: string }
type ApiSkill = { id: string; name: string; slug: string }

const EDUCATION_OPTIONS = [
  'Below 10th',
  '10th Pass',
  '12th Pass',
  'Diploma',
  'Graduate (B.A./B.Com/B.Sc/BBA/BCA)',
  'Post-Graduate (M.A./M.Com/MBA/MCA)',
  'Professional Degree (CA/CS/CMA/LLB)',
]

const EXPERIENCE_OPTIONS = [
  { value: 'fresher', label: 'No experience (Fresher)' },
  { value: 'less_than_1', label: 'Less than 1 year' },
  { value: '1-2', label: '1-2 years' },
  { value: '2-5', label: '2-5 years' },
  { value: '5+', label: '5+ years' },
]

const EXPERIENCE_LEVEL_MONTHS: Record<string, number> = {
  fresher: 0,
  less_than_1: 6,
  '1-2': 18,
  '2-5': 42,
  '5+': 72,
}

interface OnboardingData {
  fullName: string
  latitude: number | null
  longitude: number | null
  areaName: string
  experienceLevel: string
  experiences: Array<{ designation: string; company: string; durationMonths: number }>
  education: string
  selectedCategories: string[]
  selectedSkillIds: string[]
  expectedSalaryMin: number
  expectedSalaryMax: number
  designation: string
}

function formatApiError(message: unknown): string {
  if (Array.isArray(message)) return message.join('. ')
  if (typeof message === 'string') return message
  return 'Failed to save profile'
}

function buildExperiencesPayload(data: OnboardingData) {
  const primaryDesignation = data.designation.trim()

  const fromForm = data.experiences
    .map((exp, index) => ({
      designation: (exp.designation || (index === 0 ? primaryDesignation : '')).trim(),
      companyName: (exp.company || '').trim(),
      durationMonths: exp.durationMonths || 0,
      isCurrent: index === 0,
    }))
    .filter((exp) => exp.designation.length > 0)

  if (fromForm.length > 0) {
    return fromForm
  }

  if (primaryDesignation) {
    return [
      {
        designation: primaryDesignation,
        companyName: '',
        durationMonths: data.experienceLevel === 'fresher' ? 0 : EXPERIENCE_LEVEL_MONTHS[data.experienceLevel] ?? 0,
        isCurrent: true,
      },
    ]
  }

  return []
}

type Step = 'name' | 'location' | 'experience' | 'education' | 'skills' | 'salary' | 'designation' | 'complete'

export default function SeekerOnboardingPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('name')
  const [loading, setLoading] = useState(false)
  const [locating, setLocating] = useState(false)
  const [locationConfirmed, setLocationConfirmed] = useState(false)
  const [apiCategories, setApiCategories] = useState<ApiCategory[]>([])
  const [skillsByCategory, setSkillsByCategory] = useState<Record<string, ApiSkill[]>>({})
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [error, setError] = useState('')
  const lastToastedError = useRef('')
  const [startTime] = useState(Date.now())

  const [data, setData] = useState<OnboardingData>({
    fullName: '',
    latitude: null,
    longitude: null,
    areaName: '',
    experienceLevel: 'fresher',
    experiences: [],
    education: '',
    selectedCategories: [],
    selectedSkillIds: [],
    expectedSalaryMin: 10000,
    expectedSalaryMax: 20000,
    designation: '',
  })

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const data = await apiFetchPublic<ApiCategory[]>('/api/v1/categories')
        setApiCategories(data)
      } catch {
        setError('Could not load skill categories. Check your connection and refresh.')
      } finally {
        setCategoriesLoading(false)
      }
    }
    void loadCategories()
  }, [])

  const loadSkillsForCategory = async (categoryId: string): Promise<ApiSkill[]> => {
    if (skillsByCategory[categoryId]) return skillsByCategory[categoryId]
    try {
      const skills = await apiFetchPublic<ApiSkill[]>(`/api/v1/categories/${categoryId}/skills`)
      setSkillsByCategory((prev) => ({ ...prev, [categoryId]: skills }))
      return skills
    } catch {
      /* ignore — user can retry by toggling category */
    }
    return []
  }

  useEffect(() => {
    if (error && error !== lastToastedError.current) {
      lastToastedError.current = error
      if (error.startsWith('Note:')) {
        toast.error(error.replace(/^Note:\s*/, ''))
      } else {
        toast.error(error)
      }
    }
    if (!error) {
      lastToastedError.current = ''
    }
  }, [error])

  // Check if user is already complete
  useEffect(() => {
    const checkProfile = async () => {
      try {
        const user = await apiGet<{
          accountType?: string
          seekerProfile?: {
            profileComplete?: boolean
            fullName?: string
            latitude?: number
            longitude?: number
            areaName?: string
            expectedSalaryMin?: number
            expectedSalaryMax?: number
          }
        }>('/api/v1/auth/me')
        if (user.accountType !== 'jobseeker') {
          navigate('/dashboard')
          return
        }
        if (user.seekerProfile?.profileComplete) {
          navigate('/jobs')
          return
        }
        if (user.seekerProfile) {
          const areaName = user.seekerProfile.areaName || ''
          const hasCoords = user.seekerProfile.latitude != null && user.seekerProfile.longitude != null
          setData((prev) => ({
            ...prev,
            fullName: user.seekerProfile!.fullName || prev.fullName,
            latitude: user.seekerProfile!.latitude ?? prev.latitude,
            longitude: user.seekerProfile!.longitude ?? prev.longitude,
            areaName: isPlaceholderAreaName(areaName) ? '' : areaName,
            expectedSalaryMin: user.seekerProfile!.expectedSalaryMin || prev.expectedSalaryMin,
            expectedSalaryMax: user.seekerProfile!.expectedSalaryMax || prev.expectedSalaryMax,
          }))
          if (hasCoords && !isPlaceholderAreaName(areaName)) {
            setLocationConfirmed(true)
          }
        }
      } catch {
        /* ignore */
      }
    }
    checkProfile()
  }, [navigate])

  const updateData = (updates: Partial<OnboardingData>) => {
    setData(prev => ({ ...prev, ...updates }))
  }

  const handleNext = async () => {
    setError('')

    // Validate current step
    switch (step) {
      case 'name':
        if (data.fullName.length < 2) {
          setError('Name must be at least 2 characters')
          return
        }
        if (!/^[a-zA-Z\s]+$/.test(data.fullName)) {
          setError('Name should not contain numbers or special characters')
          return
        }
        break
      case 'location': {
        if (locating) {
          setError('Please wait while we detect your area name…')
          return
        }
        if (isPlaceholderAreaName(data.areaName)) {
          setError('Use current location or enter your area (e.g. Mansarovar, Jaipur)')
          return
        }

        if (!data.latitude || !data.longitude) {
          setLocating(true)
          const geocoded = await forwardGeocodeArea(data.areaName)
          setLocating(false)
          if (!geocoded) {
            setError('Could not find that area. Try a nearby landmark, locality, or city name.')
            return
          }
          updateData({
            latitude: geocoded.latitude,
            longitude: geocoded.longitude,
            areaName: geocoded.areaName,
          })
          setLocationConfirmed(true)
        }
        break
      }
      case 'experience':
        if (!data.experienceLevel) {
          setError('Please select your experience level')
          return
        }
        break
      case 'education':
        if (!data.education) {
          setError('Please select your education level')
          return
        }
        break
      case 'skills':
        if (data.selectedCategories.length === 0) {
          setError('Please select at least one skill category')
          return
        }
        if (data.selectedSkillIds.length < 3) {
          setError('Please select at least 3 skills')
          return
        }
        if (data.selectedSkillIds.length > 15) {
          setError('Maximum 15 skills allowed')
          return
        }
        break
      case 'salary':
        if (data.expectedSalaryMin <= 0 || data.expectedSalaryMax < data.expectedSalaryMin) {
          setError('Please enter valid salary range')
          return
        }
        break
      case 'designation':
        if (!data.designation) {
          setError('Please enter a designation')
          return
        }
        break
    }

    // Move to next step
    const steps: Step[] = ['name', 'location', 'experience', 'education', 'skills', 'salary', 'designation', 'complete']
    const currentIndex = steps.indexOf(step)
    if (currentIndex < steps.length - 1) {
      setStep(steps[currentIndex + 1])
    }
  }

  const handleBack = () => {
    const steps: Step[] = ['name', 'location', 'experience', 'education', 'skills', 'salary', 'designation', 'complete']
    const currentIndex = steps.indexOf(step)
    if (currentIndex > 0) {
      setStep(steps[currentIndex - 1])
    }
  }

  const handleGetLocation = () => {
    if (!('geolocation' in navigator)) {
      setError('Geolocation is not supported by your browser')
      return
    }

    setError('')
    setLocating(true)
    setLocationConfirmed(false)

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords
        updateData({
          latitude,
          longitude,
          areaName: 'Detecting your area…',
        })

        const geocoded = await reverseGeocodeArea(latitude, longitude)
        setLocating(false)

        if (geocoded) {
          updateData({
            latitude: geocoded.latitude,
            longitude: geocoded.longitude,
            areaName: geocoded.areaName,
          })
          setLocationConfirmed(true)
        } else {
          updateData({
            latitude,
            longitude,
            areaName: '',
          })
          setError('Got your GPS coordinates but could not detect the area name. Please type your locality below.')
        }
      },
      (geoError) => {
        setLocating(false)
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setError('Location permission denied. Allow location access or enter your area manually.')
        } else {
          setError('Could not get location. Please enable GPS or enter your area manually.')
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    )
  }

  const handleManualAreaChange = (value: string) => {
    setLocationConfirmed(false)
    updateData({
      areaName: value,
      latitude: null,
      longitude: null,
    })
  }

  const toggleCategory = async (categoryId: string) => {
    const isSelected = data.selectedCategories.includes(categoryId)

    if (!isSelected && data.selectedCategories.length >= 3) {
      setError('Maximum 3 categories allowed')
      return
    }

    const categorySkills = await loadSkillsForCategory(categoryId)
    const skillIdsInCategory = new Set(categorySkills.map((skill) => skill.id))

    setData((prev) => {
      const removing = prev.selectedCategories.includes(categoryId)
      const newCategories = removing
        ? prev.selectedCategories.filter((id) => id !== categoryId)
        : [...prev.selectedCategories, categoryId]

      const newSkillIds = removing
        ? prev.selectedSkillIds.filter((id) => !skillIdsInCategory.has(id))
        : prev.selectedSkillIds

      return {
        ...prev,
        selectedCategories: newCategories,
        selectedSkillIds: newSkillIds,
      }
    })
  }

  const toggleSkill = (skillId: string) => {
    setData((prev) => {
      const isSelected = prev.selectedSkillIds.includes(skillId)
      if (!isSelected && prev.selectedSkillIds.length >= 15) {
        setError('Maximum 15 skills allowed')
        return prev
      }
      return {
        ...prev,
        selectedSkillIds: isSelected
          ? prev.selectedSkillIds.filter((id) => id !== skillId)
          : [...prev.selectedSkillIds, skillId],
      }
    })
  }

  const handleSubmit = async () => {
    setLoading(true)
    setError('')

    try {
      if (data.selectedSkillIds.length < 3) {
        setError('Please select at least 3 skills before continuing.')
        setLoading(false)
        return
      }

      const experiences = buildExperiencesPayload(data)
      if (experiences.length === 0) {
        setError('Please enter your current or target role (designation).')
        setLoading(false)
        return
      }

      await apiPut('/api/v1/seeker/profile', {
        fullName: data.fullName,
        latitude: data.latitude,
        longitude: data.longitude,
        areaName: data.areaName,
        totalExperienceMonths: calculateTotalExperience(),
        expectedSalaryMin: data.expectedSalaryMin,
        expectedSalaryMax: data.expectedSalaryMax,
        education: data.education ? [{ degree: data.education }] : [],
        skills: data.selectedSkillIds,
        experiences,
      })

      const endTime = Date.now()
      const onboardingTimeSeconds = Math.round((endTime - startTime) / 1000)
      apiPost('/api/v1/seeker/onboarding-complete', { timeSeconds: onboardingTimeSeconds }).catch(() => {})

      toast.success('Profile created! Browse jobs near you.')
      navigate('/jobs')
    } catch (e) {
      if (e instanceof ApiError) {
        setError(parseApiMessage(e.body as object, e.message))
      } else {
        setError('Network error. Please try again.')
      }
    }
    setLoading(false)
  }

  const calculateTotalExperience = (): number => {
    if (data.experienceLevel === 'fresher') return 0
    const fromExperiences = data.experiences.reduce((sum, exp) => sum + (exp.durationMonths || 0), 0)
    if (fromExperiences > 0) return fromExperiences
    return EXPERIENCE_LEVEL_MONTHS[data.experienceLevel] ?? 0
  }

  const addExperience = () => {
    setData(prev => ({
      ...prev,
      experiences: [...prev.experiences, { designation: '', company: '', durationMonths: 6 }],
    }))
  }

  const updateExperience = (index: number, field: string, value: any) => {
    setData(prev => ({
      ...prev,
      experiences: prev.experiences.map((exp, i) => 
        i === index ? { ...exp, [field]: value } : exp
      ),
    }))
  }

  const removeExperience = (index: number) => {
    setData(prev => ({
      ...prev,
      experiences: prev.experiences.filter((_, i) => i !== index),
    }))
  }

  const getSuggestedDesignations = (): string[] => {
    const suggestions: string[] = []
    const selectedSlugs = apiCategories
      .filter((cat) => data.selectedCategories.includes(cat.id))
      .map((cat) => cat.slug)

    for (const slug of selectedSlugs) {
      switch (slug) {
        case 'retail-sales':
          suggestions.push('Sales Executive', 'Shop Assistant', 'Cashier')
          break
        case 'office-admin':
          suggestions.push('Data Entry Operator', 'Receptionist', 'Office Assistant')
          break
        case 'delivery-logistics':
          suggestions.push('Delivery Executive', 'Delivery Partner', 'Rider')
          break
        case 'hospitality-food':
          suggestions.push('Waiter', 'Kitchen Helper', 'Counter Staff')
          break
        case 'driving':
          suggestions.push('Driver', 'Chauffeur', 'Delivery Driver')
          break
        case 'security':
          suggestions.push('Security Guard', 'Gate Keeper')
          break
        case 'healthcare-support':
          suggestions.push('Nurse Assistant', 'Clinic Helper')
          break
        case 'education-tutoring':
          suggestions.push('Home Tutor', 'Teaching Assistant')
          break
        default:
          suggestions.push('Executive', 'Assistant', 'Coordinator')
      }
    }

    return [...new Set(suggestions)].slice(0, 4)
  }

  const renderStepIndicator = () => {
    const steps: Step[] = ['name', 'location', 'experience', 'education', 'skills', 'salary', 'designation']
    const currentIndex = steps.indexOf(step)
    
    return (
      <div className="flex items-center justify-center gap-2 mb-8">
        {steps.map((s, i) => (
          <div key={s} className="flex items-center">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
              i <= currentIndex ? 'bg-[#37352f] text-white' : 'bg-gray-200 text-gray-500'
            }`}>
              {i + 1}
            </div>
            {i < steps.length - 1 && (
              <div className={`w-8 h-0.5 ${i < currentIndex ? 'bg-[#37352f]' : 'bg-gray-200'}`} />
            )}
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-lg mx-auto">
        {step !== 'complete' && renderStepIndicator()}

        <div className="notion-page-card">
          {step === 'name' && (
            <div>
              <h2 className="text-xl font-semibold mb-2">What's your name?</h2>
              <p className="text-gray-500 mb-6">Enter your full name as it appears on your ID</p>
              <input
                type="text"
                value={data.fullName}
                onChange={(e) => updateData({ fullName: e.target.value })}
                placeholder="Enter your full name"
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
              />
            </div>
          )}

          {step === 'location' && (
            <div>
              <h2 className="text-xl font-semibold mb-2">Where do you live?</h2>
              <p className="text-gray-500 mb-6">We'll show jobs within 10 minutes of your home</p>

              <button
                type="button"
                onClick={handleGetLocation}
                disabled={locating}
                className="w-full py-3 bg-[#37352f] text-white rounded-xl font-medium hover:bg-[#2f2d28] transition mb-4 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {locating ? (
                  <>
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Detecting your location…
                  </>
                ) : (
                  <>📍 Use current location</>
                )}
              </button>

              {locationConfirmed && data.latitude !== null && data.longitude !== null && !isPlaceholderAreaName(data.areaName) && (
                <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-4">
                  <p className="text-sm text-green-800 font-medium">Location detected</p>
                  <p className="text-green-900 mt-1">{data.areaName}</p>
                  <p className="text-xs text-green-700/80 mt-1">
                    Coordinates saved for nearby job matching
                  </p>
                </div>
              )}

              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center" aria-hidden>
                  <div className="w-full border-t border-gray-200" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-gray-400">or enter manually</span>
                </div>
              </div>

              <div>
                <label htmlFor="manual-area" className="block text-sm font-medium text-gray-700 mb-1">
                  Area / locality name
                </label>
                <input
                  id="manual-area"
                  type="text"
                  value={isPlaceholderAreaName(data.areaName) ? '' : data.areaName}
                  onChange={(e) => handleManualAreaChange(e.target.value)}
                  placeholder="e.g. Mansarovar, Jaipur"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
                />
                <p className="text-xs text-gray-500 mt-2">
                  We'll look up coordinates when you continue — no need to enter latitude or longitude.
                </p>
              </div>
            </div>
          )}

          {step === 'experience' && (
            <div>
              <h2 className="text-xl font-semibold mb-2">How much work experience do you have?</h2>
              <p className="text-gray-500 mb-6">Select the option that best describes you</p>
              
              <div className="space-y-3 mb-6">
                {EXPERIENCE_OPTIONS.map((opt) => (
                  <label key={opt.value} className="flex items-center gap-3 p-3 border border-gray-200 rounded-xl cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="experience"
                      value={opt.value}
                      checked={data.experienceLevel === opt.value}
                      onChange={(e) => {
                        const level = e.target.value
                        if (level === 'fresher') {
                          updateData({ experienceLevel: level, experiences: [] })
                          return
                        }
                        updateData({
                          experienceLevel: level,
                          experiences:
                            data.experiences.length > 0
                              ? data.experiences
                              : [{ designation: '', company: '', durationMonths: 6 }],
                        })
                      }}
                      className="w-4 h-4 text-[#37352f]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              {data.experienceLevel !== 'fresher' && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-medium">Work Experience</h3>
                    <button onClick={addExperience} className="text-sm text-[#37352f] hover:underline">+ Add</button>
                  </div>
                  
                  {data.experiences.map((exp, index) => (
                    <div key={index} className="bg-gray-50 rounded-xl p-4 mb-3">
                      <div className="flex justify-between items-start mb-2">
                        <span className="text-sm font-medium">Experience {index + 1}</span>
                        {data.experiences.length > 1 && (
                          <button onClick={() => removeExperience(index)} className="text-red-500 text-sm">Remove</button>
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder="Designation"
                        value={exp.designation}
                        onChange={(e) => updateExperience(index, 'designation', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg mb-2 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Company Name"
                        value={exp.company}
                        onChange={(e) => updateExperience(index, 'company', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg mb-2 text-sm"
                      />
                      <input
                        type="number"
                        placeholder="Duration (months)"
                        value={exp.durationMonths}
                        onChange={(e) => updateExperience(index, 'durationMonths', parseInt(e.target.value) || 0)}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 'education' && (
            <div>
              <h2 className="text-xl font-semibold mb-2">What's your highest education?</h2>
              <p className="text-gray-500 mb-6">Select your qualification level</p>
              
              <div className="space-y-2">
                {EDUCATION_OPTIONS.map((edu) => (
                  <label key={edu} className="flex items-center gap-3 p-3 border border-gray-200 rounded-xl cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="education"
                      value={edu}
                      checked={data.education === edu}
                      onChange={(e) => updateData({ education: e.target.value })}
                      className="w-4 h-4 text-[#37352f]"
                    />
                    <span>{edu}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {step === 'skills' && (
            <div>
              <h2 className="text-xl font-semibold mb-2">What are you good at?</h2>
              <p className="text-gray-500 mb-4">Select up to 3 categories, then pick your skills</p>

              {categoriesLoading ? (
                <p className="text-sm text-gray-500 py-6 text-center">Loading categories…</p>
              ) : apiCategories.length === 0 ? (
                <p className="text-sm text-red-600 py-4">
                  No categories available. Please refresh or contact support.
                </p>
              ) : (
                <>
                  <div className="mb-6">
                    <h3 className="text-sm font-medium text-gray-700 mb-2">Skill categories (max 3)</h3>
                    <div className="flex flex-wrap gap-2">
                      {apiCategories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => void toggleCategory(cat.id)}
                          className={`px-3 py-1.5 rounded-full text-sm transition ${
                            data.selectedCategories.includes(cat.id)
                              ? 'bg-[#37352f] text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          {cat.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {data.selectedCategories.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-gray-700 mb-2">
                        Skills ({data.selectedSkillIds.length}/15 selected, min 3)
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {data.selectedCategories.flatMap((catId) => {
                          const skills = skillsByCategory[catId]
                          if (!skills) {
                            return [
                              <span key={`loading-${catId}`} className="text-xs text-gray-400 px-2 py-1">
                                Loading skills…
                              </span>,
                            ]
                          }
                          return skills.map((skill) => (
                            <button
                              key={skill.id}
                              type="button"
                              onClick={() => toggleSkill(skill.id)}
                              className={`px-3 py-1.5 rounded-full text-sm transition ${
                                data.selectedSkillIds.includes(skill.id)
                                  ? 'bg-[#37352f] text-white'
                                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                              }`}
                            >
                              {skill.name}
                            </button>
                          ))
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {step === 'salary' && (
            <div>
              <h2 className="text-xl font-semibold mb-2">Expected Monthly Salary</h2>
              <p className="text-gray-500 mb-6">What salary are you looking for?</p>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Minimum (₹)</label>
                  <input
                    type="number"
                    value={data.expectedSalaryMin}
                    onChange={(e) => updateData({ expectedSalaryMin: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Maximum (₹)</label>
                  <input
                    type="number"
                    value={data.expectedSalaryMax}
                    onChange={(e) => updateData({ expectedSalaryMax: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
                  />
                </div>
                
                <div className="bg-[rgba(55,53,47,0.06)] rounded-md p-4">
                  <p className="text-sm text-blue-700">
                    💡 Based on your profile, similar candidates in Jaipur earn ₹10,000-₹18,000/month
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 'designation' && (
            <div>
              <h2 className="text-xl font-semibold mb-2">Preferred Job Role</h2>
              <p className="text-gray-500 mb-6">What role best describes what you're looking for?</p>
              
              {getSuggestedDesignations().length > 0 && (
                <div className="mb-4">
                  <p className="text-sm text-gray-600 mb-2">Suggested based on your skills:</p>
                  <div className="flex flex-wrap gap-2">
                    {getSuggestedDesignations().map((desig) => (
                      <button
                        key={desig}
                        onClick={() => updateData({ designation: desig })}
                        className={`px-4 py-2 rounded-xl text-sm transition ${
                          data.designation === desig
                            ? 'bg-[#37352f] text-white'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {desig}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Or enter custom role</label>
                <input
                  type="text"
                  value={data.designation}
                  onChange={(e) => updateData({ designation: e.target.value })}
                  placeholder="e.g., Telecaller, Data Entry Operator"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
                />
              </div>
            </div>
          )}

          {step === 'complete' && (
            <div className="text-center">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-xl font-semibold mb-2">You're all set!</h2>
              <p className="text-gray-500 mb-6">Your profile is complete. Let's find some jobs for you.</p>
              
              <div className="bg-gray-50 rounded-xl p-4 mb-6 text-left">
                <h3 className="font-medium mb-2">Profile Summary</h3>
                <div className="text-sm text-gray-600 space-y-1">
                  <p>👤 {data.fullName}</p>
                  <p>📍 {data.areaName}</p>
                  <p>💼 {data.experienceLevel === 'fresher' ? 'Fresher' : `${calculateTotalExperience()} months experience`}</p>
                  <p>🎓 {data.education}</p>
                  <p>🛠️ {data.selectedSkillIds.length} skills selected</p>
                  <p>💰 ₹{data.expectedSalaryMin.toLocaleString()} - ₹{data.expectedSalaryMax.toLocaleString()}</p>
                  <p>🏷️ {data.designation}</p>
                </div>
              </div>
            </div>
          )}

          <div className="flex gap-3 mt-6">
            {step !== 'name' && step !== 'complete' && (
              <button
                onClick={handleBack}
                className="flex-1 py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50 transition"
              >
                Back
              </button>
            )}
            
            {step !== 'complete' ? (
              <button
                onClick={() => void handleNext()}
                disabled={loading || locating}
                className="flex-1 py-3 bg-[#37352f] text-white rounded-xl font-semibold hover:bg-[#2f2d28] transition disabled:opacity-50"
              >
                {locating ? 'Please wait…' : step === 'designation' ? 'Review Profile' : 'Continue'}
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="flex-1 py-3 bg-green-600 text-white rounded-xl font-semibold hover:bg-green-700 transition disabled:opacity-50"
              >
                {loading ? 'Saving...' : 'Start Finding Jobs!'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}