import { motion } from 'framer-motion'
import type { CompletionBreakdown } from './profileUtils'

type ProfileStrengthCardProps = {
  serverScore?: number
  serverLabel?: string
  completion: CompletionBreakdown
}

export function ProfileStrengthCard({ serverScore, serverLabel, completion }: ProfileStrengthCardProps) {
  const displayPercent = serverScore ?? completion.percent
  const barColor =
    displayPercent >= 80 ? 'bg-emerald-500' : displayPercent >= 50 ? 'bg-amber-400' : 'bg-[#37352f]'

  return (
    <motion.div
      className="rounded-lg border border-[rgba(55,53,47,0.09)] bg-[#37352f] text-white p-5 sm:p-6 shadow-sm"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div>
          <p className="text-white/60 text-sm font-medium">Profile completion</p>
          <p className="text-3xl font-bold mt-1">{completion.percent}%</p>
          <p className="text-white/70 text-sm mt-1">
            {completion.filled} of {completion.total} sections complete
          </p>
        </div>
        {serverLabel ? (
          <div className="rounded-md bg-white/10 px-4 py-2 text-center">
            <p className="text-xs text-white/60">Strength</p>
            <p className="font-semibold">{serverLabel}</p>
            {serverScore !== undefined ? <p className="text-xs text-white/60">{serverScore}/100</p> : null}
          </div>
        ) : null}
      </div>
      <div className="w-full bg-white/20 rounded-full h-2 mb-4 overflow-hidden">
        <motion.div
          className={`h-2 rounded-full ${barColor}`}
          initial={{ width: 0 }}
          animate={{ width: `${displayPercent}%` }}
          transition={{ duration: 0.6, ease: [0.25, 0.1, 0.25, 1] }}
        />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {completion.items.map((item, i) => (
          <motion.div
            key={item.label}
            className={`text-xs rounded-md px-2 py-1.5 ${item.done ? 'bg-white/15' : 'bg-black/15 text-white/60'}`}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.04 }}
          >
            {item.done ? '✓' : '○'} {item.label}
          </motion.div>
        ))}
      </div>
    </motion.div>
  )
}
