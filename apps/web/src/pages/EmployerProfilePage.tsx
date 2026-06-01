import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { MotionModal, NotionDialog } from '../components/animations/MotionModal'
import { NotionButton } from '../components/ui/NotionButton'
import { notionInput } from '../styles/notionTheme'
import { parseApiMessage } from '../lib/toast'
import { apiGet, apiPut, apiPost, apiDelete, ApiError } from '../lib/apiClient'

interface EmployerProfile {
  id: string
  companyName: string
  companyAlias?: string
  contactName: string
  contactEmail?: string
  verified: boolean
  gstNumbers: Array<{
    id: string
    gstNumber: string
    legalName: string
    tradeName: string
    status: string
    isPrimary: boolean
  }>
  locations: Array<{
    id: string
    label: string
    latitude: number
    longitude: number
    areaName?: string
    address?: string
    gstId?: string
  }>
  hiringStats?: {
    hiresThisMonth: number
    averageTimeToHire: number
  }
}

export default function EmployerProfilePage() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState<EmployerProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [editingAlias, setEditingAlias] = useState(false)
  const [companyAlias, setCompanyAlias] = useState('')
  const [showAddGst, setShowAddGst] = useState(false)
  const [newGstin, setNewGstin] = useState('')
  const [gstError, setGstError] = useState('')
  const [gstVerifying, setGstVerifying] = useState(false)
  const [showAddLocation, setShowAddLocation] = useState(false)
  const [newLocation, setNewLocation] = useState({ label: '', latitude: 0, longitude: 0, areaName: '' })
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  useEffect(() => {
    fetchProfile()
  }, [])

  const fetchProfile = async () => {
    setLoading(true)
    try {
      const data = await apiGet<EmployerProfile>('/api/v1/employer/profile')
      setProfile(data)
      setCompanyAlias(data.companyAlias || '')
    } catch {
      /* ignore */
    }
    setLoading(false)
  }

  const handleSaveAlias = async () => {
    try {
      await apiPut('/api/v1/employer/profile', { companyAlias })
      setEditingAlias(false)
      fetchProfile()
    } catch {
      /* ignore */
    }
  }

  const validateGstFormat = (gstin: string): boolean => {
    const regex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i
    return regex.test(gstin)
  }

  const handleAddGst = async () => {
    if (newGstin.length !== 15) {
      setGstError('GSTIN must be exactly 15 characters')
      return
    }
    if (!validateGstFormat(newGstin)) {
      setGstError('Invalid GSTIN format')
      return
    }

    setGstVerifying(true)
    setGstError('')

    try {
      await apiPost('/api/v1/gst/verify', { gstin: newGstin })
      await apiPost('/api/v1/employer/gst', { gstin: newGstin })
      setShowAddGst(false)
      setNewGstin('')
      fetchProfile()
    } catch (e) {
      if (e instanceof ApiError) {
        setGstError(parseApiMessage(e.body as object, e.message))
      } else {
        setGstError('Network error')
      }
    } finally {
      setGstVerifying(false)
    }
  }

  const handleAddLocation = async () => {
    if (!newLocation.label || !newLocation.latitude) {
      return
    }

    try {
      await apiPost('/api/v1/employer/locations', newLocation)
      setShowAddLocation(false)
      setNewLocation({ label: '', latitude: 0, longitude: 0, areaName: '' })
      fetchProfile()
    } catch {
      /* ignore */
    }
  }

  const handlePickLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setNewLocation((prev) => ({
            ...prev,
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }))
        },
        (err) => {
          console.error('Geolocation error:', err)
          setNewLocation((prev) => ({ ...prev, latitude: 26.9124, longitude: 75.7873 }))
        }
      )
    }
  }

  const handleDeleteAccount = async () => {
    try {
      await apiDelete('/api/v1/employer/account')
      localStorage.removeItem('auth')
      navigate('/')
    } catch {
      /* ignore */
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('auth')
    navigate('/')
  }

  const maskPhone = (phone?: string) => {
    if (!phone || phone.length < 10) return '***'
    return `${phone.slice(0, 2)}*****${phone.slice(-2)}`
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="animate-pulse space-y-6">
          <div className="h-32 bg-gray-200 rounded-2xl"></div>
          <div className="h-48 bg-gray-200 rounded-2xl"></div>
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 text-center">
        <p className="text-gray-500">Profile not found</p>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-20">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Employer Profile</h1>

      {/* Company Info Card */}
      <div className="notion-page-card mb-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">{profile.companyName}</h2>
            {profile.verified && (
              <span className="inline-flex items-center gap-1 mt-1 px-2 py-1 bg-[rgba(55,53,47,0.08)] text-[#37352f] rounded text-xs font-medium">
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                Verified
              </span>
            )}
          </div>
        </div>

        {/* Company Alias Edit */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">Company Alias</label>
          {editingAlias ? (
            <div className="flex gap-2">
              <input
                type="text"
                value={companyAlias}
                onChange={(e) => setCompanyAlias(e.target.value)}
                placeholder={profile.companyName}
                className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm"
              />
              <button onClick={handleSaveAlias} className="px-4 py-2 bg-[#37352f] text-white rounded-lg text-sm font-medium">Save</button>
              <button onClick={() => setEditingAlias(false)} className="px-4 py-2 border border-gray-200 rounded-lg text-sm">Cancel</button>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-600">{profile.companyAlias || profile.companyName}</p>
              <button onClick={() => setEditingAlias(true)} className="text-sm text-[#37352f] hover:text-[#37352f]">Edit</button>
            </div>
          )}
        </div>

        {/* Account Type */}
        <div className="text-sm text-gray-500">
          <span className="font-medium">Account Type:</span> Employer
        </div>
      </div>

      {/* GST Numbers */}
      <div className="notion-page-card mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">GST Numbers</h2>
          <button onClick={() => setShowAddGst(true)} className="text-sm text-[#37352f] hover:text-[#37352f] font-medium">+ Add GST</button>
        </div>

        {profile.gstNumbers.length === 0 ? (
          <p className="text-sm text-gray-500">No GST numbers added</p>
        ) : (
          <div className="space-y-3">
            {profile.gstNumbers.map((gst) => (
              <div key={gst.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm">{gst.gstNumber}</span>
                    {gst.isPrimary && (
                      <span className="text-yellow-500" title="Primary GST">★</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500">{gst.legalName}</p>
                  <p className="text-xs text-gray-400">{gst.status}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        <MotionModal open={showAddGst} onClose={() => setShowAddGst(false)} titleId="add-gst-title">
          <div className="p-6">
            <h3 id="add-gst-title" className="text-lg font-semibold text-[#37352f] mb-4">Add GST Number</h3>
            <input
              type="text"
              value={newGstin}
              onChange={(e) => setNewGstin(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15))}
              placeholder="Enter 15-digit GSTIN"
              maxLength={15}
              className={`${notionInput} font-mono uppercase mb-2`}
            />
            {gstError && <p className="text-sm text-red-500 mb-2">{gstError}</p>}
            <div className="flex gap-2">
              <NotionButton variant="secondary" fullWidth onClick={() => setShowAddGst(false)}>Cancel</NotionButton>
              <NotionButton fullWidth onClick={handleAddGst} disabled={gstVerifying} loading={gstVerifying}>
                Verify & Add
              </NotionButton>
            </div>
          </div>
        </MotionModal>
      </div>

      {/* Office Locations */}
      <div className="notion-page-card mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Office Locations</h2>
          <button onClick={() => setShowAddLocation(true)} className="text-sm text-[#37352f] hover:text-[#37352f] font-medium">+ Add Location</button>
        </div>

        {profile.locations.length === 0 ? (
          <p className="text-sm text-gray-500">No office locations added</p>
        ) : (
          <div className="space-y-3">
            {profile.locations.map((loc) => (
              <div key={loc.id} className="p-3 bg-gray-50 rounded-lg">
                <p className="font-medium text-sm">{loc.label}</p>
                <p className="text-xs text-gray-500">{loc.areaName || `${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)}`}</p>
                {loc.gstId && (
                  <p className="text-xs text-gray-400 mt-1">Linked to GST</p>
                )}
              </div>
            ))}
          </div>
        )}

        <MotionModal open={showAddLocation} onClose={() => setShowAddLocation(false)} titleId="add-location-title">
          <div className="p-6">
            <h3 id="add-location-title" className="text-lg font-semibold text-[#37352f] mb-4">Add Office Location</h3>
            <div className="space-y-4">
              <input
                type="text"
                value={newLocation.label}
                onChange={(e) => setNewLocation((prev) => ({ ...prev, label: e.target.value }))}
                placeholder="Location label (e.g., Main Office)"
                className={notionInput}
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newLocation.latitude ? `${newLocation.latitude.toFixed(4)}, ${newLocation.longitude.toFixed(4)}` : ''}
                  readOnly
                  placeholder="Click to pick location"
                  className={`flex-1 ${notionInput} bg-[rgba(55,53,47,0.04)]`}
                />
                <NotionButton variant="secondary" onClick={handlePickLocation}>📍 Pick</NotionButton>
              </div>
              <div className="flex gap-2">
                <NotionButton variant="secondary" fullWidth onClick={() => setShowAddLocation(false)}>Cancel</NotionButton>
                <NotionButton fullWidth onClick={handleAddLocation}>Add</NotionButton>
              </div>
            </div>
          </div>
        </MotionModal>
      </div>

      {/* Contact Info */}
      <div className="notion-page-card mb-6">
        <h2 className="text-lg font-semibold mb-4">Contact Information</h2>
        <div className="space-y-3">
          <div>
            <p className="text-sm text-gray-500">Contact Name</p>
            <p className="font-medium">{profile.contactName}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Phone</p>
            <p className="font-medium">{maskPhone(profile.contactEmail)}</p>
          </div>
          {profile.contactEmail && (
            <div>
              <p className="text-sm text-gray-500">Email</p>
              <p className="font-medium">{profile.contactEmail}</p>
            </div>
          )}
        </div>
      </div>

      {/* Hiring History */}
      {profile.hiringStats && (
        <div className="notion-page-card mb-6">
          <h2 className="text-lg font-semibold mb-4">Hiring History</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-[rgba(55,53,47,0.06)] rounded-xl">
              <p className="text-2xl font-bold text-[#37352f]">{profile.hiringStats.hiresThisMonth}</p>
              <p className="text-sm text-gray-600">Hires this month</p>
            </div>
            <div className="p-4 bg-[rgba(55,53,47,0.06)] rounded-md">
              <p className="text-2xl font-bold text-blue-600">{profile.hiringStats.averageTimeToHire} days</p>
              <p className="text-sm text-gray-600">Avg. time to hire</p>
            </div>
          </div>
          <button onClick={() => navigate('/my-jobs')} className="mt-4 w-full py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50">
            View Hiring Details
          </button>
        </div>
      )}

      {/* Account Actions */}
      <div className="notion-page-card mb-6">
        <h2 className="text-lg font-semibold mb-4">Account</h2>
        <div className="space-y-3">
          <button onClick={handleLogout} className="w-full py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50">
            Logout
          </button>
          <button onClick={() => setShowDeleteConfirm(true)} className="w-full py-3 border border-red-200 text-red-600 rounded-xl font-medium hover:bg-red-50">
            Delete Account
          </button>
        </div>
        <p className="text-xs text-gray-400 mt-3">
          Deleting your account will permanently remove all your data including jobs, applications, and GST records. This action cannot be undone.
        </p>
      </div>

      <NotionDialog
        open={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        title="Delete Account?"
        description="This will permanently delete your account and all associated data. This action cannot be undone."
      >
        <div className="flex gap-2">
          <NotionButton variant="secondary" fullWidth onClick={() => setShowDeleteConfirm(false)}>Cancel</NotionButton>
          <NotionButton variant="danger" fullWidth onClick={handleDeleteAccount}>Delete</NotionButton>
        </div>
      </NotionDialog>
    </div>
  )
}