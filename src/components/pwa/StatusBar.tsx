import { WifiOff, RefreshCw, AlertTriangle } from 'lucide-react'
import { useOnline } from '@/hooks/useOnline'
import { useSyncCounts } from '@/hooks/useSyncCounts'

export function StatusBar() {
  const online = useOnline(); const { pending, failed } = useSyncCounts()
  if (online && !pending && !failed) return null
  return (
    <div role="status" className="flex items-center gap-3 border-b border-line bg-amber-50 px-4 py-1.5 text-xs text-amber-900">
      {!online && <span className="inline-flex items-center gap-1"><WifiOff className="h-3.5 w-3.5" />Offline — showing last loaded data</span>}
      {pending > 0 && <span className="inline-flex items-center gap-1"><RefreshCw className="h-3.5 w-3.5" />{pending} pending</span>}
      {failed > 0 && <span className="inline-flex items-center gap-1 text-red-800"><AlertTriangle className="h-3.5 w-3.5" />{failed} failed</span>}
    </div>
  )
}
