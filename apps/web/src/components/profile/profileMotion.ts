import { motion, type Transition, type Variants } from 'framer-motion'

/** Shared motion tokens — Notion-like ease, subtle distance */
export const notionEase = [0.25, 0.1, 0.25, 1] as const

export const notionTransition: Transition = {
  duration: 0.28,
  ease: notionEase,
}

export const notionSpring: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
}

export const fadeUpVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: notionTransition },
  exit: { opacity: 0, y: -6, transition: { duration: 0.18 } },
}

export const fadeVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
}

export const scaleInVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 8 },
  visible: { opacity: 1, scale: 1, y: 0, transition: notionSpring },
  exit: { opacity: 0, scale: 0.98, y: 4, transition: { duration: 0.18 } },
}

export const slideUpBarVariants: Variants = {
  hidden: { opacity: 0, y: '100%' },
  visible: { opacity: 1, y: 0, transition: notionSpring },
  exit: { opacity: 0, y: '100%', transition: { duration: 0.22 } },
}

export const chipVariants: Variants = {
  hidden: { opacity: 0, scale: 0.92 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.2, ease: notionEase } },
  exit: { opacity: 0, scale: 0.92, transition: { duration: 0.15 } },
}

export const staggerSectionVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.045, delayChildren: 0.06 },
  },
}

export const staggerSectionItemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: notionTransition },
}

export const timelineDotVariants: Variants = {
  hidden: { scale: 0, opacity: 0 },
  visible: { scale: 1, opacity: 1, transition: { ...notionSpring, delay: 0.05 } },
}

export const MotionSection = motion.section
export const MotionDiv = motion.div
export const MotionLi = motion.li
export const MotionSpan = motion.span
