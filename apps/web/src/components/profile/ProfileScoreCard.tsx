type ProfileScoreCardProps = {
  score: number
  max?: number
}

function scoreLabel(score: number): string {
  if (score >= 90) return 'Excellent'
  if (score >= 70) return 'Good'
  if (score >= 50) return 'Fair'
  return 'Getting started'
}

export function ProfileScoreCard({ score, max = 100 }: ProfileScoreCardProps) {
  const clamped = Math.min(max, Math.max(0, Math.round(score)))
  const pct = max > 0 ? (clamped / max) * 100 : 0
  const radius = 30
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (pct / 100) * circumference

  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-200/80 bg-white px-4 py-3 shadow-sm min-w-0 flex-1">
      <div className="relative h-14 w-14 shrink-0">
        <svg className="h-14 w-14 -rotate-90" viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r={radius} fill="none" stroke="#f3f4f6" strokeWidth="6" />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
            className="text-gray-900 transition-[stroke-dashoffset] duration-700 ease-out"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-bold tabular-nums text-gray-900">{clamped}</span>
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">Profile score</p>
        <p className="text-base font-semibold tabular-nums text-gray-900 leading-tight">
          {clamped}
          <span className="text-sm font-normal text-gray-400"> / {max}</span>
          <span className="ml-2 text-xs font-medium text-gray-500">{scoreLabel(clamped)}</span>
        </p>
        <div className="mt-1.5 h-1 w-full max-w-[200px] overflow-hidden rounded-full bg-gray-100">
          <div
            className="h-full rounded-full bg-gray-800 transition-all duration-700 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  )
}
