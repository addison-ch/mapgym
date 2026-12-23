export function formatTime(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function formatDue(day: string, today: string): string {
  if (day <= today) return 'due now'
  const date = new Date(`${day}T12:00:00Z`)
  return `next due ${date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', timeZone: 'UTC' })}`
}

/** On wide screens the panel floats over the left of the map; matches styles.css. */
export const panelInset = (width: number) =>
  width < 900 ? { top: 0, right: 0, bottom: 0, left: 0 } : { top: 56, right: 8, bottom: 64, left: 392 }
