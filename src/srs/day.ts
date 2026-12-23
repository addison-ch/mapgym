const pad = (n: number) => String(n).padStart(2, '0')

/** Calendar day in the player's own time zone. */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Noon UTC on a calendar day, so day arithmetic never meets a clock change. */
export const dayToDate = (day: string) => new Date(`${day}T12:00:00Z`)
export const dateToDay = (d: Date) => d.toISOString().slice(0, 10)

export const daysBetween = (from: string, to: string) =>
  Math.round((dayToDate(to).getTime() - dayToDate(from).getTime()) / 86_400_000)
