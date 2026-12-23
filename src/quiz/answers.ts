import { PLACES, type Place } from '../data/places'

export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^the /, '')
    .replace(/^st /, 'saint ')
}

const NAMES = PLACES.flatMap((p) => [p.name, ...p.aliases].map((n) => ({ placeId: p.id, text: normalize(n) })))
const EXACT = new Map(NAMES.map((n) => [n.text, n.placeId]))

/** Is this a full name that also begins a longer one, like Niger and Nigeria? */
export function needsEnter(text: string): boolean {
  const t = normalize(text)
  return EXACT.has(t) && NAMES.some((n) => n.text !== t && n.text.startsWith(t))
}

/** True as soon as the target is typed exactly, unless a longer name is still possible. */
export const matchesWhileTyping = (text: string, target: Place) =>
  EXACT.get(normalize(text)) === target.id && !needsEnter(text)

const allowedTypos = (length: number) => (length >= 9 ? 2 : length >= 5 ? 1 : 0)

/**
 * The place a submitted answer means, allowing small typos. Null if it is not
 * recognisable, or is equally close to two places.
 */
export function identify(text: string): string | null {
  const t = normalize(text)
  if (!t) return null
  const exact = EXACT.get(t)
  if (exact) return exact

  let best = Infinity
  let found = new Set<string>()
  for (const n of NAMES) {
    const limit = allowedTypos(n.text.length)
    if (Math.abs(n.text.length - t.length) > limit) continue
    const d = editDistance(t, n.text)
    if (d > limit || d > best) continue
    if (d < best) {
      best = d
      found = new Set()
    }
    found.add(n.placeId)
  }
  return found.size === 1 ? [...found][0]! : null
}

/** Edits between two strings; swapping two neighbouring letters counts as one. */
export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)])
  for (let j = 0; j <= b.length; j++) d[0]![j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1)
      d[i]![j] = v
    }
  }
  return d[a.length]![b.length]!
}
