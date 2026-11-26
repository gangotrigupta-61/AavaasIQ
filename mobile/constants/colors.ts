/**
 * AavaasIQ Mobile — Color Palette
 *
 * Provides Light Mode (default, matching AavaasIQ web app) and Dark Mode palettes.
 * Colors is initialized to Light Mode by default.
 * Use Colors in React Native StyleSheet objects or useColors() in functional components.
 */

export const LightColors = {
  // ─── Primary Brand ────────────────────────────────────────────────
  primary: '#16a34a',       // Green 600 — main brand color
  primaryLight: '#22c55e',  // Green 500 — lighter variant
  primaryDark: '#15803d',   // Green 700 — darker variant
  primaryBg: '#f0fdf4',     // Green 50 — light green background tint

  // ─── Light Mode Surfaces ──────────────────────────────────────────
  bg: '#ffffff',            // Clean light background (matches web globals.css)
  surface: '#ffffff',       // Card/panel clean white
  surfaceElevated: '#f8fafc', // Light slate surface (borders, inputs)
  border: '#e2e8f0',        // Subtle light border (slate-200)
  borderLight: '#f1f5f9',   // Even lighter border (slate-100)

  // ─── Text ─────────────────────────────────────────────────────────
  textPrimary: '#0f172a',   // Slate 900 — primary readable text
  textSecondary: '#475569', // Slate 600 — secondary/muted text
  textMuted: '#94a3b8',     // Slate 400 — placeholder/hint text
  textOnPrimary: '#ffffff', // White text on primary buttons

  // ─── Semantic Status Colors ───────────────────────────────────────
  success: '#16a34a',
  successBg: '#f0fdf4',     // Light green bg
  warning: '#d97706',       // Amber 600
  warningBg: '#fffbeb',     // Light amber bg
  error: '#dc2626',         // Red 600
  errorBg: '#fef2f2',       // Light red bg
  info: '#2563eb',          // Blue 600
  infoBg: '#eff6ff',        // Light blue bg

  // ─── Role Badge Colors ────────────────────────────────────────────
  roleResident: '#16a34a',
  roleAdmin: '#7c3aed',
  roleSecurity: '#0369a1',
  roleProvider: '#b45309',

  // ─── Tab Bar ──────────────────────────────────────────────────────
  tabBarBg: '#ffffff',
  tabBarActive: '#16a34a',
  tabBarInactive: '#64748b',

  // ─── Input ────────────────────────────────────────────────────────
  inputBg: '#f8fafc',
  inputBorder: '#e2e8f0',
  inputBorderFocus: '#16a34a',
  inputText: '#0f172a',
  inputPlaceholder: '#94a3b8',
};

export const DarkColors = {
  // ─── Primary Brand ────────────────────────────────────────────────
  primary: '#16a34a',       // Green 600 — main brand color
  primaryLight: '#22c55e',  // Green 500 — lighter variant
  primaryDark: '#15803d',   // Green 700 — darker variant
  primaryBg: '#f0fdf4',     // Green 50 — light green background tint

  // ─── Dark Mode Surface ────────────────────────────────────────────
  bg: '#0b0f17',            // Root dark background (matches web globals.css)
  surface: '#111827',       // Card/panel background
  surfaceElevated: '#1f2937', // Slightly lighter surface (borders, inputs)
  border: '#374151',        // Subtle border color
  borderLight: '#1f2937',   // Even lighter border

  // ─── Text ─────────────────────────────────────────────────────────
  textPrimary: '#f9fafb',   // White-ish — primary text on dark
  textSecondary: '#9ca3af', // Gray 400 — secondary/muted text
  textMuted: '#6b7280',     // Gray 500 — placeholder/hint text
  textOnPrimary: '#ffffff', // White text on primary buttons

  // ─── Semantic Status Colors ───────────────────────────────────────
  success: '#16a34a',       // Same as primary
  successBg: '#052e16',     // Dark green bg for success badges
  warning: '#d97706',       // Amber 600
  warningBg: '#1c1005',     // Dark amber bg
  error: '#dc2626',         // Red 600
  errorBg: '#1c0505',       // Dark red bg
  info: '#2563eb',          // Blue 600
  infoBg: '#030e2c',        // Dark blue bg

  // ─── Role Badge Colors ────────────────────────────────────
  roleResident: '#16a34a',
  roleAdmin: '#7c3aed',
  roleSecurity: '#0369a1',
  roleProvider: '#b45309',

  // ─── Tab Bar ──────────────────────────────────────────────
  tabBarBg: '#111827',
  tabBarActive: '#16a34a',
  tabBarInactive: '#6b7280',

  // ─── Input ────────────────────────────────────────────────
  inputBg: '#1f2937',
  inputBorder: '#374151',
  inputBorderFocus: '#16a34a',
  inputText: '#f9fafb',
  inputPlaceholder: '#6b7280',
};

export type AppColors = typeof LightColors;
export type ColorKey = keyof AppColors;

// Default exported Colors object — initialized with LightColors (default for all first-time users)
export const Colors: AppColors = { ...LightColors };

/**
 * Updates the active Colors object in-place when theme preference changes.
 */
export function updateActiveColors(scheme: 'light' | 'dark') {
  Object.assign(Colors, scheme === 'dark' ? DarkColors : LightColors);
}
