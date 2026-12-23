import { createEmptyCard, fsrs, type Card as FsrsCard, type Grade as FsrsGrade } from 'ts-fsrs'
import { dateToDay, dayToDate } from './day'
import type { Review, Skill } from './types'

// Only one review per card counts each day, so FSRS's within-day steps are off.
const scheduler = fsrs({ request_retention: 0.9, enable_short_term: false, enable_fuzz: false })

export interface CardState {
  key: string
  placeId: string
  skill: Skill
  firstDay: string
  lastDay: string
  dueDay: string
  /** Days until the chance of remembering falls to 90%. */
  stability: number
  fsrs: FsrsCard
}

export const cardKey = (placeId: string, skill: Skill) => `${placeId}:${skill}`

/**
 * Rebuild every card from the review history. Cards are never stored: the same
 * reviews always give the same cards, whichever device they came from.
 */
export function deriveCards(reviews: Iterable<Review>): Map<string, CardState> {
  const sorted = [...reviews].sort(
    (a, b) =>
      a.localDay.localeCompare(b.localDay) ||
      Date.parse(a.reviewedAt) - Date.parse(b.reviewedAt) ||
      a.id.localeCompare(b.id),
  )
  const cards = new Map<string, CardState>()
  for (const r of sorted) {
    const key = cardKey(r.placeId, r.skill)
    const prev = cards.get(key)
    // Replaying a quiz the same day is practice, not evidence of lasting memory.
    if (prev?.lastDay === r.localDay) continue
    const now = dayToDate(r.localDay)
    const next = scheduler.next(prev?.fsrs ?? createEmptyCard(now), now, r.grade as FsrsGrade).card
    cards.set(key, {
      key,
      placeId: r.placeId,
      skill: r.skill,
      firstDay: prev?.firstDay ?? r.localDay,
      lastDay: r.localDay,
      dueDay: dateToDay(next.due),
      stability: next.stability,
      fsrs: next,
    })
  }
  return cards
}

/** Chance, from 0 to 1, that the card is still remembered on `day`. */
export const retrievability = (card: CardState, day: string): number =>
  scheduler.get_retrievability(card.fsrs, dayToDate(day), false)

export type Strength = 'new' | 'learning' | 'familiar' | 'strong'
export const FAMILIAR_DAYS = 7
export const STRONG_DAYS = 30

export function strength(card: CardState | undefined): Strength {
  if (!card) return 'new'
  if (card.stability >= STRONG_DAYS) return 'strong'
  return card.stability >= FAMILIAR_DAYS ? 'familiar' : 'learning'
}
