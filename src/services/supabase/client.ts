import { createClient } from '@supabase/supabase-js'
import { env } from '@/lib/env'

// Publishable key only. The service-role key must never appear in frontend code.
export const supabase = createClient(env.supabaseUrl ?? 'http://localhost', env.supabaseKey ?? 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})
