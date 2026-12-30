import { useLocation } from 'react-router-dom'
import { NAV } from '@/components/navigation/nav'
export function ComingSoon() {
  const { pathname } = useLocation(); const item = NAV.find(n => n.to === pathname)
  return (
    <div className="mx-auto max-w-2xl p-8">
      <h1 className="font-display text-3xl">{item?.label ?? 'Not found'}</h1>
      <p className="mt-3 text-sm text-muted">{item ? 'This module is not built yet. It is scheduled for Stage 3, and it is not connected to data.' : 'That page does not exist.'}</p>
    </div>
  )
}
