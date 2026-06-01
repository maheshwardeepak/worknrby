import type { EducationRow } from './profileTypes'
import { TimelineItem, TimelineList } from './TimelineItem'
import { btnGhostVisible, inputClass } from './profileStyles'

export type EducationTimelineProps = {
  education: EducationRow[]
  isEditing: boolean
  onAdd: () => void
  onUpdate: (index: number, field: keyof EducationRow, value: string) => void
  onRemove: (index: number) => void
}

export function EducationTimeline({
  education,
  isEditing,
  onAdd,
  onUpdate,
  onRemove,
}: EducationTimelineProps) {
  if (!isEditing) {
    if (education.length === 0) {
      return <p className="text-sm text-gray-500">No education added yet.</p>
    }
    return (
      <TimelineList>
        {education.map((edu, i) => (
          <TimelineItem key={i} isLast={i === education.length - 1} index={i} dotClassName="bg-[rgba(55,53,47,0.35)]">
            <p className="text-[15px] font-semibold text-gray-900 leading-snug">
              {edu.degree?.trim() || 'Qualification'}
            </p>
            {edu.institution?.trim() ? (
              <p className="text-sm text-gray-600 mt-0.5">{edu.institution}</p>
            ) : null}
            {edu.year?.trim() ? (
              <p className="text-xs text-gray-500 mt-1 tabular-nums">{edu.year}</p>
            ) : null}
          </TimelineItem>
        ))}
      </TimelineList>
    )
  }

  if (education.length === 0) {
    return (
      <div className="py-4 text-center">
        <p className="text-sm text-gray-600">Add your highest qualification.</p>
        <button type="button" onClick={onAdd} className={`${btnGhostVisible} mt-3 opacity-100`}>
          + Add education
        </button>
      </div>
    )
  }

  return (
    <div>
      <TimelineList>
        {education.map((edu, i) => (
          <TimelineItem key={i} isLast={i === education.length - 1} index={i} dotClassName="bg-[rgba(55,53,47,0.35)]">
            <div className="space-y-2 rounded-lg -ml-1 p-3 -mr-1 hover:bg-gray-50/80">
              <div className="flex justify-between items-center">
                <span className="text-xs font-medium text-gray-400">Entry {i + 1}</span>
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
                placeholder="Degree / certificate"
                value={edu.degree}
                onChange={(e) => onUpdate(i, 'degree', e.target.value)}
                className={inputClass}
              />
              <input
                type="text"
                placeholder="Institution"
                value={edu.institution}
                onChange={(e) => onUpdate(i, 'institution', e.target.value)}
                className={inputClass}
              />
              <input
                type="number"
                placeholder="Year"
                value={edu.year}
                onChange={(e) => onUpdate(i, 'year', e.target.value)}
                className={inputClass}
              />
            </div>
          </TimelineItem>
        ))}
      </TimelineList>
      <div className="pt-3 pl-7">
        <button type="button" onClick={onAdd} className={`${btnGhostVisible} opacity-100`}>
          + Add education
        </button>
      </div>
    </div>
  )
}
