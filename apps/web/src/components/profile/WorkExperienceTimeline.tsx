import type { ExperienceRow } from './profileTypes'
import { TimelineItem, TimelineList } from './TimelineItem'
import { btnGhostVisible, inputClass } from './profileStyles'

export type WorkExperienceTimelineProps = {
  experiences: ExperienceRow[]
  isEditing: boolean
  onAdd: () => void
  onUpdate: (index: number, field: string, value: string | number | boolean) => void
  onRemove: (index: number) => void
}

function formatDuration(months: number, isCurrent: boolean): string {
  const parts: string[] = []
  if (months > 0) {
    if (months >= 12) {
      const y = Math.floor(months / 12)
      const m = months % 12
      parts.push(`${y} yr${y !== 1 ? 's' : ''}${m > 0 ? ` ${m} mo` : ''}`)
    } else {
      parts.push(`${months} mo`)
    }
  }
  if (isCurrent) parts.push('Present')
  return parts.join(' · ') || 'Duration not set'
}

export function WorkExperienceTimeline({
  experiences,
  isEditing,
  onAdd,
  onUpdate,
  onRemove,
}: WorkExperienceTimelineProps) {
  if (!isEditing) {
    if (experiences.length === 0) {
      return <p className="text-sm text-gray-500">No work experience added yet.</p>
    }

    return (
      <TimelineList>
        {experiences.map((exp, i) => (
          <TimelineItem key={i} isLast={i === experiences.length - 1} index={i}>
            <p className="text-[15px] font-semibold text-gray-900 leading-snug">
              {exp.designation?.trim() || 'Role'}
            </p>
            <p className="text-sm text-gray-600 mt-0.5">{exp.companyName?.trim() || 'Company'}</p>
            <p className="text-xs text-gray-500 mt-1.5 tabular-nums">
              {formatDuration(exp.durationMonths, exp.isCurrent)}
            </p>
          </TimelineItem>
        ))}
      </TimelineList>
    )
  }

  if (experiences.length === 0) {
    return (
      <div className="py-4 text-center">
        <p className="text-sm text-gray-600">Add roles you have held or internships.</p>
        <button type="button" onClick={onAdd} className={`${btnGhostVisible} mt-3 opacity-100`}>
          + Add experience
        </button>
      </div>
    )
  }

  return (
    <div>
      <TimelineList>
        {experiences.map((exp, i) => (
          <TimelineItem key={i} isLast={i === experiences.length - 1} index={i} dotClassName="bg-[rgba(55,53,47,0.35)]">
            <div className="space-y-2 rounded-lg -ml-1 p-3 -mr-1 hover:bg-gray-50/80 transition">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-gray-400">Role {i + 1}</span>
                <button
                  type="button"
                  onClick={() => onRemove(i)}
                  className="text-xs font-medium text-gray-500 hover:text-red-600"
                >
                  Remove
                </button>
              </div>
              <input
                type="text"
                placeholder="Designation"
                value={exp.designation}
                onChange={(e) => onUpdate(i, 'designation', e.target.value)}
                className={inputClass}
              />
              <input
                type="text"
                placeholder="Company"
                value={exp.companyName}
                onChange={(e) => onUpdate(i, 'companyName', e.target.value)}
                className={inputClass}
              />
              <input
                type="number"
                min={0}
                placeholder="Duration (months)"
                value={exp.durationMonths}
                onChange={(e) => onUpdate(i, 'durationMonths', parseInt(e.target.value, 10) || 0)}
                className={inputClass}
              />
              <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={exp.isCurrent}
                  onChange={(e) => onUpdate(i, 'isCurrent', e.target.checked)}
                  className="rounded border-gray-300 text-gray-900 focus:ring-gray-900/20"
                />
                I currently work here
              </label>
            </div>
          </TimelineItem>
        ))}
      </TimelineList>
      <div className="pt-3 pl-7">
        <button type="button" onClick={onAdd} className={`${btnGhostVisible} opacity-100`}>
          + Add experience
        </button>
      </div>
    </div>
  )
}
