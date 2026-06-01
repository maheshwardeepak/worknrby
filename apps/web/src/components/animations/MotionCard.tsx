import { motion } from 'framer-motion'
import { type ReactNode } from 'react'

interface MotionCardProps {
  children: ReactNode
  className?: string
  onClick?: () => void
  hover?: boolean
  delay?: number
}

export function MotionCard({ 
  children, 
  className = '', 
  onClick,
  hover = true,
  delay = 0
}: MotionCardProps) {
  return (
    <motion.div
      className={`bg-white rounded-xl border border-gray-200 shadow-sm ${className}`}
      onClick={onClick}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      whileHover={hover ? { 
        y: -2, 
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
        borderColor: '#e5e7eb'
      } : undefined}
      whileTap={onClick ? { scale: 0.98 } : undefined}
    >
      {children}
    </motion.div>
  )
}

export function MotionCardSkeleton() {
  return (
    <motion.div
      className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 animate-pulse"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
      <div className="h-3 bg-gray-200 rounded w-full"></div>
    </motion.div>
  )
}