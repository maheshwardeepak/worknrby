import { inputClass, labelClass } from './profileStyles'

export type BasicDetailsSectionProps = {
  fullName: string
  isEditing: boolean
  onChange: (fullName: string) => void
}

export function BasicDetailsSection({ fullName, isEditing, onChange }: BasicDetailsSectionProps) {
  if (!isEditing) {
    return <p className="text-[15px] font-medium text-gray-900">{fullName.trim() || '—'}</p>
  }

  return (
    <div>
      <label htmlFor="fullName" className={labelClass}>
        Full name <span className="text-red-500">*</span>
      </label>
      <input
        id="fullName"
        type="text"
        value={fullName}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
        placeholder="As on your ID"
      />
    </div>
  )
}
