
import { supabase } from '@/services/supabase/client'
import type {
  CompanyGoal,
  CompanyGoalInput,
  CompanyGoalQuarter,
  Department,
  DepartmentAchievement,
  DepartmentAchievementInput,
  QuarterlyTargetInput,
} from './company-goals.types'

// Annual company goals

export async function fetchCompanyGoals(year: number) {
  const { data, error } = await supabase
    .from('founder_company_goals')
    .select('*')
    .eq('year', year)
    .order('sort_order', { ascending: true })

  if (error) throw error
  return (data ?? []) as CompanyGoal[]
}

export async function saveCompanyGoal(
  input: CompanyGoalInput,
  id?: string,
  createdBy?: string,
) {
  const payload = {
    ...input,
    ...(id ? { id } : {}),
    ...(!id && createdBy ? { created_by: createdBy } : {}),
  }

  const { data, error } = await supabase
    .from('founder_company_goals')
    .upsert(payload)
    .select()
    .single()

  if (error) throw error
  return data as CompanyGoal
}

// Quarterly targets linked to annual goals

export async function fetchQuarterlyTargets(goalIds: string[]) {
  if (goalIds.length === 0) return []

  const { data, error } = await supabase
    .from('founder_company_goal_quarters')
    .select('*')
    .in('company_goal_id', goalIds)
    .order('quarter', { ascending: true })

  if (error) throw error
  return (data ?? []) as CompanyGoalQuarter[]
}

export async function saveQuarterlyTargets(
  targets: QuarterlyTargetInput[],
) {
  const { data, error } = await supabase
    .from('founder_company_goal_quarters')
    .upsert(targets, {
      onConflict: 'company_goal_id,quarter',
    })
    .select()

  if (error) throw error
  return (data ?? []) as CompanyGoalQuarter[]
}

// Departments

export async function fetchDepartments() {
  const { data, error } = await supabase
    .from('founder_departments')
    .select('*')
    .order('name', { ascending: true })

  if (error) throw error
  return (data ?? []) as Department[]
}

// Monthly department achievements

export async function fetchDepartmentAchievements(year: number) {
  const { data, error } = await supabase
    .from('founder_department_monthly_achievements')
    .select('*')
    .eq('achievement_year', year)
    .order('achievement_month', { ascending: true })

  if (error) throw error
  return (data ?? []) as DepartmentAchievement[]
}

export async function saveDepartmentAchievement(
  input: DepartmentAchievementInput,
  updatedBy: string,
) {
  const { data, error } = await supabase
    .from('founder_department_monthly_achievements')
    .upsert(
      {
        ...input,
        updated_by: updatedBy,
      },
      {
        onConflict:
          'department_id,company_goal_id,achievement_year,achievement_month',
      },
    )
    .select()
    .single()

  if (error) throw error
  return data as DepartmentAchievement
}
