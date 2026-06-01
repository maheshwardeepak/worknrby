import { motion } from 'framer-motion'
import { MotionButton } from '../animations/MotionButton'
import { fadeUpVariants, notionSpring } from './profileMotion'
import { getProfileInitials } from './skillEmoji'

export type ProfileHeaderProps = {
  name: string
  role?: string
  defaultLocation: string
  score: number
  max?: number
  onPreview: () => void
}

export function ProfileHeader({
  name,
  role = 'Jobseeker',
  defaultLocation,
  score,
  max = 100,
  onPreview,
}: ProfileHeaderProps) {
  const clamped = Math.min(max, Math.max(0, Math.round(score)))
  const displayName = name.trim() || 'Your profile'
  const initials = getProfileInitials(displayName)

  return (
    <motion.header
      className="pt-6 sm:pt-10 pb-8 border-b border-[rgba(55,53,47,0.09)]"
      initial="hidden"
      animate="visible"
      variants={{
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
      }}
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex gap-4 sm:gap-5 min-w-0">
          <motion.div
            className="flex h-16 w-16 sm:h-[72px] sm:w-[72px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#37352f] to-[#5a5852] text-xl font-semibold text-white shadow-sm"
            variants={fadeUpVariants}
            whileHover={{ scale: 1.04 }}
            transition={notionSpring}
            aria-hidden
          >
            {initials}
          </motion.div>
          <motion.div className="min-w-0 space-y-2 pt-0.5" variants={fadeUpVariants}>
            <div>
              <h1 className="text-2xl sm:text-[32px] font-semibold text-[#37352f] tracking-tight leading-tight">
                {displayName}
              </h1>
              <p className="mt-1.5 text-sm font-medium text-[rgba(55,53,47,0.55)]">{role}</p>
            </div>
            <p className="text-sm text-[rgba(55,53,47,0.65)] flex items-start gap-2 max-w-lg leading-snug">
              <span className="shrink-0" aria-hidden>
                📍
              </span>
              <span>{defaultLocation}</span>
            </p>
          </motion.div>
        </div>

        <motion.div
          className="flex items-center gap-4 shrink-0 lg:flex-col lg:items-end lg:pt-1"
          variants={fadeUpVariants}
        >
          <motion.p
            className="tabular-nums"
            key={clamped}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={notionSpring}
          >
            <span className="text-2xl sm:text-3xl font-semibold text-[#37352f]">{clamped}</span>
            <span className="text-base font-medium text-[rgba(55,53,47,0.4)]">/{max}</span>
          </motion.p>
          <MotionButton variant="secondary" size="md" onClick={onPreview}>
            Preview profile
          </MotionButton>
        </motion.div>
      </div>
    </motion.header>
  )
}
