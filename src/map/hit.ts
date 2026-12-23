export interface Marker {
  placeId: string
  x: number
  y: number
}

/** Radius of the dot drawn for a tiny country, in screen pixels. */
export const DOT = 5
/** How far from a dot a click in open water still counts. */
const NEAR = 18

/**
 * Work out which place a click means. A dot wins if the click is on it, then
 * the country under the pointer, then the closest dot nearby.
 */
export function pickPlace(x: number, y: number, under: string | null, overLand: boolean, dots: Marker[]): string | null {
  let nearest: Marker | null = null
  let distance = Infinity
  for (const dot of dots) {
    const d = Math.hypot(dot.x - x, dot.y - y)
    if (d < distance) {
      distance = d
      nearest = dot
    }
  }
  if (nearest && distance <= DOT + 2) return nearest.placeId
  if (under) return under
  return nearest && !overLand && distance <= NEAR ? nearest.placeId : null
}
