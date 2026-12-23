export function formatTime(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function formatDue(day: string, today: string): string {
  if (day <= today) return 'due now'
  const date = new Date(`${day}T12:00:00Z`)
  return `next due ${date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', timeZone: 'UTC' })}`
}
