import Dexie, { type Table } from 'dexie'

/** Local persistence abstraction (Stage 5 fills this out). Rows are cached server records. */
export interface CachedRow { id: string; server_updated_at?: string; data: unknown }
export interface QueuedChange {
  localId?: number; entity: string; entityId?: string; op: 'insert' | 'update' | 'delete'
  payload: unknown; baseServerUpdatedAt?: string; createdAt: number
  state: 'pending' | 'failed' | 'conflict'; error?: string
}

class AppDB extends Dexie {
  profile!: Table<CachedRow>; departments!: Table<CachedRow>; companyGoals!: Table<CachedRow>
  quarterlyGoals!: Table<CachedRow>; tasks!: Table<CachedRow>; events!: Table<CachedRow>
  milestones!: Table<CachedRow>; meetings!: Table<CachedRow>; syncQueue!: Table<QueuedChange, number>
  constructor() {
    super('founders-exec')
    const c = 'id, server_updated_at'
    this.version(1).stores({
      profile: c, departments: c, companyGoals: c, quarterlyGoals: c, tasks: c, events: c, milestones: c, meetings: c,
      syncQueue: '++localId, entity, state, createdAt',
    })
  }
}
export const db = new AppDB()
