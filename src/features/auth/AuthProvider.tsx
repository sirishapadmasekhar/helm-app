import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '@/services/supabase/client'
import { fetchCurrentProfile } from '@/services/supabase/profiles.repo'
import { isConfigured } from '@/lib/env'
import type { FounderProfile } from '@/types/db'

type Status = 'loading' | 'signed_out' | 'unauthorised' | 'ready' | 'error'
interface Ctx { status: Status; profile: FounderProfile | null; error?: string; signOut: () => Promise<void> }
const AuthCtx = createContext<Ctx>(null!)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<Ctx, 'signOut'>>({ status: isConfigured ? 'loading' : 'signed_out', profile: null })

  useEffect(() => {
    if (!isConfigured) return
    let alive = true
    const resolve = async (hasSession: boolean) => {
      if (!hasSession) return alive && setState({ status: 'signed_out', profile: null })
      try {
        const p = await fetchCurrentProfile() // no match / inactive => unauthorised; never auto-provisioned
        if (alive) setState(p ? { status: 'ready', profile: p } : { status: 'unauthorised', profile: null })
      } catch (e) {
        if (alive) setState({ status: 'error', profile: null, error: (e as Error).message })
      }
    }
    supabase.auth.getSession().then(({ data }) => resolve(!!data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((evt, s) => {
      if (evt === 'TOKEN_REFRESHED') return
      setTimeout(() => resolve(!!s), 0) // avoid awaiting supabase calls inside the callback
    })
    return () => { alive = false; sub.subscription.unsubscribe() }
  }, [])

  return <AuthCtx.Provider value={{ ...state, signOut: async () => { await supabase.auth.signOut() } }}>{children}</AuthCtx.Provider>
}
