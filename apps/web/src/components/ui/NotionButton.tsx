import { motion, type HTMLMotionProps } from 'framer-motion'
import { type ReactNode } from 'react'
import {
  notionBtnDanger,
  notionBtnGhost,
  notionBtnLink,
  notionBtnPrimary,
  notionBtnSecondary,
} from '../../styles/notionTheme'

type NotionButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'link'

interface NotionButtonProps extends Omit<HTMLMotionProps<'button'>, 'onDrag'> {
  children: ReactNode
  variant?: NotionButtonVariant
  fullWidth?: boolean
  loading?: boolean
  size?: 'sm' | 'md' | 'lg'
}

const variantClass: Record<NotionButtonVariant, string> = {
  primary: notionBtnPrimary,
  secondary: notionBtnSecondary,
  ghost: notionBtnGhost,
  danger: notionBtnDanger,
  link: notionBtnLink,
}

const sizeClass = {
  sm: 'px-3 py-1.5 text-xs',
  md: '',
  lg: 'px-6 py-3 text-base',
}

export function NotionButton({
  children,
  variant = 'primary',
  fullWidth = false,
  loading = false,
  size = 'md',
  className = '',
  disabled,
  ...props
}: NotionButtonProps) {
  const isDisabled = disabled || loading
  const isLink = variant === 'link'

  return (
    <motion.button
      type="button"
      className={`${variantClass[variant]} ${size !== 'md' && !isLink ? sizeClass[size] : ''} ${fullWidth ? 'w-full' : ''} ${className}`}
      disabled={isDisabled}
      whileHover={!isDisabled ? { scale: isLink ? 1 : 1.02 } : undefined}
      whileTap={!isDisabled ? { scale: isLink ? 1 : 0.97 } : undefined}
      {...props}
    >
      {loading && (
        <motion.span
          className="mr-2 inline-block h-4 w-4 rounded-full border-2 border-current border-t-transparent"
          animate={{ rotate: 360 }}
          transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }}
        />
      )}
      {children}
    </motion.button>
  )
}
