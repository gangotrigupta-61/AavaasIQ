/**
 * AavaasIQ Mobile — Theme Tokens
 *
 * Dual-theme color system matching the AavaasIQ web landing page.
 *
 * Light mode: derived from web globals.css light-mode variables + Tailwind green palette
 * Dark mode:  mirrors the existing AavaasIQ dark-mode (already implemented in web)
 *
 * Usage:
 *   const { theme } = useTheme();
 *   <View style={{ backgroundColor: theme.bg }} />
 */

export interface ThemeColors {
  // ── Surfaces ─────────────────────────────────────────────────────
  bg: string;            // Root page background
  surface: string;       // Card / panel background
  surfaceAlt: string;    // Alternate section background (zebra)
  border: string;        // Default border
  borderLight: string;   // Subtle / light border

  // ── Text ─────────────────────────────────────────────────────────
  text: string;          // Primary body text
  textSub: string;       // Secondary / muted text
  textMuted: string;     // Placeholder / hint text
  textOnPrimary: string; // Text on green buttons

  // ── Brand ─────────────────────────────────────────────────────────
  primary: string;       // Brand green (#16a34a)
  primaryLight: string;  // Lighter green for icons/accents
  primaryDark: string;   // Darker green for hover/pressed
  primaryBg: string;     // Very light green tint for section bg
  primaryBorder: string; // Green border for active states

  // ── Hero section ──────────────────────────────────────────────────
  heroBg: string;        // Hero section background

  // ── Navbar / Bottom bar ───────────────────────────────────────────
  navBg: string;
  navBorder: string;
  navText: string;
  navBtnBorder: string;

  // ── Status ────────────────────────────────────────────────────────
  success: string;
  warning: string;
  error: string;
  info: string;
}

export const LightTheme: ThemeColors = {
  // Web light: bg-white / neutral-50 sections
  bg:            '#ffffff',
  surface:       '#ffffff',
  surfaceAlt:    '#f9fafb',       // neutral-50
  border:        '#e5e7eb',       // neutral-200
  borderLight:   '#f3f4f6',       // neutral-100

  text:          '#111827',       // neutral-900
  textSub:       '#6b7280',       // neutral-500
  textMuted:     '#9ca3af',       // neutral-400
  textOnPrimary: '#ffffff',

  primary:       '#16a34a',       // green-600
  primaryLight:  '#22c55e',       // green-500
  primaryDark:   '#15803d',       // green-700
  primaryBg:     '#f0fdf4',       // green-50
  primaryBorder: '#bbf7d0',       // green-200

  heroBg:        '#f0fdf4',       // Web: linear-gradient starting at #f0fdf4

  navBg:         '#ffffff',
  navBorder:     '#e5e7eb',
  navText:       '#111827',
  navBtnBorder:  '#d1d5db',

  success: '#16a34a',
  warning: '#d97706',
  error:   '#dc2626',
  info:    '#2563eb',
};

export const DarkTheme: ThemeColors = {
  // Existing AavaasIQ dark mode (preserving current appearance)
  bg:            '#0b0f17',
  surface:       '#131924',
  surfaceAlt:    '#0c121e',
  border:        '#222b3d',
  borderLight:   '#1e2a3a',

  text:          '#f9fafb',
  textSub:       '#6b7280',
  textMuted:     '#4b5563',
  textOnPrimary: '#ffffff',

  primary:       '#16a34a',
  primaryLight:  '#4ade80',
  primaryDark:   '#15803d',
  primaryBg:     'rgba(22,163,74,0.08)',
  primaryBorder: 'rgba(22,163,74,0.25)',

  heroBg:        '#071a0e',       // Web dark: gradient starts at #071a0e

  navBg:         '#0f141c',
  navBorder:     '#1e2a3a',
  navText:       '#e5e7eb',
  navBtnBorder:  '#374151',

  success: '#16a34a',
  warning: '#d97706',
  error:   '#dc2626',
  info:    '#2563eb',
};
