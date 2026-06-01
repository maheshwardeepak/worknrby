import { AVAILABILITY_OPTIONS } from './profileUtils'
import { inputClass, labelClass } from './profileStyles'
import type { SeekerFormState } from './profileTypes'

export type SalarySectionProps = {
  form: SeekerFormState
  isEditing: boolean
  availabilityLabel: string
  onChange: (patch: Partial<SeekerFormState>) => void
}

export function SalarySection({ form, isEditing, availabilityLabel, onChange }: SalarySectionProps) {
  if (!isEditing) {
    return (
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
        <div>
          <dt className="text-xs font-medium text-gray-500">Expected salary</dt>
          <dd className="mt-1 text-sm font-medium text-gray-900">
            {form.expectedSalaryMin || form.expectedSalaryMax
              ? `₹${form.expectedSalaryMin || '—'} – ₹${form.expectedSalaryMax || '—'} / mo`
              : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-gray-500">Total experience</dt>
          <dd className="mt-1 text-sm font-medium text-gray-900">{form.totalExperienceMonths} months</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-gray-500">Availability</dt>
          <dd className="mt-1 text-sm font-medium text-gray-900">{availabilityLabel}</dd>
        </div>
      </dl>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div>
        <label className={labelClass}>Min salary (₹/month)</label>
        <input
          type="number"
          min={0}
          value={form.expectedSalaryMin}
          onChange={(e) => onChange({ expectedSalaryMin: e.target.value })}
          className={inputClass}
        />
      </div>
      <div>
        <label className={labelClass}>Max salary (₹/month)</label>
        <input
          type="number"
          min={0}
          value={form.expectedSalaryMax}
          onChange={(e) => onChange({ expectedSalaryMax: e.target.value })}
          className={inputClass}
        />
      </div>
      <div>
        <label className={labelClass}>Total experience (months)</label>
        <input
          type="number"
          min={0}
          value={form.totalExperienceMonths}
          onChange={(e) =>
            onChange({ totalExperienceMonths: Math.max(0, parseInt(e.target.value, 10) || 0) })
          }
          className={inputClass}
        />
      </div>
      <div className="sm:col-span-2 lg:col-span-3">
        <label className={labelClass}>Availability</label>
        <select
          value={form.availabilityStatus}
          onChange={(e) => onChange({ availabilityStatus: e.target.value })}
          className={inputClass}
        >
          {AVAILABILITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
