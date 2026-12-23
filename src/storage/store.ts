import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Attempt, Review } from '../srs/types'

/**
 * Everything saved in this browser. Guests and each signed-in player get their
 * own database, so people sharing a computer never mix histories.
 */
export type Table = 'reviews' | 'attempts'
export interface Rows {
  reviews: Review
  attempts: Attempt
}
/** `pending` is 1 until the row has reached the server. */
type Saved<T> = T & { pending: 0 | 1 }

interface Schema extends DBSchema {
  reviews: { key: string; value: Saved<Review>; indexes: { pending: number } }
  attempts: { key: string; value: Saved<Attempt>; indexes: { pending: number } }
  meta: { key: string; value: number }
}

const strip = <T>({ pending: _, ...row }: Saved<T>) => row as T

export class Store {
  private constructor(private db: IDBPDatabase<Schema>) {}

  static async open(owner: string): Promise<Store> {
    return new Store(
      await openDB<Schema>(`mapgym-${owner}`, 1, {
        upgrade(db) {
          db.createObjectStore('reviews', { keyPath: 'id' }).createIndex('pending', 'pending')
          db.createObjectStore('attempts', { keyPath: 'id' }).createIndex('pending', 'pending')
          db.createObjectStore('meta')
        },
      }),
    )
  }

  async add<T extends Table>(table: T, row: Rows[T]): Promise<void> {
    await this.db.put(table, { ...row, pending: 1 } as Saved<Review> & Saved<Attempt>)
  }

  async all<T extends Table>(table: T): Promise<Rows[T][]> {
    return ((await this.db.getAll(table)) as unknown as Saved<Rows[T]>[]).map(strip)
  }

  async pending<T extends Table>(table: T): Promise<Rows[T][]> {
    return ((await this.db.getAllFromIndex(table as 'reviews', 'pending', 1)) as unknown as Saved<Rows[T]>[]).map(strip)
  }

  /** Save rows the server is known to have. */
  async putSynced<T extends Table>(table: T, rows: Rows[T][]): Promise<void> {
    const tx = this.db.transaction(table, 'readwrite')
    for (const row of rows) void tx.store.put({ ...row, pending: 0 } as never)
    await tx.done
  }

  async getCursor(table: Table): Promise<number> {
    return (await this.db.get('meta', `cursor:${table}`)) ?? 0
  }

  async setCursor(table: Table, value: number): Promise<void> {
    await this.db.put('meta', value, `cursor:${table}`)
  }

  /** Move another store's history into this one, ready to upload. */
  async absorb(other: Store): Promise<void> {
    for (const table of ['reviews', 'attempts'] as const) {
      const rows = await other.all(table)
      const tx = this.db.transaction(table, 'readwrite')
      for (const row of rows) void tx.store.put({ ...row, pending: 1 } as never)
      await tx.done
      // Only cleared once the copy has been committed.
      await other.db.clear(table)
    }
  }

  close() {
    this.db.close()
  }
}
