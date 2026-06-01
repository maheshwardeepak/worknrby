// ============================================
// Worknrby Mobile Constants
// ============================================

export * from './colors';

// --------------------------------------------
// Spacing (base unit: 4px)
// --------------------------------------------
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

// --------------------------------------------
// Typography
// --------------------------------------------
export const Typography = {
  pageTitle: { fontSize: 20, fontWeight: '600' as const },
  sectionHeader: { fontSize: 16, fontWeight: '600' as const },
  cardTitle: { fontSize: 15, fontWeight: '500' as const },
  bodyText: { fontSize: 14, fontWeight: '400' as const },
  secondaryText: { fontSize: 13, fontWeight: '400' as const },
  caption: { fontSize: 12, fontWeight: '400' as const },
  buttonText: { fontSize: 14, fontWeight: '500' as const },
} as const;

// --------------------------------------------
// Border Radius
// --------------------------------------------
export const BorderRadius = {
  sm: 4,
  md: 6,
  lg: 8,
  xl: 12,
  full: 9999,
} as const;

// --------------------------------------------
// Shadows (Notion-style subtle)
// --------------------------------------------
export const Shadow = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
} as const;