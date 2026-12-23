import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Account } from '../app/Account'
import { usePlayer } from '../app/player'
import { getPlace, PLACES } from '../data/places'
import { QUIZZES, quizPlaces, type Mode } from '../data/quizzes'
import { MapView, type Paint } from '../map/MapView'
import { useWorld } from '../map/useWorld'
import { bestAttempt } from '../quiz/engine'
import { buildDaily } from '../srs/daily'
import { localDay } from '../srs/day'
import { cardKey, strength, type Strength } from '../srs/scheduler'
import type { Skill } from '../srs/types'
import { formatDue, panelInset } from './format'

const LEVELS: { id: Strength; name: string }[] = [
  { id: 'new', name: 'Not started' },
  { id: 'learning', name: 'Learning' },
  { id: 'familiar', name: 'Familiar' },
  { id: 'strong', name: 'Strong' },
]
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function Home() {
  const { cards, attempts } = usePlayer()
  const { world, failed } = useWorld()
  const [skill, setSkill] = useState<Skill>('locate')
  const [picked, setPicked] = useState<string | null>(null)
  const today = localDay()

  const daily = useMemo(() => buildDaily(cards, today), [cards, today])
  const fresh = daily.filter((i) => i.isNew).length
  const due = daily.length - fresh

  const { paint, counts } = useMemo(() => {
    const paint = new Map<string, Paint>()
    const counts: Record<Strength, number> = { new: 0, learning: 0, familiar: 0, strong: 0 }
    for (const p of PLACES) {
      const s = strength(cards.get(cardKey(p.id, skill)))
      counts[s]++
      if (s !== 'new') paint.set(p.id, s)
    }
    return { paint, counts }
  }, [cards, skill])

  const pickedCard = picked ? cards.get(cardKey(picked, skill)) : undefined

  return (
    <main className="home">
      <div className="stage">
        <header className="top">
          <h1>mapgym</h1>
          <Account />
        </header>

        <section className="panel">
          <div className="sign">
            <h2>{daily.length ? "Today's quiz" : 'Done for today'}</h2>
            <span>
              {daily.length
                ? [due && `${due} to review`, fresh && `${fresh} new`].filter(Boolean).join(' and ')
                : 'New questions tomorrow'}
            </span>
          </div>
          {daily.length > 0 && <Link className="button big" to="/daily">Start</Link>}
          {!daily.length && <p>Want more? Pick any quiz below. Anything you miss comes back in your daily quiz.</p>}
          {cards.size === 0 && <p>Learn a few countries a day and watch the world light up. Each one comes back just before you'd forget it.</p>}
        </section>

        {failed && <p className="notice">The map didn't load. Check your connection, then reload the page.</p>}
        {world ? (
          <MapView world={world} frame="world" paint={paint} label="World map, brighter where you know the country better" onPick={setPicked}
            dotBelow={4} inset={panelInset} names={picked ? [{ placeId: picked, text: getPlace(picked).name }] : []} />
        ) : !failed && <p className="notice">Loading the map…</p>}

        <section className="legend" aria-label="Your progress">
          <fieldset>
            <legend className="sr-only">Show progress for</legend>
            {([['locate', 'Finding'], ['name', 'Naming']] as const).map(([id, name]) => (
              <label key={id}><input type="radio" name="skill" checked={skill === id} onChange={() => setSkill(id)} /><span>{name}</span></label>
            ))}
          </fieldset>
          <ul>
            {LEVELS.map((l) => <li key={l.id}><i className={l.id} />{l.name} <b>{counts[l.id]}</b></li>)}
          </ul>
          <p role="status">
            {picked && `${getPlace(picked).name}: ${pickedCard ? formatDue(pickedCard.dueDay, today) : 'not started'}`}
          </p>
        </section>
      </div>

      <section className="library">
        <h2>All quizzes</h2>
        <ul>
          {QUIZZES.map((q) => {
            const places = quizPlaces(q)
            const lit = (s: Strength) => places.filter((p) => strength(cards.get(cardKey(p.id, skill))) === s).length
            return (
              <li key={q.id}>
                <h3>{q.name}</h3>
                <small>{plural(places.length, 'country', 'countries')}</small>
                <div className="lit" aria-hidden="true">
                  {(['strong', 'familiar', 'learning'] as const).map((s) => (
                    <i key={s} className={s} style={{ width: `${(lit(s) / places.length) * 100}%` }} />
                  ))}
                </div>
                <div className="modes">
                  {(['click', 'type'] as Mode[]).map((mode) => {
                    const best = bestAttempt(attempts, q.id, mode)
                    const verb = mode === 'click' ? 'Click it' : 'Name it'
                    return (
                      <Link key={mode} className="button quiet" to={`/quiz/${q.id}/${mode}`} aria-label={`${verb}: ${q.name}`}>
                        {verb}{best && <small>Best {best.score}</small>}
                      </Link>
                    )
                  })}
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </main>
  )
}
