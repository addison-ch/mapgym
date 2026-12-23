import { geoGraticule10, geoPath } from 'd3-geo'
import { select } from 'd3-selection'
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom'
import { memo, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import type { FrameId } from '../data/quizzes'
import { makeProjection, type Inset, type Shape, type WorldMap } from './geo'
import { DOT, pickPlace } from './hit'

/** How a place is painted. Places left out get the plain land colour. */
export type Paint = 'muted' | 'learning' | 'familiar' | 'strong' | 'right' | 'wrong' | 'target'

interface Props {
  world: WorldMap
  frame: FrameId
  paint: Map<string, Paint>
  label: string
  /** Names to print on the map. */
  names?: { placeId: string; text: string }[]
  /** Draws a ring around this place, so tiny targets can be found. */
  ring?: string | null
  onPick?: (placeId: string) => void
  /** Places smaller than this on screen, in pixels, are drawn as dots. */
  dotBelow?: number
  /** Room for floating controls, given the map's width. Must be a stable function. */
  inset?: (width: number) => Inset
  /** Change this to zoom back out to the whole frame. */
  resetKey?: unknown
}

export function MapView({ world, frame, paint, label, names = [], ring, onPick, dotBelow = 14, inset, resetKey }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const behaviour = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const [view, setView] = useState<ZoomTransform>(zoomIdentity)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect
      if (width > 0 && height > 0) setSize({ width: Math.round(width), height: Math.round(height) })
    })
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  const drawn = useMemo(() => {
    if (!size) return null
    const projection = makeProjection(frame, size.width, size.height, inset?.(size.width))
    const path = geoPath(projection).digits(1)
    const paths = world.shapes.map((s) => ({ shape: s, d: path(s.geometry) ?? '' })).filter((p) => p.d)
    const points = new Map<string, { x: number; y: number; extent: number }>()
    for (const [placeId, { point, main }] of world.anchors) {
      const xy = projection(point)
      if (!xy) continue
      const [[x0, y0], [x1, y1]] = main ? path.bounds(main) : [[0, 0], [0, 0]]
      points.set(placeId, { x: xy[0], y: xy[1], extent: Math.max(x1 - x0, y1 - y0, 0) })
    }
    return { paths, points, grid: path(geoGraticule10()) ?? '' }
  }, [world, frame, size, inset])

  useEffect(() => {
    if (!size || !svg.current) return
    const { width, height } = size
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 24])
      .extent([[0, 0], [width, height]])
      .translateExtent([[0, 0], [width, height]])
      .clickDistance(6)
      .on('zoom', (e: { transform: ZoomTransform }) => setView(e.transform))
    behaviour.current = z
    const s = select(svg.current)
    s.call(z).on('dblclick.zoom', null)
    return () => void s.on('.zoom', null)
  }, [size])

  useEffect(() => {
    if (svg.current && behaviour.current) select(svg.current).call(behaviour.current.transform, zoomIdentity)
  }, [frame, resetKey, size])

  const zoomBy = (factor: number) => {
    if (svg.current && behaviour.current) select(svg.current).call(behaviour.current.scaleBy, factor)
  }

  const dots = useMemo(
    () =>
      [...(drawn?.points ?? [])]
        .filter(([, p]) => p.extent * view.k < dotBelow)
        .map(([placeId, p]) => ({ placeId, x: view.applyX(p.x), y: view.applyY(p.y) })),
    [drawn, view, dotBelow],
  )

  const click = (e: MouseEvent<SVGSVGElement>) => {
    if (!onPick) return
    const bounds = e.currentTarget.getBoundingClientRect()
    const land = (e.target as Element).closest('path:not(.grid)')
    const picked = pickPlace(e.clientX - bounds.left, e.clientY - bounds.top, land?.getAttribute('data-place') ?? null, !!land, dots)
    if (picked) onPick(picked)
  }

  const ringAt = ring ? drawn?.points.get(ring) : undefined

  return (
    <div className="map" ref={box}>
      {size && drawn && (
        <svg ref={svg} width={size.width} height={size.height} role="img" aria-label={label} onClick={click} className={onPick && 'pickable'}>
          <g transform={view.toString()}>
            <path className="grid" d={drawn.grid} />
            <Land paths={drawn.paths} paint={paint} />
          </g>
          {dots.map((d) => (
            <circle key={d.placeId} className={`dot ${paint.get(d.placeId) ?? ''}`} cx={d.x} cy={d.y} r={DOT} />
          ))}
          {ringAt && ringAt.extent * view.k < 40 && (
            <circle className="ring" cx={view.applyX(ringAt.x)} cy={view.applyY(ringAt.y)} r={26} />
          )}
          {names.map(({ placeId, text }) => {
            const p = drawn.points.get(placeId)
            if (!p) return null
            // Keep names readable when a place sits at the edge of the map.
            const x = Math.min(size.width - 70, Math.max(70, view.applyX(p.x)))
            const y = Math.min(size.height - 12, Math.max(24, view.applyY(p.y) - 14))
            return <text key={placeId} className="name" x={x} y={y}>{text}</text>
          })}
        </svg>
      )}
      <div className="zoom">
        <button onClick={() => zoomBy(1.8)} aria-label="Zoom in">+</button>
        <button onClick={() => zoomBy(1 / 1.8)} aria-label="Zoom out">−</button>
      </div>
    </div>
  )
}

const Land = memo(function Land({ paths, paint }: { paths: { shape: Shape; d: string }[]; paint: Map<string, Paint> }) {
  return paths.map(({ shape, d }) => (
    <path key={shape.key} d={d} data-place={shape.placeId ?? undefined}
      className={shape.placeId ? paint.get(shape.placeId) : 'muted'} />
  ))
})
