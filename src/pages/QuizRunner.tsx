import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { usePlayer } from '../app/player'
import { getPlace, PLACES } from '../data/places'
import type { FrameId } from '../data/quizzes'
import { MapView, type Paint } from '../map/MapView'
import { useWorld } from '../map/useWorld'
import { identify, matchesWhileTyping, needsEnter } from '../quiz/answers'
import { quizReducer, score, startQuiz, type Question } from '../quiz/engine'
import { localDay } from '../srs/day'
import { AGAIN, GOOD, type Attempt } from '../srs/types'
import { formatTime } from './format'
import { Results } from './Results'

/** Keeps land out from under the question at the top and the buttons below. */
const inset = (width: number) =>
  width < 700 ? { top: 190, right: 0, bottom: 64, left: 0 } : { top: 104, right: 0, bottom: 60, left: 0 }

interface Props {
  quizId: string
  title: string
  mode: Attempt['mode']
  questions: Question[]
  retryMisses: boolean
  frameFor: (q: Question) => FrameId
  /** Null counts up instead of down. */
  timeLimit: number | null
  onAgain: () => void
}

export function QuizRunner({ quizId, title, mode, questions, retryMisses, frameFor, timeLimit, onAgain }: Props) {
  const { addReview, addAttempt } = usePlayer()
  const { world, failed } = useWorld()
  const [quiz, dispatch] = useReducer(quizReducer, null, () => startQuiz(questions, retryMisses))
  const [attemptId] = useState(() => crypto.randomUUID())
  const [text, setText] = useState('')
  const [hint, setHint] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const asking = quiz.phase === 'asking' && world !== null
  const elapsed = useClock(asking)
  const shownAt = useRef(0)
  const current = quiz.queue[0]
  const questionKey = `${current?.placeId}:${current?.skill}:${quiz.answers.length}:${quiz.queue.length}`

  useEffect(() => {
    if (!asking) return
    shownAt.current = elapsed.now()
    setText('')
    setHint('')
    input.current?.focus()
  }, [questionKey, asking])

  const timeUp = timeLimit !== null && elapsed.ms >= timeLimit
  useEffect(() => {
    if (timeUp) dispatch({ type: 'end', outcome: 'timeout' })
  }, [timeUp])

  // Save each answer the moment it is given, so leaving early loses nothing.
  const saved = useRef(0)
  useEffect(() => {
    for (const a of quiz.answers.slice(saved.current)) {
      const now = new Date()
      addReview({
        id: crypto.randomUUID(), placeId: a.placeId, skill: a.skill, grade: a.correct ? GOOD : AGAIN,
        responseMs: a.responseMs, wrongPlaceId: a.wrongPlaceId, attemptId, reviewedAt: now.toISOString(), localDay: localDay(now),
      })
    }
    saved.current = quiz.answers.length
  }, [quiz.answers, addReview, attemptId])

  const finished = useRef(false)
  useEffect(() => {
    if (quiz.phase !== 'done' || finished.current || !quiz.outcome || !quiz.answers.length) return
    finished.current = true
    addAttempt({
      id: attemptId, quizId, mode, score: score(quiz), total: quiz.total, outcome: quiz.outcome,
      durationMs: Math.round(elapsed.now()), finishedAt: new Date().toISOString(),
    })
  }, [quiz, addAttempt, attemptId, quizId, mode, elapsed])

  const last = quiz.phase === 'feedback' ? quiz.answers.at(-1)! : null
  const next = useCallback(() => dispatch({ type: 'next' }), [])
  useEffect(() => {
    if (!last) return
    const began = performance.now()
    const timer = setTimeout(next, last.correct ? 700 : 2600)
    const onKey = (e: KeyboardEvent) => {
      // The Enter that submitted the answer must not also dismiss the result.
      if (e.key === 'Enter' && !e.repeat && e.timeStamp > began && !(e.target instanceof HTMLButtonElement)) next()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
    }
  }, [last, next])

  const answer = (correct: boolean, wrongPlaceId: string | null = null) =>
    dispatch({ type: 'answer', correct, wrongPlaceId, responseMs: Math.round(elapsed.now() - shownAt.current) })

  const frame = frameFor(current ?? questions[0]!)
  const paint = useMemo(() => {
    const map = new Map<string, Paint>()
    if (!current) return map
    const inQuiz = new Set(
      quizId === 'daily' ? PLACES.filter((p) => p.region === frame).map((p) => p.id) : questions.map((q) => q.placeId),
    )
    for (const p of PLACES) if (!inQuiz.has(p.id)) map.set(p.id, 'muted')
    // Colouring in answers while clicking would leave the rest to guess from.
    if (mode === 'type') for (const a of quiz.answers) map.set(a.placeId, a.correct ? 'right' : 'wrong')
    if (last) {
      if (last.wrongPlaceId) map.set(last.wrongPlaceId, 'wrong')
      map.set(last.placeId, last.correct ? 'right' : 'target')
    } else if (current.skill === 'name') map.set(current.placeId, 'target')
    return map
  }, [current, frame, last, mode, questions, quiz.answers, quizId])

  if (failed) return <p className="notice">The map didn't load. Check your connection, then reload the page.</p>
  if (!world) return <p className="notice">Loading the map…</p>
  if (quiz.phase === 'done' || !current) {
    return <Results {...{ quiz, quizId, title, mode, world, attemptId, onAgain }} frame={quizId === 'daily' ? 'world' : frame} durationMs={elapsed.ms} />
  }

  const target = getPlace(current.placeId)
  const naming = current.skill === 'name'

  const type = (value: string) => {
    if (!asking) return
    setText(value)
    setHint(needsEnter(value) ? 'Press Enter if that is the full name.' : '')
    if (matchesWhileTyping(value, target)) answer(true)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!asking || !text.trim()) return
    const named = identify(text)
    if (!named) setHint(`"${text.trim()}" isn't a country in this quiz. Check the spelling.`)
    else answer(named === target.id, named === target.id ? null : named)
  }

  const wrongName = last?.wrongPlaceId ? getPlace(last.wrongPlaceId).name : null
  const feedback = last && (last.correct ? 'Right' : wrongName ? (naming ? `Not ${wrongName}` : `That's ${wrongName}`) : 'Missed')
  const ask = last?.correct === false && naming ? target.name : naming ? 'Which country is this?' : target.name
  const answered = quiz.answers.filter((a) => !a.retry).length

  return (
    <main className="quiz">
      <div className="track" aria-hidden="true"><i style={{ width: `${(answered / quiz.total) * 100}%` }} /></div>
      <header className="hud">
        <h1 className="sr-only">{title}</h1>
        <div className="question">
        <div className={`sign ${last ? (last.correct ? 'is-right' : 'is-wrong') : ''}`} aria-live="polite">
          <strong>{last?.correct && naming ? target.name : ask}</strong>
          <span>{feedback ?? (current.retry ? 'One more try' : current.isNew ? 'New today' : naming ? 'Type its name' : 'Click it on the map')}</span>
        </div>
        {naming && (
          <form onSubmit={submit}>
            <label className="sr-only" htmlFor="answer">Country name</label>
            <input id="answer" ref={input} value={text} onChange={(e) => type(e.target.value)} placeholder="Country name"
              autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} aria-describedby="answer-hint" />
            <p id="answer-hint" role="status">{last ? '' : hint}</p>
          </form>
        )}
        </div>
        <dl className="stats">
          <div><dt>Answered</dt><dd>{answered} of {quiz.total}</dd></div>
          <div><dt>Right</dt><dd>{score(quiz)}</dd></div>
          <div><dt>{timeLimit === null ? 'Time' : 'Time left'}</dt>
            <dd className={timeLimit !== null && timeLimit - elapsed.ms < 30_000 ? 'low' : ''}>
              {formatTime(timeLimit === null ? elapsed.ms : timeLimit - elapsed.ms)}
            </dd></div>
        </dl>
      </header>

      <MapView world={world} frame={frame} paint={paint} label={naming ? `Map with one country highlighted` : 'Map to click on'}
        ring={naming || last?.correct === false ? target.id : null}
        names={last ? [target.id, ...(last.wrongPlaceId ? [last.wrongPlaceId] : [])].map((id) => ({ placeId: id, text: getPlace(id).name })) : []}
        onPick={asking && !naming ? (id) => answer(id === target.id, id === target.id ? null : id) : undefined}
        inset={inset} resetKey={last?.correct === false ? questionKey : `${frame}:${naming}`} />

      <footer className="controls">
        <div className="actions">
          {last ? (
            <button className="button" onClick={next}>Continue</button>
          ) : (
            <>
              <button className="button quiet" onClick={() => answer(false)}>I don't know</button>
              {quiz.queue.length > 1 && <button className="button quiet" onClick={() => dispatch({ type: 'skip' })}>Skip for now</button>}
            </>
          )}
          {quiz.answers.length > 0 || current.skipped
            ? <button className="link" onClick={() => dispatch({ type: 'end', outcome: 'gave_up' })}>End quiz</button>
            : <Link className="link" to="/">Leave quiz</Link>}
        </div>
      </footer>
    </main>
  )
}

/** Time spent answering. Stops while results are shown. */
function useClock(running: boolean) {
  const total = useRef(0)
  const since = useRef<number | null>(null)
  const [ms, setMs] = useState(0)
  const now = useCallback(() => total.current + (since.current === null ? 0 : performance.now() - since.current), [])
  useEffect(() => {
    if (!running) return
    since.current = performance.now()
    const timer = setInterval(() => setMs(now()), 200)
    return () => {
      clearInterval(timer)
      total.current = now()
      since.current = null
      setMs(total.current)
    }
  }, [running, now])
  return useMemo(() => ({ ms, now }), [ms, now])
}
