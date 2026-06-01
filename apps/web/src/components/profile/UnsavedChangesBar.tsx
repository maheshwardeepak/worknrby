import { AnimatePresence, motion } from 'framer-motion'
import { MotionButton } from '../animations/MotionButton'
import { slideUpBarVariants, fadeUpVariants } from './profileMotion'

type UnsavedChangesBarProps = {
  visible: boolean
  saving: boolean
  showSavedHint: boolean
  onCancel: () => void
  onSave: () => void
}

export function UnsavedChangesBar({
  visible,
  saving,
  showSavedHint,
  onCancel,
  onSave,
}: UnsavedChangesBarProps) {
  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          key="save-bar"
          className="fixed bottom-0 left-0 right-0 z-40 border-t border-[rgba(55,53,47,0.09)] bg-white/92 backdrop-blur-xl shadow-[0_-8px_30px_rgba(0,0,0,0.06)]"
          initial="hidden"
          animate="visible"
          exit="hidden"
          variants={slideUpBarVariants}
        >
          <div className="mx-auto flex max-w-[960px] flex-col-reverse gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-6 lg:px-8">
            <MotionButton variant="ghost" size="md" onClick={onCancel} disabled={saving} className="w-full sm:w-auto">
              Cancel
            </MotionButton>
            <MotionButton
              variant="primary"
              size="md"
              onClick={onSave}
              disabled={saving}
              loading={saving}
              className="w-full sm:w-auto min-w-[140px]"
            >
              Save changes
            </MotionButton>
          </div>
        </motion.div>
      ) : null}

      {!visible && showSavedHint ? (
        <motion.div
          key="saved-hint"
          className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2"
          initial="hidden"
          animate="visible"
          exit="hidden"
          variants={fadeUpVariants}
        >
          <p className="rounded-full bg-[#37352f] px-4 py-2 text-xs font-medium text-white shadow-lg">
            Changes saved
          </p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
