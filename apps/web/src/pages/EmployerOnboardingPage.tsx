import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { MotionModal } from '../components/animations/MotionModal'
import { NotionButton } from '../components/ui/NotionButton'
import { parseApiMessage } from '../lib/toast'
import { apiGet, apiPut, apiPost, ApiError } from '../lib/apiClient'

interface GstVerificationResult {
  valid: boolean
  gstin: string
  legalName: string
  tradeName: string
  status: string
  companyType: string
  registrationDate: string
}

interface OfficeLocation {
  id: string
  label: string
  latitude: number
  longitude: number
  areaName?: string
  address?: string
  gstId?: string
}

export default function EmployerOnboardingPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<'gst' | 'company' | 'location'>('gst')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // GST step state
  const [gstin, setGstin] = useState('')
  const [gstError, setGstError] = useState('')
  const [gstVerified, setGstVerified] = useState<GstVerificationResult | null>(null)
  const [gstVerifying, setGstVerifying] = useState(false)

  // Company step state
  const [companyAlias, setCompanyAlias] = useState('')
  const [contactName, setContactName] = useState('')
  const [contactEmail, setContactEmail] = useState('')

  // Location step state
  const [offices, setOffices] = useState<OfficeLocation[]>([])
  const [currentOffice, setCurrentOffice] = useState<Partial<OfficeLocation>>({
    label: 'Main Office',
  })
  const [showMapPicker, setShowMapPicker] = useState(false)

  useEffect(() => {
    // Check if user is already an employer with profile
    checkExistingProfile()
  }, [])

  const checkExistingProfile = async () => {
    try {
      const auth = JSON.parse(localStorage.getItem('auth') || '{}')
      if (!auth.accessToken) {
        navigate('/signin')
        return
      }

      const data = await apiGet<{ companyName?: string; locations?: unknown[] }>('/api/v1/employer/profile')
      if (data?.companyName && data.locations?.length) {
        navigate('/dashboard')
      }
    } catch {
      /* ignore */
    }
  }

  // GST format validation
  const validateGstFormat = (gstin: string): boolean => {
    const regex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i
    return regex.test(gstin)
  }

  const handleGstChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15)
    setGstin(value)
    setGstError('')
  }

  const handleVerifyGst = async () => {
    if (gstin.length !== 15) {
      setGstError('GSTIN must be exactly 15 characters')
      return
    }

    if (!validateGstFormat(gstin)) {
      setGstError('Invalid GSTIN format. Format: 2 digits + 5 letters + 4 digits + 1 letter + 1 digit/letter + Z + 1 digit/letter')
      return
    }

    setGstVerifying(true)
    setGstError('')

    try {
      const data = await apiPost<GstVerificationResult>('/api/v1/gst/verify', { gstin })
      setGstVerified(data)
      setCompanyAlias(data.tradeName || data.legalName)
      setStep('company')
    } catch (e) {
      if (e instanceof ApiError) {
        setGstError(parseApiMessage(e.body as object, e.message))
      } else {
        setGstError('Network error. Please try again.')
      }
    } finally {
      setGstVerifying(false)
    }
  }

  const handleContinueToLocation = () => {
    if (!contactName.trim()) {
      setError('Contact name is required')
      return
    }
    setError('')
    setStep('location')
  }

  const handlePickLocation = () => {
    // For now, use browser geolocation as fallback for Mapbox
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCurrentOffice((prev) => ({
            ...prev,
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }))
          setShowMapPicker(false)
        },
        (err) => {
          console.error('Geolocation error:', err)
          // Default to Jaipur coordinates
          setCurrentOffice((prev) => ({
            ...prev,
            latitude: 26.9124,
            longitude: 75.7873,
          }))
          setShowMapPicker(false)
        }
      )
    }
  }

  const handleAddOffice = () => {
    if (!currentOffice.latitude || !currentOffice.longitude) {
      setError('Please select a location on the map')
      return
    }

    const newOffice: OfficeLocation = {
      id: Date.now().toString(),
      label: currentOffice.label || 'Office',
      latitude: currentOffice.latitude,
      longitude: currentOffice.longitude,
      areaName: currentOffice.areaName,
      address: currentOffice.address,
    }

    setOffices((prev) => [...prev, newOffice])
    setCurrentOffice({
      label: `Office ${offices.length + 2}`,
    })
    setError('')
  }

  const handleRemoveOffice = (id: string) => {
    setOffices((prev) => prev.filter((o) => o.id !== id))
  }

  const handleSubmit = async () => {
    if (offices.length === 0) {
      setError('Please add at least one office location')
      return
    }

    setLoading(true)
    setError('')

    try {
      await apiPut('/api/v1/employer/profile', {
        companyName: gstVerified?.legalName || '',
        companyAlias: companyAlias || gstVerified?.tradeName,
        contactName,
        contactEmail,
      })

      for (const office of offices) {
        await apiPost('/api/v1/employer/locations', {
          label: office.label,
          latitude: office.latitude,
          longitude: office.longitude,
          areaName: office.areaName,
          address: office.address,
        })
      }

      navigate('/dashboard')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to complete onboarding')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <h1 className="text-xl font-bold text-[#37352f]">Worknrby</h1>
          <p className="text-sm text-gray-500">Employer Onboarding</p>
        </div>
      </header>

      {/* Progress Steps */}
      <div className="max-w-3xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-8">
          <div className={`flex items-center gap-2 ${step === 'gst' ? 'text-[#37352f]' : 'text-green-600'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
              step === 'gst' ? 'bg-[rgba(55,53,47,0.08)]' : 'bg-green-100'
            }`}>
              {step === 'gst' ? '1' : '✓'}
            </div>
            <span className="text-sm font-medium hidden sm:inline">GST Verification</span>
          </div>
          <div className="flex-1 h-0.5 bg-gray-200 mx-4"></div>
          <div className={`flex items-center gap-2 ${step === 'company' ? 'text-[#37352f]' : step === 'location' ? 'text-green-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
              step === 'company' ? 'bg-[rgba(55,53,47,0.08)]' : step === 'location' ? 'bg-green-100' : 'bg-gray-100'
            }`}>
              {step === 'location' ? '✓' : '2'}
            </div>
            <span className="text-sm font-medium hidden sm:inline">Company Details</span>
          </div>
          <div className="flex-1 h-0.5 bg-gray-200 mx-4"></div>
          <div className={`flex items-center gap-2 ${step === 'location' ? 'text-[#37352f]' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
              step === 'location' ? 'bg-[rgba(55,53,47,0.08)]' : 'bg-gray-100'
            }`}>
              3
            </div>
            <span className="text-sm font-medium hidden sm:inline">Office Locations</span>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-4 rounded-xl mb-6 text-sm">{error}</div>
        )}

        {/* Step 1: GST Verification */}
        {step === 'gst' && (
          <div className="notion-page-card">
            <h2 className="text-lg font-semibold mb-4">Verify Your GST Number</h2>
            <p className="text-sm text-gray-500 mb-6">
              Enter your 15-digit GST Identification Number (GSTIN) to verify your business.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">GSTIN</label>
                <input
                  type="text"
                  value={gstin}
                  onChange={handleGstChange}
                  placeholder="Enter 15-digit GSTIN"
                  maxLength={15}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none font-mono uppercase"
                />
                {gstError && <p className="text-sm text-red-500 mt-1">{gstError}</p>}
                <p className="text-xs text-gray-400 mt-1">
                  Format: 2 digits + 5 letters + 4 digits + 1 letter + 1 digit/letter + Z + 1 digit/letter
                </p>
              </div>

              <button
                onClick={handleVerifyGst}
                disabled={gstVerifying || gstin.length !== 15}
                className="w-full bg-[#37352f] text-white py-3 rounded-xl font-semibold hover:bg-[#2f2d28] transition disabled:opacity-50"
              >
                {gstVerifying ? 'Verifying...' : 'Verify GST'}
              </button>
            </div>

            {/* Verified GST Info */}
            {gstVerified && (
              <div className="mt-6 p-4 bg-green-50 rounded-xl">
                <h3 className="font-medium text-green-800 mb-2">✓ GST Verified</h3>
                <div className="text-sm text-green-700 space-y-1">
                  <p><strong>Legal Name:</strong> {gstVerified.legalName}</p>
                  <p><strong>Trade Name:</strong> {gstVerified.tradeName}</p>
                  <p><strong>Type:</strong> {gstVerified.companyType}</p>
                  <p><strong>Status:</strong> {gstVerified.status}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 2: Company Details */}
        {step === 'company' && (
          <div className="notion-page-card">
            <h2 className="text-lg font-semibold mb-4">Company Details</h2>
            <p className="text-sm text-gray-500 mb-6">
              Review and update your company information.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Legal Name (from GST)</label>
                <input
                  type="text"
                  value={gstVerified?.legalName || ''}
                  disabled
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl bg-gray-50 text-gray-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Company Alias <span className="text-gray-400">(optional, defaults to trade name)</span>
                </label>
                <input
                  type="text"
                  value={companyAlias}
                  onChange={(e) => setCompanyAlias(e.target.value)}
                  placeholder={gstVerified?.tradeName || 'Company alias'}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Contact Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Enter contact person name"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Contact Email (optional)</label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="contact@company.com"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setStep('gst')}
                  className="px-6 py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50"
                >
                  Back
                </button>
                <button
                  onClick={handleContinueToLocation}
                  className="flex-1 bg-[#37352f] text-white py-3 rounded-xl font-semibold hover:bg-[#2f2d28] transition"
                >
                  Continue
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Office Locations */}
        {step === 'location' && (
          <div className="notion-page-card">
            <h2 className="text-lg font-semibold mb-4">Office Locations</h2>
            <p className="text-sm text-gray-500 mb-6">
              Add your office locations. Each location will be linked to your verified GST.
            </p>

            {/* Existing Offices */}
            {offices.length > 0 && (
              <div className="mb-6 space-y-2">
                <h3 className="text-sm font-medium text-gray-700 mb-2">Added Locations:</h3>
                {offices.map((office) => (
                  <div key={office.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium text-sm">{office.label}</p>
                      <p className="text-xs text-gray-500">
                        {office.latitude.toFixed(4)}, {office.longitude.toFixed(4)}
                      </p>
                    </div>
                    <button
                      onClick={() => handleRemoveOffice(office.id)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Add New Office Form */}
            <div className="border-t pt-6">
              <h3 className="text-sm font-medium text-gray-700 mb-4">Add New Location</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Location Label</label>
                  <input
                    type="text"
                    value={currentOffice.label || ''}
                    onChange={(e) => setCurrentOffice((prev) => ({ ...prev, label: e.target.value }))}
                    placeholder="e.g., Main Office, Branch Office"
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[rgba(55,53,47,0.2)] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={currentOffice.latitude && currentOffice.longitude 
                        ? `${currentOffice.latitude.toFixed(4)}, ${currentOffice.longitude.toFixed(4)}` 
                        : 'Click to pick location'}
                      readOnly
                      className="flex-1 px-4 py-3 border border-gray-200 rounded-xl bg-gray-50 text-gray-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowMapPicker(true)}
                      className="px-4 py-3 bg-[rgba(55,53,47,0.08)] text-[#37352f] rounded-xl font-medium hover:bg-[rgba(55,53,47,0.12)] transition"
                    >
                      📍 Pick
                    </button>
                  </div>
                </div>

                <button
                  onClick={handleAddOffice}
                  className="w-full py-3 border-2 border-dashed border-gray-300 rounded-xl text-gray-600 font-medium hover:border-[#37352f] hover:text-[#37352f] transition"
                >
                  + Add This Location
                </button>
              </div>
            </div>

            <MotionModal open={showMapPicker} onClose={() => setShowMapPicker(false)} titleId="map-picker-title">
              <div className="p-6">
                <h3 id="map-picker-title" className="text-lg font-semibold text-[#37352f] mb-4">Select Location</h3>
                <p className="text-sm text-[rgba(55,53,47,0.55)] mb-4">
                  Click below to use your current location, or enter coordinates manually.
                </p>
                <div className="space-y-4">
                  <NotionButton fullWidth onClick={handlePickLocation}>Use Current Location</NotionButton>
                  <NotionButton variant="secondary" fullWidth onClick={() => setShowMapPicker(false)}>Cancel</NotionButton>
                </div>
              </div>
            </MotionModal>

            {/* Navigation Buttons */}
            <div className="flex gap-3 pt-6 border-t mt-6">
              <button
                onClick={() => setStep('company')}
                className="px-6 py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50"
              >
                Back
              </button>
              <button
                onClick={handleSubmit}
                disabled={loading || offices.length === 0}
                className="flex-1 bg-[#37352f] text-white py-3 rounded-xl font-semibold hover:bg-[#2f2d28] transition disabled:opacity-50"
              >
                {loading ? 'Saving...' : 'Complete Onboarding'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}