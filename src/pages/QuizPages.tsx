import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { usePlayer } from '../app/player'
import { getPlace } from '../data/places'
import { QUIZZES, quizPlaces, timeLimitMs, type Mode } from '../data/quizzes'
import { shuffle, type Question } from '../quiz/engine'
import { buildDaily } from '../srs/daily'
import { localDay } from '../srs/day'
import { QuizRunner } from './QuizRunner'

export function DailyPage() {
  const { cards } = usePlayer()
  const [round, setRound] = useState(0)
  return <Daily key={round} build={() => shuffle(buildDaily(cards, localDay()))} onAgain={() => setRound(round + 1)} />
}

function Daily({ build, onAgain }: { build: () => Question[]; onAgain: () => void }) {
  // Built once: answering changes the cards, and must not change the questions.
  const [questions] = useState(build)
  if (!questions.length) return <Navigate to="/" replace />
  return (
    <QuizRunner quizId="daily" title="Today's quiz" mode="mixed" questions={questions} retryMisses
      frameFor={(q) => getPlace(q.placeId).region} timeLimit={null} onAgain={onAgain} />
  )
}

export function LibraryQuizPage() {
  const { quizId, mode } = useParams()
  const [round, setRound] = useState(0)
  const quiz = QUIZZES.find((q) => q.id === quizId)
  if (!quiz || (mode !== 'click' && mode !== 'type')) return <Navigate to="/" replace />
  return <Library key={`${quiz.id}:${mode}:${round}`} quizId={quiz.id} mode={mode} onAgain={() => setRound(round + 1)} />
}

function Library({ quizId, mode, onAgain }: { quizId: string; mode: Mode; onAgain: () => void }) {
  const quiz = QUIZZES.find((q) => q.id === quizId)!
  const [questions] = useState(() =>
    shuffle(quizPlaces(quiz)).map((p): Question => ({ placeId: p.id, skill: mode === 'click' ? 'locate' : 'name' })),
  )
  return (
    <QuizRunner quizId={quiz.id} title={quiz.name} mode={mode} questions={questions} retryMisses={false}
      frameFor={() => quiz.frame} timeLimit={timeLimitMs(quiz, mode)} onAgain={onAgain} />
  )
}
