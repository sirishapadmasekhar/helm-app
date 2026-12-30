import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Download, X } from 'lucide-react'

interface BIPEvent extends Event { prompt: () => Promise<void> }

export function PwaPrompts() {
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW()
  const [installEvt, setInstallEvt] = useState<BIPEvent | null>(null)
  const [hidden, setHidden] = useState(false)
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)

  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setInstallEvt(e as BIPEvent) }
    addEventListener('beforeinstallprompt', h); return () => removeEventListener('beforeinstallprompt', h)
  }, [])

  return (
    <div className="fixed inset-x-0 bottom-20 lg:bottom-4 z-50 flex flex-col items-center gap-2 px-4 pointer-events-none">
      {needRefresh && (
        <div className="card pointer-events-auto flex items-center gap-3 p-3 shadow-lg text-sm">
          A new version is available.
          <button className="btn-primary h-8 px-3" onClick={() => updateServiceWorker(true)}>Update</button>
        </div>
      )}
      {!standalone && !hidden && (installEvt || ios) && (
        <div className="card pointer-events-auto flex items-center gap-3 p-3 shadow-lg text-sm max-w-md">
          <Download className="h-4 w-4 shrink-0" />
          {installEvt ? <span className="flex-1">Install the app for a full-screen experience.</span>
            : <span className="flex-1">On iPhone/iPad: tap Share, then “Add to Home Screen”.</span>}
          {installEvt && <button className="btn-primary h-8 px-3" onClick={() => installEvt.prompt()}>Install</button>}
          <button aria-label="Dismiss" onClick={() => setHidden(true)}><X className="h-4 w-4" /></button>
        </div>
      )}
    </div>
  )
}
