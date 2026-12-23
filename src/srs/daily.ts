import { PLACES, REGIONS, getPlace, isPlaceId } from '../data/places'
import { cardKey, FAMILIAR_DAYS, retrievability, type CardState } from './scheduler'
import type { Skill } from './types'

export interface DailyItem {
  placeId: string
  skill: Skill
  isNew: boolean
}

export const DAILY_LIMITS = {
  /** Most overdue answers to ask for in one go; the rest wait for the next round. */
  due: 40,
  /** Places to introduce per day. */
  newPlaces: 5,
  /** Places per day that move on from "find it" to "name it". */
  newNames: 5,
}

/** What to study today: everything due, plus a few new places. */
export function buildDaily(cards: Map<string, CardState>, today: string, limits = DAILY_LIMITS): DailyItem[] {
  const all = [...cards.values()].filter((c) => isPlaceId(c.placeId))

  const due = all
    .filter((c) => c.dueDay <= today && c.lastDay < today)
    .map((c) => ({ c, r: retrievability(c, today) }))
    .sort((a, b) => a.r - b.r)
    .slice(0, limits.due)
    .map(({ c }): DailyItem => ({ placeId: c.placeId, skill: c.skill, isNew: false }))

  const startedToday = (skill: Skill) => all.filter((c) => c.skill === skill && c.firstDay === today).length

  const names = PLACES.filter((p) => {
    const locate = cards.get(cardKey(p.id, 'locate'))
    return locate && locate.stability >= FAMILIAR_DAYS && !cards.has(cardKey(p.id, 'name'))
  })
    .slice(0, Math.max(0, limits.newNames - startedToday('name')))
    .map((p): DailyItem => ({ placeId: p.id, skill: 'name', isNew: true }))

  const places = newPlaceOrder(all, cards)
    .slice(0, Math.max(0, limits.newPlaces - startedToday('locate')))
    .map((placeId): DailyItem => ({ placeId, skill: 'locate', isNew: true }))

  return [...due, ...names, ...places]
}

/** Finish the region studied most recently before opening the next one. */
function newPlaceOrder(all: CardState[], cards: Map<string, CardState>): string[] {
  const lastStarted = (region: string) =>
    all
      .filter((c) => c.skill === 'locate' && getPlace(c.placeId).region === region)
      .reduce((latest, c) => (c.firstDay > latest ? c.firstDay : latest), '')
  // sort() is stable, so untouched regions keep their default order.
  const regions = REGIONS.map((r) => ({ id: r.id, last: lastStarted(r.id) })).sort((a, b) => b.last.localeCompare(a.last))
  return regions.flatMap((r) =>
    PLACES.filter((p) => p.region === r.id && !cards.has(cardKey(p.id, 'locate'))).map((p) => p.id),
  )
}
