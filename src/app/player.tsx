import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { deriveCards, type CardState } from '../srs/scheduler'
import type { Attempt, Review } from '../srs/types'
import { Store } from '../storage/store'
import { supabase } from '../sync/client'
import { syncAll } from '../sync/sync'

export type SyncStatus = 'idle' | 'syncing' | 'failed'

interface Player {
  cards: Map<string, CardState>
  attempts: Attempt[]
  email: string | null
  syncStatus: SyncStatus
  addReview(review: Review): void
  addAttempt(attempt: Attempt): void
  sync(): void
}

const Context = createContext<Player | null>(null)

export function usePlayer(): Player {
  const player = useContext(Context)
  if (!player) throw new Error('usePlayer needs a PlayerProvider')
  return player
}

interface Session {
  owner: string
  email: string | null
}
const GUEST: Session = { owner: 'guest', email: null }

export function PlayerProvider({ children }: { children: ReactNode }) {
  // Undefined until we know whether someone is signed in.
  const [session, setSession] = useState<Session | undefined>(supabase ? undefined : GUEST)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      const next = s ? { owner: s.user.id, email: s.user.email ?? null } : GUEST
      // Token refreshes fire this too; only a different player matters.
      setSession((prev) => (prev?.owner === next.owner ? prev : next))
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (!session) return <p className="notice">Loading your progress…</p>
  // The key gives each player a completely fresh state.
  return <LoadedPlayer key={session.owner} session={session}>{children}</LoadedPlayer>
}

function LoadedPlayer({ session, children }: { session: Session; children: ReactNode }) {
  const [store, setStore] = useState<Store | null>(null)
  const [reviews, setReviews] = useState<Review[]>([])
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')
  const [error, setError] = useState(false)
  const syncing = useRef(false)

  const load = useCallback(async (from: Store) => {
    const [r, a] = await Promise.all([from.all('reviews'), from.all('attempts')])
    setReviews(r)
    setAttempts(a)
  }, [])

  const sync = useCallback(async (target: Store | null) => {
    if (!supabase || !session.email || !target || syncing.current) return
    syncing.current = true
    setSyncStatus('syncing')
    try {
      await syncAll(target, supabase)
      await load(target)
      setSyncStatus('idle')
    } catch (e) {
      // Nothing is lost: unsent rows stay marked and go with the next sync.
      console.error('Sync failed', e)
      setSyncStatus('failed')
    } finally {
      syncing.current = false
    }
  }, [load, session.email])

  useEffect(() => {
    let opened: Store | null = null
    let cancelled = false
    void (async () => {
      try {
        const next = await Store.open(session.owner)
        if (cancelled) return next.close()
        opened = next
        if (session.owner !== GUEST.owner) {
          const guest = await Store.open(GUEST.owner)
          await next.absorb(guest)
          guest.close()
        }
        await load(next)
        if (cancelled) return
        setStore(next)
        void sync(next)
      } catch (e) {
        console.error('Could not open saved progress', e)
        if (!cancelled) setError(true)
      }
    })()
    return () => {
      cancelled = true
      opened?.close()
    }
  }, [session.owner, load, sync])

  useEffect(() => {
    const retry = () => void sync(store)
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [store, sync])

  const cards = useMemo(() => deriveCards(reviews), [reviews])

  const value = useMemo<Player | null>(
    () =>
      store && {
        cards,
        attempts,
        email: session.email,
        syncStatus,
        addReview(review) {
          setReviews((all) => [...all, review])
          store.add('reviews', review).catch(() => setError(true))
        },
        addAttempt(attempt) {
          setAttempts((all) => [...all, attempt])
          store.add('attempts', attempt).then(() => sync(store), () => setError(true))
        },
        sync: () => void sync(store),
      },
    [store, cards, attempts, session.email, syncStatus, sync],
  )

  if (error) {
    return <p className="notice">This browser isn't saving your progress. Leave private browsing or free up storage, then reload the page.</p>
  }
  if (!value) return <p className="notice">Loading your progress…</p>
  return <Context.Provider value={value}>{children}</Context.Provider>
}
