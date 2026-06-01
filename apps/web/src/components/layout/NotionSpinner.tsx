import { motion } from 'framer-motion'
import { notionSpinner, notionTextMuted } from '../../styles/notionTheme'

type NotionSpinnerProps = {
  label?: string
  fullScreen?: boolean
  size?: 'sm' | 'md' | 'lg'
}

const sizeClass = {
  sm: 'h-6 w-6',
  md: 'h-8 w-8',
  lg: 'h-12 w-12',
}

export function NotionSpinner({ label, fullScreen = false, size = 'md' }: NotionSpinnerProps) {
  const spinner = (
    <motion.div
      className={`${notionSpinner} ${sizeClass[size]} border-2`}
      animate={{ rotate: 360 }}
      transition={{ duration: 0.75, repeat: Infinity, ease: 'linear' }}
      role="status"
      aria-label={label || 'Loading'}
    />
  )

  if (fullScreen) {
    return (
      <div className="min-h-[40vh] flex flex-col items-center justify-center gap-3">
        {spinner}
        {label ? <p className={`text-sm ${notionTextMuted}`}>{label}</p> : null}
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12">
      {spinner}
      {label ? <p className={`text-sm ${notionTextMuted}`}>{label}</p> : null}
    </div>
  )
}
