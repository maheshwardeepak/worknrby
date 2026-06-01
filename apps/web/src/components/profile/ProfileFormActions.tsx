import { btnPrimary, btnSecondary } from './profileStyles'

type ProfileFormActionsProps = {
  saving: boolean
  onCancel: () => void
  onSave: () => void
}

/** Inline Cancel / Save — aligned with profile content width, not a fixed footer */
export function ProfileFormActions({ saving, onCancel, onSave }: ProfileFormActionsProps) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 sm:-mx-6 mt-8 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 border-t border-gray-200/55 bg-[#f7f7f5]/85 px-4 sm:px-6 py-4 backdrop-blur-md">
      <button type="button" onClick={onCancel} className={`${btnSecondary} w-full sm:w-auto sm:min-w-[100px]`}>
        Cancel
      </button>
      <button
        type="button"
        onClick={onSave}
        disabled={saving}
        className={`${btnPrimary} w-full sm:w-auto sm:min-w-[140px]`}
      >
        {saving ? 'Saving…' : 'Save changes'}
      </button>
    </div>
  )
}
