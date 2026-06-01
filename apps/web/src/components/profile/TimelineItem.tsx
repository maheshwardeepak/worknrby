import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { timelineDotVariants } from './profileMotion'

type TimelineItemProps = {
  children: ReactNode
  isLast?: boolean
  dotClassName?: string
  index?: number
}

export function TimelineItem({
  children,
  isLast = false,
  dotClassName = 'bg-[#37352f]',
  index = 0,
}: TimelineItemProps) {
  return (
    <motion.li
      className={`relative ${isLast ? '' : 'pb-7'}`}
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.28, delay: index * 0.06, ease: [0.25, 0.1, 0.25, 1] }}
      layout
    >
      <motion.span
        className={`absolute -left-[1.625rem] top-1.5 flex h-2.5 w-2.5 rounded-full ring-[3px] ring-[#fbfbfa] ${dotClassName}`}
        aria-hidden
        variants={timelineDotVariants}
        initial="hidden"
        animate="visible"
      />
      {children}
    </motion.li>
  )
}

export function TimelineList({ children }: { children: ReactNode }) {
  return (
    <motion.ol
      className="relative ml-1 border-l border-[rgba(55,53,47,0.12)] pl-6 space-y-0"
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.06 } },
      }}
    >
      {children}
    </motion.ol>
  )
}
