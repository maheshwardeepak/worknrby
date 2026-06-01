// ============================================
// Worknrby Design System - Colors (Notion-Pure)
// ============================================

export const Colors = {
  // Primary text colors
  black: '#191919',
  darkGrey: '#37352F',
  mediumGrey: '#787774',
  lightGrey: '#E3E2DE',
  hoverGrey: '#F1F1EF',
  background: '#FFFFFF',

  // Accent colors
  blue: '#2383E2',
  green: '#0F7B6C',
  orange: '#D9730D',
  red: '#E03E3E',
  yellow: '#DFAB01',

  // Match score colors
  matchHigh: '#0F7B6C',   // 80-100%
  matchMedium: '#D9730D', // 60-79%
  matchLow: '#787774',    // 50-59%

  // Semantic colors
  success: '#0F7B6C',
  warning: '#D9730D',
  error: '#E03E3E',
  info: '#2383E2',
} as const;

export type ColorKey = keyof typeof Colors;