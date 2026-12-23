import { PLACES, type Place, type RegionId } from './places'

/** An area the map can show: one region, or everything. */
export type FrameId = RegionId | 'world'
export type Mode = 'click' | 'type'

export interface Quiz {
  id: string
  name: string
  frame: FrameId
  regions: RegionId[]
}

export const QUIZZES: Quiz[] = [
  { id: 'africa', name: 'Africa', frame: 'africa', regions: ['africa'] },
  { id: 'asia', name: 'Asia', frame: 'asia', regions: ['asia'] },
  { id: 'europe', name: 'Europe', frame: 'europe', regions: ['europe'] },
  { id: 'north-america', name: 'North America', frame: 'north-america', regions: ['north-america', 'caribbean-central'] },
  { id: 'caribbean-central', name: 'Central America and the Caribbean', frame: 'caribbean-central', regions: ['caribbean-central'] },
  { id: 'south-america', name: 'South America', frame: 'south-america', regions: ['south-america'] },
  { id: 'oceania', name: 'Oceania', frame: 'oceania', regions: ['oceania'] },
  { id: 'world', name: 'The whole world', frame: 'world', regions: ['africa', 'asia', 'europe', 'north-america', 'caribbean-central', 'south-america', 'oceania'] },
]

export const quizPlaces = (quiz: Quiz): Place[] => PLACES.filter((p) => quiz.regions.includes(p.region))

const SECONDS_PER_PLACE: Record<Mode, number> = { click: 6, type: 8 }

/** Countdown for a library quiz, rounded up to the next half minute. */
export const timeLimitMs = (quiz: Quiz, mode: Mode) =>
  Math.ceil((quizPlaces(quiz).length * SECONDS_PER_PLACE[mode]) / 30) * 30_000
