export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
export const MOD = isMac ? '⌘' : 'Ctrl'

/** Today in the user's own time zone, as 2026-12-23. (toISOString gives the date in London.) */
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const dayText = (at: number | string) => new Date(typeof at === 'string' ? `${at}T12:00` : at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
