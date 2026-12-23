import type { Attempt, Skill } from '../srs/types'

/** The rules of a quiz, with no timers, storage or UI. */
export interface Question {
  placeId: string
  skill: Skill
  isNew?: boolean
}

export interface Answer extends Question {
  correct: boolean
  wrongPlaceId: string | null
  responseMs: number | null
  /** A second go at a missed question. Saved, but not scored. */
  retry: boolean
}

export interface QuizState {
  queue: (Question & { retry: boolean; skipped: boolean })[]
  answers: Answer[]
  phase: 'asking' | 'feedback' | 'done'
  outcome: Attempt['outcome'] | null
  total: number
  /** Ask missed questions again at the end until they are right. */
  retryMisses: boolean
}

export type QuizAction =
  | { type: 'answer'; correct: boolean; wrongPlaceId?: string | null; responseMs: number }
  | { type: 'skip' }
  | { type: 'next' }
  | { type: 'end'; outcome: 'timeout' | 'gave_up' }

export function startQuiz(questions: Question[], retryMisses: boolean): QuizState {
  return {
    queue: questions.map((q) => ({ ...q, retry: false, skipped: false })),
    answers: [],
    phase: questions.length ? 'asking' : 'done',
    outcome: questions.length ? null : 'completed',
    total: questions.length,
    retryMisses,
  }
}

export function quizReducer(s: QuizState, a: QuizAction): QuizState {
  const current = s.queue[0]
  switch (a.type) {
    case 'answer': {
      if (s.phase !== 'asking' || !current) return s
      const { skipped: _, ...question } = current
      const answer: Answer = { ...question, correct: a.correct, wrongPlaceId: a.wrongPlaceId ?? null, responseMs: a.responseMs }
      return { ...s, phase: 'feedback', answers: [...s.answers, answer] }
    }
    case 'skip':
      if (s.phase !== 'asking' || !current || s.queue.length < 2) return s
      return { ...s, queue: [...s.queue.slice(1), { ...current, skipped: true }] }
    case 'next': {
      if (s.phase !== 'feedback' || !current) return s
      const queue = s.queue.slice(1)
      if (s.retryMisses && !s.answers.at(-1)!.correct) queue.push({ ...current, retry: true, skipped: false })
      return queue.length ? { ...s, queue, phase: 'asking' } : { ...s, queue, phase: 'done', outcome: 'completed' }
    }
    case 'end': {
      if (s.phase === 'done') return s
      // Skipped questions were seen and never answered, so they are misses.
      // Questions the player never reached say nothing about their memory.
      const open = s.phase === 'feedback' ? s.queue.slice(1) : s.queue
      const skipped = open
        .filter((q) => q.skipped && !q.retry)
        .map(({ skipped: _, ...q }): Answer => ({ ...q, correct: false, wrongPlaceId: null, responseMs: null }))
      return { ...s, answers: [...s.answers, ...skipped], queue: [], phase: 'done', outcome: a.outcome }
    }
  }
}

export const score = (s: QuizState) => s.answers.filter((a) => a.correct && !a.retry).length

export function shuffle<T>(items: readonly T[], random = Math.random): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/** Best run: highest score, then fastest. */
export function bestAttempt(attempts: Attempt[], quizId: string, mode: Attempt['mode']): Attempt | undefined {
  return attempts
    .filter((a) => a.quizId === quizId && a.mode === mode)
    .sort((a, b) => b.score - a.score || a.durationMs - b.durationMs)[0]
}
