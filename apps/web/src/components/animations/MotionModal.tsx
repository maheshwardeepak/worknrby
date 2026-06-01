import { AnimatePresence, motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { fadeVariants, scaleInVariants } from '../profile/profileMotion'
import { notionModalPanel } from '../../styles/notionTheme'

type MotionModalProps = {
  open: boolean
  onClose: () => void
  children: ReactNode
  titleId?: string
  className?: string
  panelClassName?: string
}

export function MotionModal({
  open,
  onClose,
  children,
  titleId,
  className = 'fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4',
  panelClassName = notionModalPanel,
}: MotionModalProps) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className={className}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <motion.button
            type="button"
            className="absolute inset-0 bg-black/30 backdrop-blur-[3px]"
            aria-label="Close"
            onClick={onClose}
            initial="hidden"
            animate="visible"
            exit="hidden"
            variants={fadeVariants}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={panelClassName}
            initial="hidden"
            animate="visible"
            exit="hidden"
            variants={scaleInVariants}
          >
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.06, duration: 0.22, ease: [0.25, 0.1, 0.25, 1] }}
            >
              {children}
            </motion.div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

/** Convenience wrapper for simple confirm/dialog modals */
type NotionDialogProps = {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children?: ReactNode
  titleId?: string
  maxWidth?: 'sm' | 'md' | 'lg'
}

const maxWidthClass = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
}

export function NotionDialog({
  open,
  onClose,
  title,
  description,
  children,
  titleId = 'notion-dialog-title',
  maxWidth = 'md',
}: NotionDialogProps) {
  return (
    <MotionModal
      open={open}
      onClose={onClose}
      titleId={titleId}
      panelClassName={`${notionModalPanel} ${maxWidthClass[maxWidth]}`}
    >
      <div className="p-6">
        <h2 id={titleId} className="text-lg font-semibold text-[#37352f] mb-1">
          {title}
        </h2>
        {description ? (
          <p className="text-sm text-[rgba(55,53,47,0.55)] mb-4">{description}</p>
        ) : null}
        {children}
      </div>
    </MotionModal>
  )
}
