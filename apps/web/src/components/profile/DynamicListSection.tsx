import type { ReactNode } from 'react'
import { btnGhostVisible, btnSecondary } from './profileStyles'

type DynamicListSectionProps = {
  emptyTitle: string
  emptyDescription: string
  onAdd: () => void
  addLabel?: string
  children: ReactNode
}

export function DynamicListSection({
  emptyTitle,
  emptyDescription,
  onAdd,
  addLabel = 'Add entry',
  children,
}: DynamicListSectionProps) {
  const childArray = Array.isArray(children) ? children : [children]
  const hasItems = childArray.some((c) => c !== null && c !== false)

  if (!hasItems) {
    return (
      <div className="rounded-md border border-dashed border-gray-200/80 px-4 py-8 text-center">
        <p className="text-sm text-gray-800">{emptyTitle}</p>
        <p className="text-sm text-gray-500 mt-1">{emptyDescription}</p>
        <button type="button" onClick={onAdd} className={`${btnSecondary} mt-4`}>
          + {addLabel}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-1">
      <div>{children}</div>
      <div className="flex justify-start pt-2">
        <button type="button" onClick={onAdd} className={btnGhostVisible}>
          + {addLabel}
        </button>
      </div>
    </div>
  )
}
