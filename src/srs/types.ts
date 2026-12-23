/** What is being remembered. Finding a place and naming it are separate memories. */
export type Skill = 'locate' | 'name'

/** FSRS ratings. The app only gives Again and Good so far; see README. */
export type Grade = 1 | 2 | 3 | 4
export const AGAIN: Grade = 1
export const GOOD: Grade = 3

/** One answer to one question. Reviews are only ever added, never changed. */
export interface Review {
  id: string
  placeId: string
  skill: Skill
  grade: Grade
  /** Null when the question was skipped and never answered. */
  responseMs: number | null
  /** The place that was clicked or typed instead, if any. */
  wrongPlaceId: string | null
  /** The quiz this answer was part of. */
  attemptId: string
  reviewedAt: string
  /** The player's calendar day, YYYY-MM-DD, at the time of the answer. */
  localDay: string
}

/** One finished run through a quiz. */
export interface Attempt {
  id: string
  quizId: string
  mode: 'click' | 'type' | 'mixed'
  score: number
  total: number
  durationMs: number
  outcome: 'completed' | 'timeout' | 'gave_up'
  finishedAt: string
}
