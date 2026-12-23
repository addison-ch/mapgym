import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { geoContains } from 'd3-geo'
import { getPlace, PLACES } from '../src/data/places'
import { QUIZZES, quizPlaces } from '../src/data/quizzes'
import { buildWorld, makeProjection } from '../src/map/geo'
import { pickPlace } from '../src/map/hit'
import { identify, matchesWhileTyping, needsEnter, normalize } from '../src/quiz/answers'
import { quizReducer, score, startQuiz, type Question } from '../src/quiz/engine'
import { buildDaily } from '../src/srs/daily'
import { dateToDay, dayToDate, daysBetween } from '../src/srs/day'
import { cardKey, deriveCards } from '../src/srs/scheduler'
import { AGAIN, GOOD, type Review, type Skill } from '../src/srs/types'

let n = 0
const review = (placeId: string, localDay: string, grade = GOOD, skill: Skill = 'locate', time = '15:00'): Review => ({
  id: `r${n++}`, placeId, skill, grade, responseMs: 1000, wrongPlaceId: null, attemptId: 'a',
  reviewedAt: `${localDay}T${time}:00Z`, localDay,
})
const atlas = JSON.parse(readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8'))
const world = buildWorld(atlas)

describe('places and map', () => {
  it('has 197 places with unique ids, codes and names', () => {
    expect(PLACES).toHaveLength(197)
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(197)
    expect(new Set(PLACES.filter((p) => p.numeric).map((p) => p.numeric)).size).toBe(196)
    const names = PLACES.flatMap((p) => [p.name, ...p.aliases].map(normalize))
    expect(new Set(names).size).toBe(names.length)
    expect(quizPlaces(QUIZZES.find((q) => q.id === 'world')!)).toHaveLength(197)
  })
  it('has a point on the map for every place', () => {
    expect(PLACES.filter((p) => !world.anchors.has(p.id))).toEqual([])
  })
  it('matches codes to the right shapes', () => {
    const at = (lon: number, lat: number) => world.shapes.find((s) => geoContains(s.geometry, [lon, lat]))?.placeId
    expect([at(18, 15), at(9, 17), at(8, 9), at(20.9, 42.6), at(44, 9.8), at(134, -25)])
      .toEqual(['TCD', 'NER', 'NGA', 'XKX', 'SOM', 'AUS'])
  })
  it('shows every place of a quiz inside its frame', () => {
    const outside: string[] = []
    for (const quiz of QUIZZES) for (const [w, h] of [[1200, 700], [390, 560]] as const) {
      const project = makeProjection(quiz.frame, w, h)
      for (const p of quizPlaces(quiz)) {
        const xy = project(world.anchors.get(p.id)!.point)
        // Most of Russia lies far outside a map of Europe.
        if (p.id === 'RUS' && quiz.id === 'europe') continue
        if (!xy || xy[0] < 0 || xy[0] > w || xy[1] < 0 || xy[1] > h) outside.push(`${quiz.id}:${p.id}`)
      }
    }
    expect(outside).toEqual([])
  })
  it('lets clicks near a dot count, without stealing from a big neighbour', () => {
    const dots = [{ placeId: 'VAT', x: 100, y: 100 }]
    expect(pickPlace(102, 101, 'ITA', true, dots)).toBe('VAT')
    expect(pickPlace(112, 100, 'ITA', true, dots)).toBe('ITA')
    expect(pickPlace(112, 100, null, false, dots)).toBe('VAT')
    expect(pickPlace(140, 100, null, false, dots)).toBeNull()
  })
})

describe('typed answers', () => {
  it('accepts as you type, except when a longer name is possible', () => {
    expect(matchesWhileTyping('chad', getPlace('TCD'))).toBe(true)
    expect(matchesWhileTyping('Côte d’Ivoire', getPlace('CIV'))).toBe(true)
    expect(matchesWhileTyping('St. Lucia', getPlace('LCA'))).toBe(true)
    expect(matchesWhileTyping('Niger', getPlace('NER'))).toBe(false)
    expect(needsEnter('Niger') && needsEnter('Dominica') && needsEnter('Guinea')).toBe(true)
    expect(identify('Niger')).toBe('NER')
  })
  it('recognises every name exactly', () => {
    for (const p of PLACES) for (const name of [p.name, ...p.aliases]) expect(identify(name)).toBe(p.id)
  })
  it('forgives small typos but never swaps similar countries', () => {
    expect(identify('Kyrgystan')).toBe('KGZ')
    expect(identify('Philipines')).toBe('PHL')
    expect(identify('Nigeria')).toBe('NGA')
    expect(identify('Austria')).toBe('AUT')
    expect(identify('Irak')).toBeNull()
    expect(identify('Congo')).toBeNull()
    expect(identify('')).toBeNull()
  })
})

describe('scheduling', () => {
  it('widens the gaps after correct answers and closes them after a miss', () => {
    const history = [review('TCD', '2026-01-01')]
    const gaps: number[] = []
    for (let i = 0; i < 4; i++) {
      const card = deriveCards(history).get('TCD:locate')!
      gaps.push(daysBetween(card.lastDay, card.dueDay))
      history.push(review('TCD', card.dueDay))
    }
    expect(gaps[0]).toBeGreaterThan(0)
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1]!)
    const before = deriveCards(history).get('TCD:locate')!
    history.push(review('TCD', before.dueDay, AGAIN))
    const after = deriveCards(history).get('TCD:locate')!
    expect(daysBetween(after.lastDay, after.dueDay)).toBeLessThan(gaps.at(-1)!)
  })
  it('counts only the first answer of the day', () => {
    const miss = review('TCD', '2026-01-01', AGAIN, 'locate', '10:00')
    const replays = ['11:00', '12:00'].map((t) => review('TCD', '2026-01-01', GOOD, 'locate', t))
    expect(deriveCards([miss, ...replays]).get('TCD:locate')).toEqual(deriveCards([miss]).get('TCD:locate'))
  })
  it('gives the same cards whatever order devices sync in', () => {
    const rs = ['2026-01-01', '2026-01-03', '2026-01-09'].flatMap((d) => [review('TCD', d), review('NER', d, AGAIN)])
    expect([...deriveCards(rs)].sort()).toEqual([...deriveCards([...rs].reverse())].sort())
  })
})

describe('daily quiz', () => {
  it('starts with five places from one region, then stops for the day', () => {
    const first = buildDaily(new Map(), '2026-01-01')
    expect(first.map((i) => i.placeId)).toEqual(['BRA', 'ARG', 'CHL', 'PER', 'COL'])
    const done = deriveCards(first.map((i) => review(i.placeId, '2026-01-01')))
    expect(buildDaily(done, '2026-01-01')).toEqual([])
  })
  it('brings back misses and caps a backlog', () => {
    const cards = deriveCards(PLACES.slice(0, 80).map((p) => review(p.id, '2026-01-01', AGAIN)))
    const daily = buildDaily(cards, '2026-01-10')
    expect(daily.filter((i) => !i.isNew)).toHaveLength(40)
    expect(daily.filter((i) => i.isNew)).toHaveLength(5)
  })
  it('unlocks naming once finding a place is familiar', () => {
    const rs = [review('BRA', '2026-01-01')]
    expect(buildDaily(deriveCards(rs), '2026-01-02').some((i) => i.skill === 'name')).toBe(false)
    let day = '2026-01-01'
    for (let i = 0; i < 4; i++) {
      day = deriveCards(rs).get(cardKey('BRA', 'locate'))!.dueDay
      rs.push(review('BRA', day))
    }
    const next = dateToDay(new Date(dayToDate(day).getTime() + 86_400_000))
    expect(buildDaily(deriveCards(rs), next)).toContainEqual({ placeId: 'BRA', skill: 'name', isNew: true })
  })
})

describe('quiz rules', () => {
  const qs: Question[] = ['TCD', 'NER', 'NGA'].map((placeId) => ({ placeId, skill: 'locate' }))
  const answer = (correct: boolean) => ({ type: 'answer', correct, responseMs: 1 }) as const

  it('asks misses again in the daily quiz without changing the score', () => {
    let s = startQuiz(qs.slice(0, 2), true)
    for (const correct of [false, true, true]) s = quizReducer(quizReducer(s, answer(correct)), { type: 'next' })
    expect(s.phase).toBe('done')
    expect(score(s)).toBe(1)
    expect(s.answers.map((a) => a.retry)).toEqual([false, false, true])
  })
  it('on timeout, counts skipped questions as misses but not unseen ones', () => {
    let s = quizReducer(startQuiz(qs, false), { type: 'skip' })
    s = quizReducer(s, { type: 'end', outcome: 'timeout' })
    expect(s.answers.map((a) => a.placeId)).toEqual(['TCD'])
    expect(s.total).toBe(3)
  })
  it('ignores a second answer during feedback', () => {
    const s = quizReducer(startQuiz(qs, false), answer(false))
    expect(quizReducer(s, answer(true))).toBe(s)
  })
})
