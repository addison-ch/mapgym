import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Review } from '../src/srs/types'
import { Store } from '../src/storage/store'
import { syncAll } from '../src/sync/sync'

const ANA = '00000000-0000-4000-8000-00000000000a'
const BEN = '00000000-0000-4000-8000-00000000000b'
let db: PGlite

/** Run SQL the way Supabase would for a signed-in player (or a visitor). */
async function as(user: string | null, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('test.uid', $1, true)`, [user ?? ''])
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
    return (await tx.query<Record<string, unknown>>(sql, params)).rows
  })
}

/** Just enough of the Supabase client to run the real sync code on real Postgres. */
function client(user: string): SupabaseClient {
  const wrap = async (run: () => Promise<unknown>) => {
    try { return { data: await run(), error: null } } catch (error) { return { data: null, error } }
  }
  return {
    from: (table: string) => ({
      upsert: (rows: Record<string, unknown>[]) => wrap(async () => {
        for (const row of rows) {
          const keys = Object.keys(row)
          await as(user, `insert into ${table} (${keys}) values (${keys.map((_, i) => `$${i + 1}`)}) on conflict (id) do nothing`, Object.values(row))
        }
      }),
      select: () => ({ gt: (_: string, after: number) => ({ order: () => ({ limit: (n: number) =>
        wrap(() => as(user, `select *${table === 'reviews' ? ', local_day::text as local_day' : ''}
          from ${table} where seq > $1 order by seq limit $2`, [after, n])),
      }) }) }),
    }),
  } as unknown as SupabaseClient
}

const review = (placeId: string): Review => ({
  id: crypto.randomUUID(), placeId, skill: 'locate', grade: 3, responseMs: null, wrongPlaceId: null,
  attemptId: crypto.randomUUID(), reviewedAt: '2026-01-01T15:00:00.000Z', localDay: '2026-01-01',
})
const placeIds = async (s: Store) => (await s.all('reviews')).map((r) => r.placeId).sort()

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    insert into auth.users values ('${ANA}'), ('${BEN}');`)
  await db.exec(readFileSync('supabase/migrations/20261223000000_init.sql', 'utf8'))
})

describe('sync against the real schema', () => {
  it('merges two devices, and repeating a sync adds nothing', async () => {
    const [phone, laptop] = [await Store.open('phone'), await Store.open('laptop')]
    await phone.add('reviews', review('TCD'))
    await laptop.add('reviews', review('NER'))
    await laptop.add('attempts', {
      id: crypto.randomUUID(), quizId: 'africa', mode: 'click', score: 3, total: 54,
      durationMs: 9000, outcome: 'gave_up', finishedAt: '2026-01-01T15:00:00.000Z',
    })
    for (const s of [phone, laptop, phone, laptop]) await syncAll(s, client(ANA))
    expect(await placeIds(phone)).toEqual(['NER', 'TCD'])
    expect(await placeIds(laptop)).toEqual(['NER', 'TCD'])
    expect(await phone.all('attempts')).toHaveLength(1)
    expect(await phone.pending('reviews')).toEqual([])
    expect((await phone.all('reviews'))[0]!.localDay).toBe('2026-01-01')
  })
  it('keeps guest history when signing in, and clears it from the guest', async () => {
    const [guest, account] = [await Store.open('guest'), await Store.open('account')]
    await guest.add('reviews', review('FRA'))
    await account.absorb(guest)
    expect(await placeIds(account)).toEqual(['FRA'])
    expect(await account.pending('reviews')).toHaveLength(1)
    expect(await placeIds(guest)).toEqual([])
  })
})

describe('security rules', () => {
  const insert = `insert into reviews (id, user_id, place_id, skill, grade, attempt_id, reviewed_at, local_day)
    values (gen_random_uuid(), $1, 'FRA', 'name', 3, gen_random_uuid(), now(), '2026-01-01')`
  it('hides other players’ rows', async () => {
    expect((await as(ANA, 'select * from reviews')).length).toBeGreaterThan(0)
    expect(await as(BEN, 'select * from reviews')).toEqual([])
    expect(await as(BEN, 'select * from quiz_attempts')).toEqual([])
  })
  it('refuses writing as someone else, editing, deleting, and visitors', async () => {
    await expect(as(BEN, insert, [ANA])).rejects.toThrow(/row-level security/)
    await expect(as(ANA, 'update reviews set grade = 4')).rejects.toThrow(/permission denied/)
    await expect(as(ANA, 'delete from quiz_attempts')).rejects.toThrow(/permission denied/)
    await expect(as(null, 'select * from reviews')).rejects.toThrow(/permission denied/)
  })
})
