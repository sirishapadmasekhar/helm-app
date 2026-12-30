import { useEffect, useState } from 'react'
export function useOnline() {
  const [on, set] = useState(navigator.onLine)
  useEffect(() => {
    const u = () => set(true), d = () => set(false)
    addEventListener('online', u); addEventListener('offline', d)
    return () => { removeEventListener('online', u); removeEventListener('offline', d) }
  }, [])
  return on
}
