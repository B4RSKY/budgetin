export const colors = {
  primary: "#15803D",
  primaryDark: "#166534",
  primarySoft: "#DCFCE7",
  primaryTint: "#F0FDF4",
  background: "#F8FAFC",
  surface: "#FFFFFF",
  surfaceMuted: "#F1F5F9",
  textPrimary: "#0F172A",
  textSecondary: "#475569",
  textMuted: "#64748B",
  border: "#E2E8F0",
  success: "#15803D",
  successSoft: "#DCFCE7",
  danger: "#DC2626",
  dangerSoft: "#FEE2E2",
  warning: "#B45309",
  warningSoft: "#FEF3C7",
  info: "#0369A1",
  infoSoft: "#E0F2FE",
} as const;
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;
export const radius = { input: 12, button: 12, card: 16 } as const;

export const Colors = {
  light: {
    text: colors.textPrimary,
    textSecondary: colors.textSecondary,
    background: colors.background,
    backgroundElement: colors.surface,
    backgroundSelected: colors.primarySoft,
  },
  dark: {
    text: "#F8FAFC",
    textSecondary: "#CBD5E1",
    background: "#0F172A",
    backgroundElement: "#1E293B",
    backgroundSelected: "#334155",
  },
} as const;

export type ThemeColor = keyof (typeof Colors)["light"];

export const Fonts = {
  mono: "monospace",
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 24,
  six: 32,
} as const;

export const BottomTabInset = 70;
export const MaxContentWidth = 720;
