import type { SupabaseClient } from '@supabase/supabase-js'
import type { Attempt, Review } from '../srs/types'
import type { Rows, Store, Table } from '../storage/store'

const PAGE = 500
/**
 * Server sequence numbers are handed out before commit, so a slightly lower one
 * can appear late. Re-reading a short stretch catches it, and is harmless
 * because rows are matched by id.
 */
const OVERLAP = 200

type Row = Record<string, unknown>

const codecs: { [T in Table]: { toRow(v: Rows[T]): Row; fromRow(r: Row): Rows[T] } } = {
  reviews: {
    toRow: (r) => ({
      id: r.id, place_id: r.placeId, skill: r.skill, grade: r.grade, response_ms: r.responseMs,
      wrong_place_id: r.wrongPlaceId, attempt_id: r.attemptId, reviewed_at: r.reviewedAt, local_day: r.localDay,
    }),
    fromRow: (r) => ({
      id: r.id, placeId: r.place_id, skill: r.skill, grade: r.grade, responseMs: r.response_ms,
      wrongPlaceId: r.wrong_place_id, attemptId: r.attempt_id, reviewedAt: r.reviewed_at, localDay: r.local_day,
    }) as Review,
  },
  attempts: {
    toRow: (a) => ({
      id: a.id, quiz_id: a.quizId, mode: a.mode, score: a.score, total: a.total,
      duration_ms: a.durationMs, outcome: a.outcome, finished_at: a.finishedAt,
    }),
    fromRow: (r) => ({
      id: r.id, quizId: r.quiz_id, mode: r.mode, score: r.score, total: r.total,
      durationMs: r.duration_ms, outcome: r.outcome, finishedAt: r.finished_at,
    }) as Attempt,
  },
}

const TABLE_NAMES: Record<Table, string> = { reviews: 'reviews', attempts: 'quiz_attempts' }

/** Upload what this browser added, then download what other devices added. */
export async function syncAll(store: Store, supabase: SupabaseClient): Promise<void> {
  for (const table of ['reviews', 'attempts'] as const) {
    await push(store, supabase, table)
    await pull(store, supabase, table)
  }
}

async function push<T extends Table>(store: Store, supabase: SupabaseClient, table: T) {
  const pending = await store.pending(table)
  for (let i = 0; i < pending.length; i += PAGE) {
    const batch = pending.slice(i, i + PAGE)
    // Ids are made in the browser, so sending a batch twice adds nothing.
    const { error } = await supabase
      .from(TABLE_NAMES[table])
      .upsert(batch.map(codecs[table].toRow), { onConflict: 'id', ignoreDuplicates: true })
    if (error) throw error
    await store.putSynced(table, batch)
  }
}

async function pull<T extends Table>(store: Store, supabase: SupabaseClient, table: T) {
  const saved = await store.getCursor(table)
  let after = Math.max(0, saved - OVERLAP)
  for (;;) {
    const { data, error } = await supabase
      .from(TABLE_NAMES[table]).select('*').gt('seq', after).order('seq').limit(PAGE)
    if (error) throw error
    const rows = data as Row[]
    if (!rows.length) break
    await store.putSynced(table, rows.map(codecs[table].fromRow))
    after = Number(rows.at(-1)!.seq)
    await store.setCursor(table, Math.max(saved, after))
  }
}

