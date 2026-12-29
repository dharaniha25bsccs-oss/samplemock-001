/**
 * App theme for a modern, clean home-management experience.
 * Centralizes colors, spacing, radii, shadows, and typography scales.
 */

export const colors = {
  // Surfaces
  background: '#F6F8F7', // soft off-white with a calm, clean feel
  card: '#FFFFFF',

  // Brand / actions
  primary: '#2F855A', // calming green for primary actions
  primaryLight: '#E6F4EE',
  secondary: '#4A6FA5', // muted slate-blue for secondary actions/accents

  // Typography
  text: '#1F2933', // deep charcoal for strong readability
  mutedText: '#6B7C8F', // softened slate for secondary information

  // Status
  success: '#2EAD6D', // success green
  warning: '#F59A2A', // warning orange
  danger: '#E05A5A', // danger red

  // Utility
  border: '#E3E8E6',
  white: '#FFFFFF',
  black: '#000000',
};

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const borderRadius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
};

export const shadows = {
  none: 'none',
  sm: {
    shadowColor: '#1F2933',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  md: {
    shadowColor: '#1F2933',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  lg: {
    shadowColor: '#1F2933',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 6,
  },
  card: {
    shadowColor: '#1F2933',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 2,
  },
};

export const fontSizes = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 20,
  xxl: 24,
  display: 32,
};

export const fontWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
};

export const lineHeights = {
  tight: 1.2,
  normal: 1.5,
  relaxed: 1.75,
};

const theme = {
  colors,
  spacing,
  borderRadius,
  shadows,
  fontSizes,
  fontWeights,
  lineHeights,
};

export default theme;
