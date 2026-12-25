import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Base, Entity } from './types'

/** local = what the user sees. server = last row confirmed by the server (null = never saved there). */
export interface Rec { entity: Entity; id: string; local: Base | null; server: Base | null }
export type OpState = 'pending' | 'rejected' | 'conflict'
export interface Op {
  seq?: number; opId: string; entity: Entity; action: 'upsert' | 'delete'; id: string; base: number; data: Base
  state: OpState; tries: number; code?: string; serverRow?: Base | null; at: string
}
export interface Photo { name: string; blob: Blob; uploaded: boolean }
export interface Meta { cursor: number; lastSync: string | null; pulledOnce: boolean }

interface Schema extends DBSchema {
  recs: { key: [string, string]; value: Rec }
  ops: { key: number; value: Op }
  photos: { key: string; value: Photo }
  meta: { key: string; value: Meta }
}
export type DB = IDBPDatabase<Schema>
export const dbName = (uid: string) => `showroom-${uid}`
export function openLocal(uid: string): Promise<DB> {
  return openDB<Schema>(dbName(uid), 1, {
    upgrade(db) {
      db.createObjectStore('recs', { keyPath: ['entity', 'id'] })
      db.createObjectStore('ops', { keyPath: 'seq', autoIncrement: true })
      db.createObjectStore('photos', { keyPath: 'name' })
      db.createObjectStore('meta')
    },
    blocking(_c, _n, e) { (e.target as IDBDatabase).close() },
  })
}
