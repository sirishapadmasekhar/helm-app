
export type CompanyGoalStatus = 'draft' | 'active' | 'completed' | 'archived'

export interface CompanyGoal {
  id: string
  title: string
  description: string | null
  measurement_criteria: string | null
  target_value: number
  target_unit: string
  year: number
  sort_order: number
  status: CompanyGoalStatus
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface CompanyGoalQuarter {
  id: string
  company_goal_id: string
  quarter: 1 | 2 | 3 | 4
  target_value: number
  target_unit: string
  created_at: string
  updated_at: string
}

export interface Department {
  id: string
  name: string
  color_hex: string
  created_at: string
}

export interface DepartmentAchievement {
  id: string
  department_id: string
  company_goal_id: string
  achievement_year: number
  achievement_month: number
  target_value: number | null
  actual_value: number | null
  measurement_unit: string
  notes: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
}

export interface CompanyGoalInput {
  title: string
  description?: string | null
  measurement_criteria?: string | null
  target_value: number
  target_unit: string
  year: number
  sort_order: number
  status: CompanyGoalStatus
}

export interface QuarterlyTargetInput {
  company_goal_id: string
  quarter: 1 | 2 | 3 | 4
  target_value: number
  target_unit: string
}

export interface DepartmentAchievementInput {
  department_id: string
  company_goal_id: string
  achievement_year: number
  achievement_month: number
  target_value: number | null
  actual_value: number | null
  measurement_unit: string
  notes?: string | null
}
