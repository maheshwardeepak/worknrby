export type AccountType = 'jobseeker' | 'employer'

export type RoleAuthTheme = {
  label: string
  continueTitle: string
  subtitle: string
  shortTagline: string
  badgeClass: string
  iconWrapClass: string
  iconHoverClass: string
  cardBorderHover: string
  cardBorderActive: string
  cardBgHover: string
  ringFocus: string
  inputFocusRing: string
  buttonGradient: string
  buttonGradientHover: string
  pageGradient: string
  accentText: string
  summaryBorder: string
  summaryBg: string
}

const notionRoleBase: Omit<RoleAuthTheme, 'label' | 'continueTitle' | 'subtitle' | 'shortTagline'> = {
  badgeClass: 'bg-[rgba(55,53,47,0.08)] text-[#37352f] border-[rgba(55,53,47,0.12)]',
  iconWrapClass: 'bg-[rgba(55,53,47,0.08)] text-[#37352f]',
  iconHoverClass: 'group-hover:bg-[rgba(55,53,47,0.12)]',
  cardBorderHover: 'hover:border-[rgba(55,53,47,0.3)]',
  cardBorderActive: 'border-[#37352f]',
  cardBgHover: 'hover:bg-[rgba(55,53,47,0.04)]',
  ringFocus: 'focus-visible:ring-[rgba(55,53,47,0.2)]',
  inputFocusRing: 'focus:ring-[rgba(55,53,47,0.2)] focus-within:ring-[rgba(55,53,47,0.2)]',
  buttonGradient: 'bg-[#37352f]',
  buttonGradientHover: 'hover:bg-[#2f2d28]',
  pageGradient: 'from-[#fbfbfa] via-white to-[#fbfbfa]',
  accentText: 'text-[#37352f]',
  summaryBorder: 'border-[rgba(55,53,47,0.12)]',
  summaryBg: 'bg-[rgba(55,53,47,0.04)]',
}

export const ROLE_AUTH_CONFIG: Record<AccountType, RoleAuthTheme> = {
  jobseeker: {
    label: 'Jobseeker',
    continueTitle: 'Continue as Jobseeker',
    subtitle: 'Find nearby verified jobs within 10 minutes of your home.',
    shortTagline: 'Find jobs near you',
    ...notionRoleBase,
  },
  employer: {
    label: 'Employer',
    continueTitle: 'Continue as Employer',
    subtitle: 'Post jobs and contact nearby verified candidates.',
    shortTagline: 'Hire talent near you',
    ...notionRoleBase,
  },
}

export const PENDING_ACCOUNT_TYPE_KEY = 'worknrby_pending_account_type'

export function getRoleConfig(accountType: AccountType): RoleAuthTheme {
  return ROLE_AUTH_CONFIG[accountType]
}
