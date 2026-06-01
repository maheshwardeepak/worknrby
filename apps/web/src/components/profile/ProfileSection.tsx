import { AnimatePresence, motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { fadeUpVariants } from './profileMotion'
import { profileSectionBlock } from './profileStyles'
import { SectionActionMenu } from './SectionActionMenu'

export type ProfileSectionProps = {
  title: string
  description?: string
  emoji?: string
  children: ReactNode
  className?: string
  isEditing?: boolean
  onEdit?: () => void
  onDone?: () => void
  hideEdit?: boolean
}

export function ProfileSection({
  title,
  description,
  emoji,
  children,
  className = '',
  isEditing = false,
  onEdit,
  onDone,
  hideEdit = false,
}: ProfileSectionProps) {
  const editable = !hideEdit && Boolean(onEdit)

  return (
    <motion.section
      className={`${profileSectionBlock} group/section ${className}`}
      variants={fadeUpVariants}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          {emoji ? (
            <motion.span
              className="mt-0.5 text-base leading-none shrink-0 select-none"
              aria-hidden
              whileHover={{ scale: 1.12, rotate: -4 }}
              transition={{ type: 'spring', stiffness: 500, damping: 18 }}
            >
              {emoji}
            </motion.span>
          ) : null}
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-[#37352f] tracking-tight">{title}</h2>
            {description ? (
              <p className="text-[13px] text-[rgba(55,53,47,0.55)] mt-0.5 leading-snug">{description}</p>
            ) : null}
          </div>
        </div>

        {editable ? (
          <div className="flex items-center gap-0.5">
            <AnimatePresence>
              {!isEditing ? (
                <motion.button
                  type="button"
                  onClick={onEdit}
                  initial={{ opacity: 0, x: 4 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 4 }}
                  className="rounded-md px-2 py-1 text-xs font-medium text-[rgba(55,53,47,0.55)] opacity-0 transition hover:bg-[rgba(55,53,47,0.08)] hover:text-[#37352f] group-hover/section:opacity-100 group-focus-within/section:opacity-100"
                >
                  Edit
                </motion.button>
              ) : null}
            </AnimatePresence>
            <SectionActionMenu isEditing={isEditing} onEdit={onEdit} onDone={onDone} />
          </div>
        ) : null}
      </div>

      <div className="pl-0 sm:pl-7">
        <AnimatePresence mode="wait">
          <motion.div
            key={isEditing ? 'edit' : 'view'}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: [0.25, 0.1, 0.25, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.section>
  )
}
