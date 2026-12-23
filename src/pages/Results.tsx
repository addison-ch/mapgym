import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { usePlayer } from '../app/player'
import { getPlace } from '../data/places'
import type { FrameId } from '../data/quizzes'
import type { WorldMap } from '../map/geo'
import { MapView, type Paint } from '../map/MapView'
import { bestAttempt, score, type QuizState } from '../quiz/engine'
import { buildDaily } from '../srs/daily'
import { localDay } from '../srs/day'
import type { Attempt } from '../srs/types'
import { formatTime } from './format'

interface Props {
  quiz: QuizState
  quizId: string
  title: string
  mode: Attempt['mode']
  world: WorldMap
  frame: FrameId
  attemptId: string
  durationMs: number
  onAgain: () => void
}

export function Results({ quiz, quizId, title, mode, world, frame, attemptId, durationMs, onAgain }: Props) {
  const { attempts, cards } = usePlayer()
  const daily = quizId === 'daily'
  const right = score(quiz)
  const first = quiz.answers.filter((a) => !a.retry)
  const misses = first.filter((a) => !a.correct)
  const paint = useMemo(() => {
    const map = new Map<string, Paint>()
    for (const a of quiz.answers) if (!a.retry && map.get(a.placeId) !== 'wrong') map.set(a.placeId, a.correct ? 'right' : 'wrong')
    return map
  }, [quiz.answers])

  const best = bestAttempt(attempts, quizId, mode)
  const others = attempts.some((a) => a.quizId === quizId && a.mode === mode && a.id !== attemptId)
  const more = daily && buildDaily(cards, localDay()).length > 0
  const heading = quiz.outcome === 'timeout' ? "Time's up" : right === quiz.total ? 'Every one right' : title

  return (
    <main className="quiz">
      <header className="quiz-bar">
        <div className="sign">
          <h1>{right} of {quiz.total}</h1>
          <span>{heading}</span>
        </div>
        <dl className="stats">
          <div><dt>Time</dt><dd>{formatTime(durationMs)}</dd></div>
          {!daily && best && (
            <div><dt>Your best</dt><dd>{others && best.id === attemptId ? 'This one' : `${best.score} in ${formatTime(best.durationMs)}`}</dd></div>
          )}
        </dl>
      </header>
      <MapView world={world} frame={frame} paint={paint} label="Map of your answers"
        names={misses.length <= 12 ? misses.map((m) => ({ placeId: m.placeId, text: getPlace(m.placeId).name })) : []} />
      <footer className="controls results">
        {misses.length > 0 && (
          <section>
            <h2>Missed. These will come back in your daily quiz.</h2>
            <ul>
              {misses.map((m) => (
                <li key={`${m.placeId}:${m.skill}`}>
                  {getPlace(m.placeId).name}
                  {m.wrongPlaceId && <span> (you said {getPlace(m.wrongPlaceId).name})</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="actions">
          {(!daily || more) && <button className="button" onClick={onAgain}>{daily ? 'Keep going' : 'Play again'}</button>}
          <Link className={`button ${!daily || more ? 'quiet' : ''}`} to="/">Back to your map</Link>
        </div>
      </footer>
    </main>
  )
}
