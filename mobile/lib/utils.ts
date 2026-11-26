/**
 * AavaasIQ Mobile — Portable Utilities
 *
 * Copied from web lib/utils.ts — only the platform-agnostic functions.
 * cn() and tailwind helpers are intentionally NOT included.
 * All functions here work in React Native without modification.
 */

/**
 * Formats a number as Indian Rupee currency.
 * Example: 1500 → "₹1,500"
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Formats an ISO date string as a human-readable date in Indian locale.
 * Example: "2026-10-15T10:30:00Z" → "15 Oct 2026"
 */
export function formatDate(dateString: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(dateString));
}

/**
 * Returns a relative time string for a given ISO date.
 * Example: "Today", "Yesterday", "3 days ago", "2 weeks ago"
 */
export function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return formatDate(dateString);
}

/**
 * Returns the first 1–2 uppercase initials from a name.
 * Example: "Gangotri Gupta" → "GG"
 */
export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

/**
 * Capitalises the first letter of a string.
 * Example: "pending" → "Pending"
 */
export function capitalise(str: string): string {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}
