import type { AccountType } from '../../config/roleAuth'
import { getRoleConfig } from '../../config/roleAuth'
import { RoleIcon } from './RoleAuthIcons'

type RoleAuthHeaderProps = {
  accountType: AccountType
  variant?: 'compact' | 'prominent'
}

export function RoleAuthHeader({ accountType, variant = 'prominent' }: RoleAuthHeaderProps) {
  const role = getRoleConfig(accountType)

  if (variant === 'compact') {
    return (
      <div className="flex flex-col items-center text-center gap-3 mb-6">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${role.badgeClass}`}
        >
          <RoleIcon accountType={accountType} className="w-4 h-4" />
          {role.label}
        </span>
        <h1 className={`text-2xl sm:text-3xl font-bold text-gray-900 ${role.accentText}`}>{role.continueTitle}</h1>
        <p className="text-sm text-gray-600 max-w-sm leading-relaxed">{role.subtitle}</p>
      </div>
    )
  }

  return (
    <div
      className={`mb-8 rounded-2xl border-2 p-5 sm:p-6 text-center shadow-sm ${role.summaryBorder} ${role.summaryBg}`}
    >
      <p className="text-xs font-medium uppercase tracking-wider text-gray-500 mb-3">You selected</p>
      <div className="flex justify-center mb-4">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold ${role.badgeClass}`}
        >
          <RoleIcon accountType={accountType} className="w-5 h-5" />
          {role.label}
        </span>
      </div>
      <h1 className={`text-2xl sm:text-3xl font-bold text-gray-900 mb-2 ${role.accentText}`}>{role.continueTitle}</h1>
      <p className="text-sm sm:text-base text-gray-600 leading-relaxed max-w-md mx-auto">{role.subtitle}</p>
    </div>
  )
}
