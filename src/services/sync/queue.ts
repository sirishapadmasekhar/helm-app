import { db } from '@/services/offline/db'
import { liveQuery } from 'dexie'

/**
 * Sync queue interface. NOT production-ready: no backend versioning/conflict rules exist yet,
 * so there is intentionally no adapter that writes to Supabase. Nothing is ever shown as
 * confirmed (e.g. meeting approval) until the server confirms it.
 */
export const syncQueue = {
  enqueue: (c: Omit<Parameters<typeof db.syncQueue.add>[0], 'localId' | 'createdAt' | 'state'>) =>
    db.syncQueue.add({ ...c, createdAt: Date.now(), state: 'pending' }),
  counts$: () => liveQuery(async () => ({
    pending: await db.syncQueue.where('state').equals('pending').count(),
    failed: await db.syncQueue.where('state').anyOf('failed', 'conflict').count(),
  })),
}
