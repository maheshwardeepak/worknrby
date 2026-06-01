import { useCallback, useEffect, useMemo, useState } from 'react'
import KycGateModal from '../KycGateModal'
import { BasicDetailsSection } from './BasicDetailsSection'
import { DocumentsSection } from './DocumentsSection'
import { EducationTimeline } from './EducationTimeline'
import { LocationSection } from './LocationSection'
import { ProfileHeader } from './ProfileHeader'
import { ProfilePreviewModal } from './ProfilePreviewModal'
import { ProfileSection } from './ProfileSection'
import { SalarySection } from './SalarySection'
import { SkillsSection } from './SkillsSection'
import { VerificationSection } from './VerificationSection'
import { WorkExperienceTimeline } from './WorkExperienceTimeline'
import { UnsavedChangesBar } from './UnsavedChangesBar'
import type { SeekerAddress } from './addressTypes'
import { formatAddressCityLine, formatAddressStreetLine } from './addressUtils'
import { cloneSeekerForm, isSeekerFormDirty, seekerFormToPayload } from './profileFormState'
import type { CategoryOption, SeekerFormState, SeekerProfileData, SkillOption } from './profileTypes'
import {
  AVAILABILITY_OPTIONS,
  computeProfileCompletion,
  dedupeSkills,
  uniqueSkillIds,
  validateSeekerForm,
} from './profileUtils'
import { toast } from '../../lib/toast'
import { apiFetchPublic, apiGet, apiGetOptional } from '../../lib/apiClient'
import { StaggerContainer, StaggerItem } from '../animations/PageTransition'
import { alertInfo, alertNeutral, profileContainer } from './profileStyles'

type SectionId = 'basic' | 'salary' | 'skills' | 'experience' | 'education'

type SeekerProfileViewProps = {
  initialProfile: SeekerProfileData | null
  initialForm: SeekerFormState
  isOnline: boolean
  queuedUpdateAt: string | null
  onSyncQueue: () => Promise<void>
  onSave: (payload: Record<string, unknown>) => Promise<{ ok: boolean; message?: string }>
}

export function SeekerProfileView({
  initialProfile,
  initialForm,
  isOnline,
  queuedUpdateAt,
  onSyncQueue,
  onSave,
}: SeekerProfileViewProps) {
  const [profile, setProfile] = useState<SeekerProfileData | null>(initialProfile)
  const [form, setForm] = useState<SeekerFormState>(() => cloneSeekerForm(initialForm))
  const [baseline, setBaseline] = useState<SeekerFormState>(() => cloneSeekerForm(initialForm))
  const [saving, setSaving] = useState(false)
  const [showSavedHint, setShowSavedHint] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [showKycModal, setShowKycModal] = useState(false)
  const [addresses, setAddresses] = useState<SeekerAddress[]>(initialProfile?.addresses ?? [])
  const [editingSection, setEditingSection] = useState<SectionId | null>(null)

  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [categoriesError, setCategoriesError] = useState('')
  const [selectedCategoryId, setSelectedCategoryId] = useState('')
  const [availableSkills, setAvailableSkills] = useState<SkillOption[]>([])
  const [skillsLoading, setSkillsLoading] = useState(false)
  const [skillNameMap, setSkillNameMap] = useState<Record<string, string>>({})

  useEffect(() => {
    setProfile(initialProfile)
    const next = cloneSeekerForm(initialForm)
    setForm(next)
    setBaseline(next)
    if (initialProfile?.addresses?.length) {
      setAddresses(initialProfile.addresses)
    }
    const map: Record<string, string> = {}
    initialProfile?.skills?.forEach((s) => {
      map[s.id] = s.name
    })
    setSkillNameMap(map)
  }, [initialProfile, initialForm])

  const loadCategories = useCallback(async () => {
    setCategoriesLoading(true)
    setCategoriesError('')
    try {
      setCategories(await apiFetchPublic<CategoryOption[]>('/api/v1/categories'))
    } catch {
      setCategoriesError('Network error while loading categories.')
    }
    setCategoriesLoading(false)
  }, [])

  useEffect(() => {
    void loadCategories()
  }, [loadCategories])

  const loadSkillsForCategory = async (categoryId: string) => {
    if (!categoryId) {
      setAvailableSkills([])
      return
    }
    setSkillsLoading(true)
    try {
      const skills: SkillOption[] = dedupeSkills(
        await apiFetchPublic<SkillOption[]>(`/api/v1/categories/${categoryId}/skills`),
      )
      setAvailableSkills(skills)
      setSkillNameMap((prev) => {
        const next = { ...prev }
        skills.forEach((s) => {
          next[s.id] = s.name
        })
        return next
      })
    } catch {
      /* ignore */
    }
    setSkillsLoading(false)
  }

  const selectedSkillNames = useMemo(
    () =>
      uniqueSkillIds(form.selectedSkillIds).map((id) => ({
        id,
        name: skillNameMap[id] || profile?.skills?.find((s) => s.id === id)?.name || 'Skill',
      })),
    [form.selectedSkillIds, skillNameMap, profile?.skills],
  )

  const skillNameList = useMemo(() => selectedSkillNames.map((s) => s.name), [selectedSkillNames])

  const completion = useMemo(() => computeProfileCompletion(profile, form), [profile, form])
  const profileScore = profile?.profileStrengthScore ?? completion.percent

  const defaultLocationLabel = useMemo(() => {
    const primary = addresses.find((a) => a.isPrimary) ?? addresses[0]
    if (primary) {
      const street = formatAddressStreetLine(primary)
      const city = formatAddressCityLine(primary)
      return [street, city].filter(Boolean).join(' · ')
    }
    return profile?.areaName?.trim() || 'Add a default job search location'
  }, [addresses, profile?.areaName])

  const availabilityLabel =
    AVAILABILITY_OPTIONS.find((o) => o.value === form.availabilityStatus)?.label ?? form.availabilityStatus

  const dirty = isSeekerFormDirty(form, baseline)
  const isEditing = (id: SectionId) => editingSection === id
  const startEdit = (id: SectionId) => setEditingSection(id)
  const endEdit = () => setEditingSection(null)

  const toggleSkill = (skillId: string) => {
    setForm((prev) => {
      const ids = uniqueSkillIds(prev.selectedSkillIds)
      return {
        ...prev,
        selectedSkillIds: ids.includes(skillId) ? ids.filter((id) => id !== skillId) : [...ids, skillId],
      }
    })
  }

  const addExperience = () => {
    setForm((prev) => ({
      ...prev,
      experiences: [...prev.experiences, { designation: '', companyName: '', durationMonths: 0, isCurrent: false }],
    }))
  }

  const updateExperience = (index: number, field: string, value: string | number | boolean) => {
    setForm((prev) => ({
      ...prev,
      experiences: prev.experiences.map((exp, i) => (i === index ? { ...exp, [field]: value } : exp)),
    }))
  }

  const removeExperience = (index: number) => {
    setForm((prev) => ({ ...prev, experiences: prev.experiences.filter((_, i) => i !== index) }))
  }

  const addEducation = () => {
    setForm((prev) => ({
      ...prev,
      education: [...prev.education, { degree: '', institution: '', year: '' }],
    }))
  }

  const updateEducation = (index: number, field: 'degree' | 'institution' | 'year', value: string) => {
    setForm((prev) => ({
      ...prev,
      education: prev.education.map((edu, i) => (i === index ? { ...edu, [field]: value } : edu)),
    }))
  }

  const removeEducation = (index: number) => {
    setForm((prev) => ({ ...prev, education: prev.education.filter((_, i) => i !== index) }))
  }

  const handleCancel = () => {
    setForm(cloneSeekerForm(baseline))
    setEditingSection(null)
  }

  const handleSave = async () => {
    const validationError = validateSeekerForm(form)
    if (validationError) {
      toast.error(validationError)
      return
    }

    setSaving(true)
    const result = await onSave(seekerFormToPayload(form))
    if (result.ok) {
      const saved = cloneSeekerForm(form)
      setBaseline(saved)
      setShowSavedHint(true)
      window.setTimeout(() => setShowSavedHint(false), 2800)
      toast.success(result.message || 'Profile saved successfully.')
      setEditingSection(null)
    } else {
      toast.error(result.message || 'Failed to save profile')
    }
    setSaving(false)
  }

  const phoneDisplay = profile?.phone ? `+91 ${profile.phone}` : '—'

  const refreshProfileAfterKyc = async () => {
    setShowKycModal(false)
    try {
      const data = await apiGetOptional<SeekerProfileData>('/api/v1/seeker/profile')
      if (data) {
        setProfile(data)
      } else {
        setProfile((p) => (p ? { ...p, kycVerified: true } : p))
      }
      toast.success('Identity verified successfully.')
    } catch {
      setProfile((p) => (p ? { ...p, kycVerified: true } : p))
      toast.success('Identity verified successfully.')
    }
  }

  return (
    <div className={profileContainer}>
      {(!isOnline || queuedUpdateAt) ? (
        <div className="space-y-2 pt-4">
          {!isOnline ? <div className={alertInfo}>You are offline. Saves will queue until you are back online.</div> : null}
          {queuedUpdateAt ? (
            <div className={`${alertNeutral} flex flex-col sm:flex-row sm:items-center justify-between gap-2`}>
              <span>Pending sync ({new Date(queuedUpdateAt).toLocaleTimeString('en-IN')})</span>
              <button
                type="button"
                onClick={() => void onSyncQueue()}
                className="text-sm font-medium text-[#37352f] hover:underline text-left"
              >
                Sync now
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <ProfileHeader
        name={form.fullName}
        role="Jobseeker"
        defaultLocation={defaultLocationLabel}
        score={profileScore}
        onPreview={() => setPreviewOpen(true)}
      />

      <StaggerContainer className="mt-1" delayChildren={0.05}>
        <StaggerItem>
          <ProfileSection title="Verification" emoji="🛡️" hideEdit>
            <VerificationSection
              profile={profile}
              phoneDisplay={phoneDisplay}
              onEmailVerified={(email) => setProfile((p) => (p ? { ...p, email, emailVerified: true } : p))}
              onKycStart={() => setShowKycModal(true)}
            />
          </ProfileSection>
        </StaggerItem>

        <StaggerItem>
          <ProfileSection
            title="Basic details"
            emoji="👤"
            isEditing={isEditing('basic')}
            onEdit={() => startEdit('basic')}
            onDone={endEdit}
          >
            <BasicDetailsSection
              fullName={form.fullName}
              isEditing={isEditing('basic')}
              onChange={(fullName) => setForm((prev) => ({ ...prev, fullName }))}
            />
          </ProfileSection>
        </StaggerItem>

        <StaggerItem>
          <ProfileSection title="Job search location" emoji="📍" hideEdit>
            <LocationSection
              initialAddresses={addresses}
              onAddressesChange={(next) => {
                setAddresses(next)
                setProfile((p) => (p ? { ...p, addresses: next } : p))
              }}
            />
          </ProfileSection>
        </StaggerItem>

        <StaggerItem>
          <ProfileSection
            title="Salary & experience"
            emoji="💰"
            isEditing={isEditing('salary')}
            onEdit={() => startEdit('salary')}
            onDone={endEdit}
          >
            <SalarySection
              form={form}
              isEditing={isEditing('salary')}
              availabilityLabel={availabilityLabel}
              onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
            />
          </ProfileSection>
        </StaggerItem>

        <StaggerItem>
          <ProfileSection
            title="Skills"
            emoji="🛠️"
            isEditing={isEditing('skills')}
            onEdit={() => startEdit('skills')}
            onDone={endEdit}
          >
            <SkillsSection
              isEditing={isEditing('skills')}
              selectedSkills={selectedSkillNames}
              selectedSkillIds={uniqueSkillIds(form.selectedSkillIds)}
              categories={categories}
              categoriesLoading={categoriesLoading}
              categoriesError={categoriesError}
              selectedCategoryId={selectedCategoryId}
              onCategoryChange={(id) => {
                setSelectedCategoryId(id)
                void loadSkillsForCategory(id)
              }}
              availableSkills={availableSkills}
              skillsLoading={skillsLoading}
              onToggleSkill={toggleSkill}
            />
          </ProfileSection>
        </StaggerItem>

        <StaggerItem>
          <ProfileSection
            title="Work experience"
            emoji="💼"
            isEditing={isEditing('experience')}
            onEdit={() => startEdit('experience')}
            onDone={endEdit}
          >
            <WorkExperienceTimeline
              experiences={form.experiences}
              isEditing={isEditing('experience')}
              onAdd={addExperience}
              onUpdate={updateExperience}
              onRemove={removeExperience}
            />
          </ProfileSection>
        </StaggerItem>

        <StaggerItem>
          <ProfileSection
            title="Education"
            emoji="🎓"
            isEditing={isEditing('education')}
            onEdit={() => startEdit('education')}
            onDone={endEdit}
          >
            <EducationTimeline
              education={form.education}
              isEditing={isEditing('education')}
              onAdd={addEducation}
              onUpdate={updateEducation}
              onRemove={removeEducation}
            />
          </ProfileSection>
        </StaggerItem>

        <StaggerItem>
          <ProfileSection title="Documents" emoji="📄" hideEdit>
            <DocumentsSection />
          </ProfileSection>
        </StaggerItem>
      </StaggerContainer>

      <UnsavedChangesBar
        visible={dirty}
        saving={saving}
        showSavedHint={showSavedHint}
        onCancel={handleCancel}
        onSave={() => void handleSave()}
      />

      <ProfilePreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        profile={profile}
        form={form}
        skillNames={skillNameList}
      />

      <KycGateModal
        isOpen={showKycModal}
        onClose={() => setShowKycModal(false)}
        onVerified={() => void refreshProfileAfterKyc()}
        successMessage="Your identity is verified. You can apply for jobs that require KYC."
      />

      <div className={dirty ? 'h-24' : 'h-8'} aria-hidden />
    </div>
  )
}
