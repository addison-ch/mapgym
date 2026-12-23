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
import { formatDue } from './format'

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
      <header className="top">
        <h1>mapgym</h1>
        <Account />
      </header>

      <section className="today">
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
        {cards.size === 0 && <p>Learn the world map a few countries a day. Each one comes back just before you'd forget it.</p>}
      </section>

      <section className="progress" aria-label="Your progress">
        {failed && <p className="notice">The map didn't load. Check your connection, then reload the page.</p>}
        {world ? (
          <MapView world={world} frame="world" paint={paint} label="World map coloured by how well you know each country" onPick={setPicked} dotBelow={4}
            names={picked ? [{ placeId: picked, text: getPlace(picked).name }] : []} />
        ) : !failed && <p className="notice">Loading the map…</p>}
        <div className="legend">
          <fieldset>
            <legend className="sr-only">Show progress for</legend>
            {([['locate', 'Finding'], ['name', 'Naming']] as const).map(([id, name]) => (
              <label key={id}><input type="radio" name="skill" checked={skill === id} onChange={() => setSkill(id)} />{name}</label>
            ))}
          </fieldset>
          <ul>
            {LEVELS.map((l) => <li key={l.id}><i className={l.id} />{l.name} <b>{counts[l.id]}</b></li>)}
          </ul>
          <p role="status">
            {picked && `${getPlace(picked).name}: ${pickedCard ? formatDue(pickedCard.dueDay, today) : 'not started'}`}
          </p>
        </div>
      </section>

      <section className="library">
        <h2>All quizzes</h2>
        <table>
          <thead><tr><th scope="col">Quiz</th><th scope="col">Click it</th><th scope="col">Name it</th></tr></thead>
          <tbody>
            {QUIZZES.map((q) => {
              const total = quizPlaces(q).length
              return (
                <tr key={q.id}>
                  <th scope="row">{q.name}<small>{plural(total, 'country', 'countries')}</small></th>
                  {(['click', 'type'] as Mode[]).map((mode) => {
                    const best = bestAttempt(attempts, q.id, mode)
                    return (
                      <td key={mode}>
                        <Link className="button quiet" to={`/quiz/${q.id}/${mode}`} aria-label={`${mode === 'click' ? 'Click' : 'Name'} the countries: ${q.name}`}>Play</Link>
                        <small>{best ? `Best ${best.score}` : ''}</small>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>
    </main>
  )
}
