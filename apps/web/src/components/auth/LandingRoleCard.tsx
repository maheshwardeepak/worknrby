import type { AccountType } from '../../config/roleAuth'
import { getRoleConfig } from '../../config/roleAuth'
import { RoleIcon } from './RoleAuthIcons'

type LandingRoleCardProps = {
  accountType: AccountType
  onSelect: () => void
}

export function LandingRoleCard({ accountType, onSelect }: LandingRoleCardProps) {
  const role = getRoleConfig(accountType)

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group w-full text-left rounded-2xl border-2 border-gray-200/90 bg-white/90 p-5 sm:p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 ${role.cardBorderHover} ${role.cardBgHover} focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${role.ringFocus}`}
    >
      <div className="flex items-center gap-4">
        <div
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl transition-colors ${role.iconWrapClass} ${role.iconHoverClass}`}
        >
          <RoleIcon accountType={accountType} className="w-7 h-7" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold text-gray-900">{role.label}</h3>
          <p className="mt-1 text-sm leading-relaxed text-gray-600">{role.subtitle}</p>
        </div>
        <span
          className={`hidden shrink-0 text-sm font-medium sm:inline ${role.accentText} opacity-0 transition-opacity group-hover:opacity-100`}
          aria-hidden
        >
          Continue →
        </span>
      </div>
    </button>
  )
}
