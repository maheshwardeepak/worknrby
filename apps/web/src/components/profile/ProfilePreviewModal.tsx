import { MotionModal } from '../animations/MotionModal'
import type { SeekerFormState, SeekerProfileData } from './profileTypes'
import { AVAILABILITY_OPTIONS } from './profileUtils'
import { skillEmoji } from './skillEmoji'
import { chipTag } from './profileStyles'

type ProfilePreviewModalProps = {
  open: boolean
  onClose: () => void
  profile: SeekerProfileData | null
  form: SeekerFormState
  skillNames: string[]
}

export function ProfilePreviewModal({
  open,
  onClose,
  profile,
  form,
  skillNames,
}: ProfilePreviewModalProps) {
  const availability =
    AVAILABILITY_OPTIONS.find((o) => o.value === form.availabilityStatus)?.label ?? form.availabilityStatus

  return (
    <MotionModal open={open} onClose={onClose} titleId="profile-preview-title">
      <div className="flex items-center justify-between border-b border-[rgba(55,53,47,0.09)] px-5 py-4">
        <h2 id="profile-preview-title" className="text-base font-semibold text-[#37352f]">
          Profile preview
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded-md p-2 text-[rgba(55,53,47,0.55)] hover:bg-[rgba(55,53,47,0.06)]"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="overflow-y-auto px-5 py-4 pb-6 space-y-5 text-sm max-h-[70vh]">
        <section>
          <h3 className="text-xs font-medium text-[rgba(55,53,47,0.55)] mb-2">Basics</h3>
          <p className="font-medium text-[#37352f]">{form.fullName || '—'}</p>
          <p className="text-[rgba(55,53,47,0.65)] mt-1">{form.areaName || '—'}</p>
        </section>
        <section>
          <h3 className="text-xs font-medium text-[rgba(55,53,47,0.55)] mb-2">Contact</h3>
          <p className="text-[#37352f]">
            {profile?.phone ? `+91 ${profile.phone}` : '—'}
            {profile?.phoneVerified ? <span className="ml-2 text-emerald-700 text-xs">Verified</span> : null}
          </p>
          <p className="text-[rgba(55,53,47,0.65)] mt-1">
            {profile?.email || '—'}
            {profile?.emailVerified ? <span className="ml-2 text-emerald-700 text-xs">Verified</span> : null}
          </p>
        </section>
        <section>
          <h3 className="text-xs font-medium text-[rgba(55,53,47,0.55)] mb-2">Salary & experience</h3>
          <p className="text-[#37352f]">
            ₹{form.expectedSalaryMin || '—'} – ₹{form.expectedSalaryMax || '—'} / month
          </p>
          <p className="text-[rgba(55,53,47,0.65)] mt-1">
            {form.totalExperienceMonths} months · {availability}
          </p>
        </section>
        {skillNames.length > 0 ? (
          <section>
            <h3 className="text-xs font-medium text-[rgba(55,53,47,0.55)] mb-2">Skills</h3>
            <div className="flex flex-wrap gap-1.5">
              {skillNames.map((name) => (
                <span key={name} className={chipTag}>
                  <span aria-hidden>{skillEmoji(name)}</span>
                  {name}
                </span>
              ))}
            </div>
          </section>
        ) : null}
        {form.experiences.length > 0 ? (
          <section>
            <h3 className="text-xs font-medium text-[rgba(55,53,47,0.55)] mb-2">Experience</h3>
            <ul className="space-y-2 text-[#37352f]">
              {form.experiences.map((exp, i) => (
                <li key={i}>
                  {exp.designation || 'Role'} at {exp.companyName || 'Company'}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {form.education.length > 0 ? (
          <section>
            <h3 className="text-xs font-medium text-[rgba(55,53,47,0.55)] mb-2">Education</h3>
            <ul className="space-y-2 text-[#37352f]">
              {form.education.map((edu, i) => (
                <li key={i}>
                  {edu.degree}
                  {edu.institution ? ` · ${edu.institution}` : ''}
                  {edu.year ? ` (${edu.year})` : ''}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </MotionModal>
  )
}
