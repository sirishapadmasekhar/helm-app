import { useEffect, useState } from 'react'
import { syncQueue } from '@/services/sync/queue'
export function useSyncCounts() {
  const [c, set] = useState({ pending: 0, failed: 0 })
  useEffect(() => { const s = syncQueue.counts$().subscribe(set); return () => s.unsubscribe() }, [])
  return c
}
