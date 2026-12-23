import atlasUrl from 'world-atlas/countries-50m.json?url'
import { useEffect, useState } from 'react'
import { buildWorld, type Atlas, type WorldMap } from './geo'

let loading: Promise<WorldMap> | null = null

function load(): Promise<WorldMap> {
  loading ??= fetch(atlasUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`Map request failed: ${r.status}`)
      return r.json() as Promise<Atlas>
    })
    .then(buildWorld)
    .catch((e: unknown) => {
      loading = null // so the next visit tries again
      throw e
    })
  return loading
}

export function useWorld(): { world: WorldMap | null; failed: boolean } {
  const [world, setWorld] = useState<WorldMap | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    load().then(setWorld, () => setFailed(true))
  }, [])
  return { world, failed }
}
