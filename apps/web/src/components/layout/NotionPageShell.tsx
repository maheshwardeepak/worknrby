import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { StaggerContainer, StaggerItem } from '../animations/PageTransition'
import { notionTextMuted } from '../../styles/notionTheme'

type NotionPageShellProps = {
  title?: string
  description?: string
  children: ReactNode
  width?: '6xl' | '4xl' | 'profile'
  action?: ReactNode
  stagger?: boolean
}

const widthClass = {
  '6xl': 'max-w-6xl',
  '4xl': 'max-w-4xl',
  profile: 'max-w-[960px]',
}

export function NotionPageShell({
  title,
  description,
  children,
  width = '6xl',
  action,
  stagger = false,
}: NotionPageShellProps) {
  const header = (title || description || action) && (
    <motion.header
      className="mb-6 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.25, 0.1, 0.25, 1] }}
    >
      <div>
        {title ? (
          <h1 className="text-2xl sm:text-[28px] font-semibold text-[#37352f] tracking-tight">{title}</h1>
        ) : null}
        {description ? <p className={`mt-1 text-sm ${notionTextMuted}`}>{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </motion.header>
  )

  const body = stagger ? (
    <StaggerContainer delayChildren={0.04}>{children}</StaggerContainer>
  ) : (
    children
  )

  return (
    <div className={`${widthClass[width]} mx-auto px-4 sm:px-6 py-8 pb-24`}>
      {header}
      {body}
    </div>
  )
}

export function NotionPageSection({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <StaggerItem>
      <section className={`notion-page-card ${className}`}>{children}</section>
    </StaggerItem>
  )
}
