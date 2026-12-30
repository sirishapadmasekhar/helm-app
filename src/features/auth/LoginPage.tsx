import { useState, type FormEvent } from 'react'
import { supabase } from '@/services/supabase/client'
import { isConfigured } from '@/lib/env'
import { useAuth } from './AuthProvider'
import { Loader2 } from 'lucide-react'

export function LoginPage() {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function signIn(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setMsg({ ok: false, text: error.message })
    setBusy(false)
  }
  async function magicLink() {
    if (!email) return setMsg({ ok: false, text: 'Enter your email first.' })
    setBusy(true); setMsg(null)
    // shouldCreateUser:false => no self-registration; only invited users can sign in.
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false, emailRedirectTo: location.origin } })
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: 'Check your inbox for a sign-in link.' })
    setBusy(false)
  }

  return (
    <main className="min-h-full grid place-items-center p-6">
      <div className="w-full max-w-sm">
        <h1 className="font-display text-3xl leading-tight">Founder’s Executive Management</h1>
        <p className="mt-2 text-sm text-muted">Sign in with the account you were invited with.</p>
        {!isConfigured && (
          <p role="alert" className="mt-6 card p-3 text-sm">Supabase isn’t configured. Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in <code>.env</code>.</p>
        )}
        <form onSubmit={signIn} className="mt-6 space-y-3">
          <input className="input" type="email" autoComplete="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
          <input className="input" type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
          <button className="btn-primary w-full" disabled={busy || !isConfigured || !password}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Sign in</button>
          <button type="button" className="btn-ghost w-full" onClick={magicLink} disabled={busy || !isConfigured}>Email me a sign-in link</button>
        </form>
        {msg && <p role="status" className={`mt-4 text-sm ${msg.ok ? 'text-accent' : 'text-red-700'}`}>{msg.text}</p>}
        <p className="mt-8 text-xs text-muted">Access is by invitation from the Founder or PA.</p>
      </div>
    </main>
  )
}

export function BlockedScreen({ kind }: { kind: 'unauthorised' | 'error' }) {
  const { signOut, error } = useAuth()
  return (
    <main className="min-h-full grid place-items-center p-6">
      <div className="max-w-sm text-center">
        <h1 className="font-display text-2xl">{kind === 'unauthorised' ? 'Account not authorised' : 'Something went wrong'}</h1>
        <p className="mt-2 text-sm text-muted">
          {kind === 'unauthorised'
            ? 'Your sign-in worked, but there is no active profile for this email. Ask the Founder or PA to invite you.'
            : error ?? 'We couldn’t load your profile.'}
        </p>
        <button className="btn-ghost mt-6" onClick={signOut}>Sign out</button>
      </div>
    </main>
  )
}
