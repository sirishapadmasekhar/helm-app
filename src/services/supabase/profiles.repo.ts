import { supabase } from './client'
import type { FounderProfile, FounderDepartment } from '@/types/db'

/** Resolve the app profile via the existing DB helper (email-based). Never uses auth.uid() as a profile id. */
export async function fetchCurrentProfile(): Promise<FounderProfile | null> {
  const { data: profileId, error } = await supabase.rpc('founder_current_profile_id')
  if (error) throw error
  if (!profileId) return null
  const { data, error: e2 } = await supabase.from('founder_profiles').select('*').eq('id', profileId).maybeSingle()
  if (e2) throw e2
  return data && data.is_active ? (data as FounderProfile) : null
}

export async function fetchDepartments(): Promise<FounderDepartment[]> {
  const { data, error } = await supabase.from('founder_departments').select('*').order('name')
  if (error) throw error
  return (data ?? []) as FounderDepartment[]
}
