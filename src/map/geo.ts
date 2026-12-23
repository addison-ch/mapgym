import { geoArea, geoAzimuthalEqualArea, geoCentroid, geoEqualEarth, type GeoProjection } from 'd3-geo'
import type { Feature, Geometry, MultiPoint, Polygon, Position } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { PLACES } from '../data/places'
import type { FrameId } from '../data/quizzes'

export interface Shape {
  key: string
  /** Null for territories that are drawn but never asked about. */
  placeId: string | null
  geometry: Geometry
}

export interface WorldMap {
  shapes: Shape[]
  /** One representative point and main landmass per place. */
  anchors: Map<string, { point: [number, number]; main: Polygon | null }>
}

/** Shapes without their own code that belong to a place in our list. */
const BY_NAME: Record<string, string> = { Kosovo: 'XKX', Somaliland: 'SOM', 'N. Cyprus': 'CYP' }
/** Shares Australia's code but is a separate shape. */
const NOT_A_PLACE = new Set(['Ashmore and Cartier Is.'])
/** Tuvalu is missing from the 1:50m shapes; Kiribati's largest island is far from its capital. */
const POINTS: Record<string, [number, number]> = { TUV: [179.2, -8.52], KIR: [173, 1.42] }

export type Atlas = Topology<{ countries: GeometryCollection<{ name: string }> }>

export function buildWorld(atlas: Atlas): WorldMap {
  const byNumeric = new Map(PLACES.filter((p) => p.numeric).map((p) => [p.numeric, p.id]))
  const shapes: Shape[] = []
  const anchors: WorldMap['anchors'] = new Map()

  feature(atlas, atlas.objects.countries).features.forEach((f: Feature<Geometry, { name: string }>, i) => {
    const { name } = f.properties
    if (name === 'Antarctica') return
    const placeId = NOT_A_PLACE.has(name) ? null : (BY_NAME[name] ?? byNumeric.get(String(f.id)) ?? null)
    shapes.push({ key: `${name}-${i}`, placeId, geometry: f.geometry })
    // Somaliland and Northern Cyprus add land to a place; they don't stand for it.
    if (!placeId || (name in BY_NAME && name !== 'Kosovo')) return
    const main = largestPolygon(f.geometry)
    anchors.set(placeId, { point: POINTS[placeId] ?? geoCentroid(main), main: placeId in POINTS ? null : main })
  })
  for (const [id, point] of Object.entries(POINTS)) if (!anchors.has(id)) anchors.set(id, { point, main: null })
  return { shapes, anchors }
}

function largestPolygon(g: Geometry): Polygon {
  const parts: Position[][][] = g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : []
  const polygons = parts.map((coordinates): Polygon => ({ type: 'Polygon', coordinates }))
  return polygons.reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a))
}

/** West, south, east, north. East may pass 180 to cross the date line. */
const FRAMES: Record<Exclude<FrameId, 'world'>, [number, number, number, number]> = {
  africa: [-26, -36, 60, 38],
  asia: [26, -11, 146, 54],
  europe: [-24, 34, 50, 70],
  'north-america': [-135, 7, -58, 68],
  'caribbean-central': [-93, 7, -58.5, 27],
  'south-america': [-82, -56, -34, 13],
  oceania: [112, -48, 206, 18],
}

/** Space to keep clear of land, in pixels, for controls that float over the map. */
export interface Inset {
  top: number
  right: number
  bottom: number
  left: number
}
const NO_INSET: Inset = { top: 0, right: 0, bottom: 0, left: 0 }

export function makeProjection(frame: FrameId, width: number, height: number, inset = NO_INSET): GeoProjection {
  const pad = Math.min(width, height) * 0.03
  const extent: [[number, number], [number, number]] = [
    [inset.left + pad, inset.top + pad],
    [Math.max(inset.left + pad + 50, width - inset.right - pad), Math.max(inset.top + pad + 50, height - inset.bottom - pad)],
  ]
  if (frame === 'world') {
    const corners: MultiPoint = { type: 'MultiPoint', coordinates: [[-168, 0], [190, 0], [11, 80], [11, -56]] }
    return geoEqualEarth().rotate([-11, 0]).fitExtent(extent, corners)
  }
  const [w, s, e, n] = FRAMES[frame]
  const edge: Position[] = []
  for (let i = 0; i <= 8; i++) {
    const lon = w + ((e - w) * i) / 8
    const lat = s + ((n - s) * i) / 8
    edge.push([lon, s], [lon, n], [w, lat], [e, lat])
  }
  return geoAzimuthalEqualArea()
    .rotate([-(w + e) / 2, -(s + n) / 2])
    .clipAngle(100)
    .fitExtent(extent, { type: 'MultiPoint', coordinates: edge })
    .clipExtent([[-width, -height], [2 * width, 2 * height]])
}
