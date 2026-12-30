// Mirrors the existing Supabase schema (spec §5). Extend only after verifying against the live DB.
export type Role = 'founder' | 'pa' | 'core_team'
export interface FounderProfile {
  id: string; full_name: string; email: string; department_id: string | null
  designation: string | null; role: Role; color_shade: string | null
  is_active: boolean; created_at: string; updated_at: string
}
export interface FounderDepartment { id: string; name: string; color_hex: string; created_at: string }
