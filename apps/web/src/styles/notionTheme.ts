/** App-wide Notion-inspired design tokens */

export {
  profilePageBg,
  profileContainer,
  inputClass,
  labelClass,
  btnPrimary,
  btnSecondary,
  btnGhostVisible,
  notionTextPrimary,
  notionTextMuted,
} from '../components/profile/profileStyles'

export const appPageBg =
  'min-h-screen bg-[#fbfbfa] text-[#37352f] antialiased font-sans selection:bg-[#2383e2]/20'

export const navBar =
  'bg-[#fbfbfa]/90 backdrop-blur-md border-b border-[rgba(55,53,47,0.09)] sticky top-0 z-50'

export const navLinkActive = 'bg-[rgba(55,53,47,0.08)] text-[#37352f]'

export const navLinkInactive =
  'text-[rgba(55,53,47,0.55)] hover:bg-[rgba(55,53,47,0.04)] hover:text-[#37352f]'

export const notionCard =
  'rounded-lg border border-[rgba(55,53,47,0.09)] bg-white p-6 transition-colors duration-200 hover:bg-[rgba(55,53,47,0.02)]'

export const notionCardInteractive =
  'rounded-lg border border-[rgba(55,53,47,0.09)] bg-white p-6 transition-all duration-200 hover:bg-[rgba(55,53,47,0.03)] hover:border-[rgba(55,53,47,0.16)]'

export const authPanel =
  'rounded-lg border border-[rgba(55,53,47,0.09)] bg-white p-6 sm:p-8 shadow-sm'

export const authInput =
  'w-full rounded-md border-0 bg-[rgba(55,53,47,0.06)] px-3 py-2.5 text-sm text-[#37352f] placeholder:text-[rgba(55,53,47,0.45)] ring-1 ring-inset ring-transparent transition focus:bg-white focus:ring-[rgba(55,53,47,0.12)] focus:outline-none'

/** Buttons — use with NotionButton or apply directly */
export const notionBtnPrimary =
  'inline-flex items-center justify-center rounded-md bg-[#37352f] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2f2d28] disabled:opacity-50 disabled:cursor-not-allowed'

export const notionBtnSecondary =
  'inline-flex items-center justify-center rounded-md border border-[rgba(55,53,47,0.09)] bg-white px-4 py-2.5 text-sm font-medium text-[#37352f] transition-colors hover:bg-[rgba(55,53,47,0.04)] disabled:opacity-50'

export const notionBtnGhost =
  'inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-medium text-[rgba(55,53,47,0.55)] transition-colors hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352f]'

export const notionBtnDanger =
  'inline-flex items-center justify-center rounded-md bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50'

export const notionBtnLink =
  'text-sm font-medium text-[#37352f] hover:text-[rgba(55,53,47,0.75)] hover:underline transition-colors'

/** Form controls */
export const notionInput =
  'w-full rounded-md border border-[rgba(55,53,47,0.09)] bg-white px-4 py-3 text-sm text-[#37352f] placeholder:text-[rgba(55,53,47,0.45)] outline-none transition focus:ring-2 focus:ring-[rgba(55,53,47,0.15)] focus:border-transparent'

/** Tabs & filters */
export const notionTabActive = 'text-[#37352f] border-b-2 border-[#37352f]'

export const notionTabInactive = 'text-[rgba(55,53,47,0.55)] hover:text-[#37352f]'

export const notionPillActive = 'bg-[#37352f] text-white'

export const notionPillInactive =
  'bg-[rgba(55,53,47,0.08)] text-[#37352f] hover:bg-[rgba(55,53,47,0.12)]'

export const notionBadge = 'bg-[rgba(55,53,47,0.08)] text-[#37352f]'

/** Loading spinner */
export const notionSpinner =
  'h-8 w-8 rounded-full border-2 border-[rgba(55,53,47,0.12)] border-t-[#37352f] animate-spin'

/** Info banners (replaces indigo) */
export const notionInfoBanner =
  'rounded-lg border border-[rgba(55,53,47,0.09)] bg-[rgba(55,53,47,0.04)] px-4 py-3 text-sm text-[#37352f]'

export const notionModalPanel =
  'relative z-10 w-full max-w-lg max-h-[92vh] overflow-hidden rounded-t-2xl sm:rounded-lg border border-[rgba(55,53,47,0.09)] bg-white shadow-2xl shadow-black/10'
