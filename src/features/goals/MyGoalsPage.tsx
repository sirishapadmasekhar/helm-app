
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Target,
  ChevronDown,
  Plus,
  Pencil,
  Trash2,
  X,
  Save,
  RefreshCw,
  UserRound,
  CalendarDays,
  CheckCircle2,
  AlertCircle,
  Building2,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthProvider'
import { supabase } from '@/services/supabase/client'

type Quarter = 'Q1' | 'Q2' | 'Q3' | 'Q4'
type ObjectiveStatus = 'active' | 'completed'

type Employee = {
  id: string
  full_name: string
  designation: string | null
  role: string
}

type DepartmentGoal = {
  id: string
  title: string
  department_id: string
  year: number
  departmentName: string
}

type KeyResult = {
  id?: string
  individual_objective_id?: string
  key_result_number: number
  title: string
}

type Objective = {
  id: string
  owner_profile_id: string
  department_objective_id: string | null
  title: string
  description: string | null
  year: number
  quarter: Quarter
  objective_number: number
  status: string
  approval_status: string
  approval_notes: string | null
  created_at: string
  keyResults: KeyResult[]
}

const db = supabase as any

const YEARS = [2027, 2028, 2029, 2030, 2031]

const QUARTERS: {
  value: Quarter
  label: string
  months: string
}[] = [
  { value: 'Q1', label: 'Quarter 1', months: 'January – March' },
  { value: 'Q2', label: 'Quarter 2', months: 'April – June' },
  { value: 'Q3', label: 'Quarter 3', months: 'July – September' },
  { value: 'Q4', label: 'Quarter 4', months: 'October – December' },
]

const emptyKRs = (): KeyResult[] => [
  { key_result_number: 1, title: '' },
  { key_result_number: 2, title: '' },
  { key_result_number: 3, title: '' },
]

function statusLabel(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c: string) => c.toUpperCase())
}

function objectiveStatusStyle(status: string) {
  return status === 'completed'
    ? 'bg-emerald-50 text-emerald-700'
    : 'bg-blue-50 text-blue-700'
}

function objectiveAccentStyle(status: string) {
  return status === 'completed'
    ? 'bg-emerald-500'
    : 'bg-blue-500'
}

export default function MyGoalsPage() {
  const navigate = useNavigate()
  const { profile } = useAuth()

  const currentProfileId = profile?.id

  const [year, setYear] = useState(2027)
  const [quarter, setQuarter] = useState<Quarter>('Q1')
  const [selectedEmployee, setSelectedEmployee] = useState('')

  const [employees, setEmployees] = useState<Employee[]>([])
  const [departmentGoals, setDepartmentGoals] = useState<DepartmentGoal[]>([])
  const [objectives, setObjectives] = useState<Objective[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingObjective, setEditingObjective] = useState<Objective | null>(null)

  const [formTitle, setFormTitle] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formDepartmentGoal, setFormDepartmentGoal] = useState('')
  const [formStatus, setFormStatus] = useState<ObjectiveStatus>('active')
  const [formKRs, setFormKRs] = useState<KeyResult[]>(emptyKRs())

  const isOwner = selectedEmployee === currentProfileId

  const selectedEmployeeName =
    employees.find(employee => employee.id === selectedEmployee)?.full_name ??
    'Employee'

  const quarterDetails = QUARTERS.find(q => q.value === quarter)!

  const loadEmployees = useCallback(async () => {
    const { data, error } = await db
      .from('founder_profiles')
      .select('id, full_name, designation, role')
      .eq('is_active', true)
      .order('full_name')

    if (error) throw error

    setEmployees(data ?? [])

    if (currentProfileId) {
      setSelectedEmployee(previous => previous || currentProfileId)
    }
  }, [currentProfileId])

  const loadDepartmentGoals = useCallback(async () => {
    const { data: goals, error: goalsError } = await db
      .from('founder_department_objectives')
      .select('id, title, department_id, year')
      .eq('year', year)
      .order('title')

    if (goalsError) throw goalsError

    const { data: departments, error: departmentError } = await db
      .from('founder_departments')
      .select('id, name')

    if (departmentError) throw departmentError

    const departmentMap = new Map(
      (departments ?? []).map((d: any) => [d.id, d.name])
    )

    setDepartmentGoals(
      (goals ?? []).map((goal: any) => ({
        ...goal,
        departmentName: departmentMap.get(goal.department_id) ?? 'Department',
      }))
    )
  }, [year])

  const loadObjectives = useCallback(async () => {
    if (!selectedEmployee) return

    setLoading(true)
    setError('')

    try {
      const { data, error: objectiveError } = await db
        .from('founder_individual_objectives')
        .select(`
          id,
          owner_profile_id,
          department_objective_id,
          title,
          description,
          year,
          quarter,
          objective_number,
          status,
          approval_status,
          approval_notes,
          created_at
        `)
        .eq('owner_profile_id', selectedEmployee)
        .eq('year', year)
        .eq('quarter', quarter)
        .order('objective_number')

      if (objectiveError) throw objectiveError

      const rows = data ?? []
      const ids = rows.map((item: Objective) => item.id)

      let krData: KeyResult[] = []

      if (ids.length) {
        const { data: results, error: krError } = await db
          .from('founder_individual_key_results')
          .select('id, individual_objective_id, key_result_number, title')
          .in('individual_objective_id', ids)
          .order('key_result_number')

        if (krError) throw krError
        krData = results ?? []
      }

      setObjectives(
        rows.map((objective: Objective) => ({
          ...objective,
          keyResults: krData
            .filter(kr => kr.individual_objective_id === objective.id)
            .map(kr => ({
              ...kr,
              title: kr.title ?? '',
            })),
        }))
      )
    } catch (err: any) {
      setError(err.message || 'Unable to load goals.')
    } finally {
      setLoading(false)
    }
  }, [selectedEmployee, year, quarter])

  useEffect(() => {
    Promise.all([loadEmployees(), loadDepartmentGoals()]).catch(
      (err: any) => setError(err.message || 'Unable to load page data.')
    )
  }, [loadEmployees, loadDepartmentGoals])

  useEffect(() => {
    loadObjectives()
  }, [loadObjectives])

  const objectiveCount = objectives.length

  const krCount = objectives.reduce(
    (total, objective) => total + objective.keyResults.length,
    0
  )

  const completedKRs = objectives.reduce(
    (total, objective) =>
      total + objective.keyResults.filter(kr => kr.title.trim()).length,
    0
  )

  const departmentGoalMap = useMemo(
    () => new Map(departmentGoals.map(goal => [goal.id, goal])),
    [departmentGoals]
  )

  function updateKR(number: number, value: string) {
    setFormKRs(previous =>
      previous.map(kr =>
        kr.key_result_number === number
          ? { ...kr, title: value }
          : kr
      )
    )
  }

  function openCreate() {
    if (!isOwner) return

    if (objectiveCount >= 3) {
      setError('You can add only 3 objectives per quarter.')
      return
    }

    setEditingObjective(null)
    setFormTitle('')
    setFormDescription('')
    setFormDepartmentGoal('')
    setFormStatus('active')
    setFormKRs(emptyKRs())
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  function openEdit(objective: Objective) {
    if (objective.owner_profile_id !== currentProfileId) return

    setEditingObjective(objective)
    setFormTitle(objective.title)
    setFormDescription(objective.description ?? '')
    setFormDepartmentGoal(objective.department_objective_id ?? '')
    setFormStatus(
      objective.status === 'completed' ? 'completed' : 'active'
    )

    setFormKRs(
      [1, 2, 3].map(number => {
        const existing = objective.keyResults.find(
          kr => kr.key_result_number === number
        )

        return {
          key_result_number: number,
          title: existing?.title ?? '',
        }
      })
    )

    setError('')
    setSuccess('')
    setShowForm(true)
  }

  async function saveObjective() {
    if (!currentProfileId || !isOwner) {
      setError('You can only manage your own objectives.')
      return
    }

    if (!formTitle.trim()) {
      setError('Please enter an objective.')
      return
    }

    if (!formDepartmentGoal) {
      setError('Please select a Department Goal.')
      return
    }

    if (formKRs.some(kr => !kr.title.trim())) {
      setError('Please enter all three Key Results.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      let objectiveId = editingObjective?.id

      if (editingObjective) {
        const { error: updateError } = await db
          .from('founder_individual_objectives')
          .update({
            title: formTitle.trim(),
            description: formDescription.trim() || null,
            department_objective_id: formDepartmentGoal,
            status: formStatus,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingObjective.id)
          .eq('owner_profile_id', currentProfileId)

        if (updateError) throw updateError
      } else {
        if (objectiveCount >= 3) {
          throw new Error('Maximum 3 objectives per quarter.')
        }

        const usedNumbers = objectives.map(o => o.objective_number)
        const objectiveNumber = [1, 2, 3].find(
          n => !usedNumbers.includes(n)
        )

        if (!objectiveNumber) {
          throw new Error('All three objective slots are already used.')
        }

        const { data, error: insertError } = await db
          .from('founder_individual_objectives')
          .insert({
            owner_profile_id: currentProfileId,
            department_objective_id: formDepartmentGoal,
            title: formTitle.trim(),
            description: formDescription.trim() || null,
            year,
            quarter,
            objective_number: objectiveNumber,
            status: formStatus,
            approval_status: 'draft',
            created_by: currentProfileId,
          })
          .select('id')
          .single()

        if (insertError) throw insertError

        objectiveId = data.id
      }

      const payload = formKRs.map(kr => ({
        individual_objective_id: objectiveId,
        key_result_number: kr.key_result_number,
        title: kr.title.trim(),
      }))

      const { error: krError } = await db
        .from('founder_individual_key_results')
        .upsert(payload, {
          onConflict: 'individual_objective_id,key_result_number',
        })

      if (krError) throw krError

      setShowForm(false)
      setSuccess(
        editingObjective
          ? 'Objective updated successfully.'
          : 'Objective created successfully.'
      )

      await loadObjectives()
    } catch (err: any) {
      setError(err.message || 'Unable to save objective.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteObjective(objective: Objective) {
    if (objective.owner_profile_id !== currentProfileId) {
      setError('You can only delete your own objectives.')
      return
    }

    if (!window.confirm(
      `Delete "${objective.title}" and its three Key Results?`
    )) return

    const { error } = await db
      .from('founder_individual_objectives')
      .delete()
      .eq('id', objective.id)
      .eq('owner_profile_id', currentProfileId)

    if (error) {
      setError(error.message)
      return
    }

    setSuccess('Objective deleted.')
    await loadObjectives()
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 pb-12 pt-20 sm:px-6 sm:pt-24 lg:px-8 lg:pt-28">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted">
            <Target className="h-4 w-4" />
            Executive Management
          </div>
          <h1 className="font-display text-3xl font-semibold text-ink">
            My Goals
          </h1>
          <p className="mt-1 text-sm text-muted">
            Individual quarterly objectives and Key Results.
          </p>
        </div>

        <div className="relative w-full md:w-64">
          <select
            value="individual"
            onChange={e => {
              if (e.target.value === 'department') {
                navigate('/departments')
              }
            }}
            className="w-full appearance-none rounded-xl border border-line bg-paper px-4 py-3 pr-10 text-sm font-semibold text-ink outline-none"
          >
            <option value="individual">My Individual Goals</option>
            <option value="department">Department Goals</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <FilterCard label="Employee" icon={<UserRound className="h-4 w-4" />}>
          <select
            value={selectedEmployee}
            onChange={e => setSelectedEmployee(e.target.value)}
            className="w-full bg-transparent text-sm font-medium text-ink outline-none"
          >
            {employees.map(employee => (
              <option key={employee.id} value={employee.id}>
                {employee.full_name}
                {employee.id === currentProfileId ? ' (You)' : ''}
              </option>
            ))}
          </select>
        </FilterCard>

        <FilterCard label="Year" icon={<CalendarDays className="h-4 w-4" />}>
          <select
            value={year}
            onChange={e => setYear(Number(e.target.value))}
            className="w-full bg-transparent text-sm font-medium text-ink outline-none"
          >
            {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </FilterCard>

        <FilterCard label="Quarter" icon={<Target className="h-4 w-4" />}>
          <span className="text-sm font-medium text-ink">
            {quarterDetails.label}
          </span>
        </FilterCard>
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {QUARTERS.map(item => (
          <button
            key={item.value}
            type="button"
            onClick={() => setQuarter(item.value)}
            className={`rounded-xl border p-4 text-left transition ${
              quarter === item.value
                ? 'border-ink bg-ink text-paper'
                : 'border-line bg-paper text-ink hover:border-ink'
            }`}
          >
            <div className="text-sm font-bold">{item.value}</div>
            <div className={`mt-1 text-xs ${
              quarter === item.value ? 'text-paper/70' : 'text-muted'
            }`}>
              {item.months}
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <SummaryCard
          label="Objectives"
          value={`${objectiveCount}/3`}
          icon={<Target className="h-4 w-4" />}
        />
        <SummaryCard
          label="Key Results"
          value={`${krCount}/9`}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <SummaryCard
          label="Key Results recorded"
          value={`${completedKRs}/9`}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
          <button onClick={() => setError('')} className="ml-auto">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          {success}
          <button onClick={() => setSuccess('')} className="ml-auto">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-ink">
            {selectedEmployeeName}'s Objectives
          </h2>
          <p className="text-sm text-muted">
            {quarterDetails.months} {year}
          </p>
        </div>

        {isOwner && (
          <button
            type="button"
            onClick={openCreate}
            disabled={objectiveCount >= 3}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-paper disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            Add Objective
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-line bg-paper p-12 text-sm text-muted">
          <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
          Loading goals...
        </div>
      ) : objectives.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper p-12 text-center">
          <Target className="mx-auto mb-3 h-8 w-8 text-muted" />
          <h3 className="font-semibold text-ink">
            No objectives added for {quarter}
          </h3>
          <p className="mt-1 text-sm text-muted">
            Create three objectives, each with three Key Results.
          </p>
          {isOwner && (
            <button
              type="button"
              onClick={openCreate}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-paper"
            >
              <Plus className="h-4 w-4" />
              Create first objective
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {objectives.map(objective => (
            <ObjectiveCard
              key={objective.id}
              objective={objective}
              departmentGoal={departmentGoalMap.get(
                objective.department_objective_id ?? ''
              )}
              canEdit={objective.owner_profile_id === currentProfileId}
              onEdit={() => openEdit(objective)}
              onDelete={() => deleteObjective(objective)}
            />
          ))}
        </div>
      )}

      {/* Create / Edit Objective Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="max-h-[94vh] w-full max-w-2xl space-y-6 overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-7">

            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-line pb-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  HELM / {quarter} / {year}
                </p>
                <h2 className="mt-2 text-xl font-semibold text-ink">
                  {editingObjective ? 'Edit Objective' : 'Create Objective'}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Objective {editingObjective?.objective_number ?? objectiveCount + 1} of 3
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg p-2 text-muted transition hover:bg-surface hover:text-ink"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Objective */}
            <div>
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-ink">
                  Objective
                </h3>
                <p className="mt-1 text-xs leading-5 text-muted">
                  What is the main outcome you want to achieve this quarter?
                </p>
              </div>

              <textarea
                rows={2}
                value={formTitle}
                onChange={e => setFormTitle(e.target.value)}
                placeholder="Write your objective..."
                className="w-full rounded-xl border border-line bg-white px-4 py-3 text-sm leading-6 text-ink outline-none transition focus:border-ink focus:ring-1 focus:ring-ink"
              />
            </div>

            {/* Description */}
            <div>
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-ink">
                  Description
                </h3>
                <p className="mt-1 text-xs leading-5 text-muted">
                  Add context or explain the intended outcome of this objective.
                </p>
              </div>

              <textarea
                rows={2}
                value={formDescription}
                onChange={e => setFormDescription(e.target.value)}
                placeholder="Optional description..."
                className="w-full rounded-xl border border-line bg-white px-4 py-3 text-sm leading-6 text-ink outline-none transition focus:border-ink focus:ring-1 focus:ring-ink"
              />
            </div>

            {/* Department Goal */}
            <div>
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-ink">
                  Link to Department Goal *
                </h3>
                <p className="mt-1 text-xs leading-5 text-muted">
                  Select the department objective that this individual objective supports.
                </p>
              </div>

              <select
                value={formDepartmentGoal}
                onChange={e => setFormDepartmentGoal(e.target.value)}
                className="w-full rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink outline-none transition focus:border-ink focus:ring-1 focus:ring-ink"
              >
                <option value="">Select Department Goal</option>
                {departmentGoals.map(goal => (
                  <option key={goal.id} value={goal.id}>
                    {goal.departmentName} — {goal.title}
                  </option>
                ))}
              </select>

              {departmentGoals.length === 0 && (
                <p className="mt-2 text-xs text-muted">
                  No Department Goals are available for {year}. Add a Department Goal first.
                </p>
              )}
            </div>

            {/* Objective Status */}
            <div>
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-ink">
                  Status
                </h3>
                <p className="mt-1 text-xs leading-5 text-muted">
                  Select the current status of this objective.
                </p>
              </div>

              <select
                value={formStatus}
                onChange={e =>
                  setFormStatus(e.target.value as ObjectiveStatus)
                }
                className="w-full rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink outline-none transition focus:border-ink focus:ring-1 focus:ring-ink"
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            {/* Key Results */}
            <div className="border-t border-line pt-5">
              <div className="mb-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-ink">
                    Key Results
                  </h3>
                  <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-muted">
                    3 required
                  </span>
                </div>
                <p className="mt-1 text-xs leading-5 text-muted">
                  Define three clear results that will demonstrate achievement of this objective.
                </p>
              </div>

              <div className="space-y-3">
                {formKRs.map(kr => (
                  <div
                    key={kr.key_result_number}
                    className="rounded-xl border border-line bg-white p-4"
                  >
                    <div className="mb-3 flex items-center gap-3">
                      <div className="flex h-9 w-10 shrink-0 items-center justify-center rounded-lg bg-surface text-xs font-bold text-ink">
                        KR{kr.key_result_number}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          Key Result {kr.key_result_number}
                        </p>
                        <p className="text-xs text-muted">
                          Define a specific result to achieve.
                        </p>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={kr.title}
                      onChange={e => updateKR(
                        kr.key_result_number,
                        e.target.value
                      )}
                      placeholder={`Write Key Result ${kr.key_result_number}...`}
                      className="w-full rounded-lg border border-line bg-white px-3 py-3 text-sm leading-6 text-ink outline-none transition focus:border-ink focus:ring-1 focus:ring-ink"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-line px-5 py-3 text-sm font-semibold text-ink transition hover:bg-surface"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={saveObjective}
                disabled={saving || departmentGoals.length === 0}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-ink/90 disabled:opacity-50"
              >
                {saving
                  ? <RefreshCw className="h-4 w-4 animate-spin" />
                  : <Save className="h-4 w-4" />}
                {saving ? 'Saving...' : editingObjective ? 'Save Changes' : 'Create Objective'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function FilterCard({
  label,
  icon,
  children,
}: {
  label: string
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <div className="rounded-xl border border-line bg-paper p-3">
      <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <span className="text-muted">{icon}</span>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  )
}

function SummaryCard({
  label,
  value,
  icon,
}: {
  label: string
  value: string
  icon: ReactNode
}) {
  return (
    <div className="rounded-xl border border-line bg-paper p-4">
      <div className="mb-3 flex items-center justify-between text-muted">
        <span className="text-xs font-medium">{label}</span>
        {icon}
      </div>
      <div className="text-2xl font-semibold text-ink">{value}</div>
    </div>
  )
}

function ObjectiveCard({
  objective,
  departmentGoal,
  canEdit,
  onEdit,
  onDelete,
}: {
  objective: Objective
  departmentGoal?: DepartmentGoal
  canEdit: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const recordedKRs = objective.keyResults.filter(
    kr => kr.title.trim()
  ).length

  const currentStatus =
    objective.status === 'completed' ? 'completed' : 'active'

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white">

      {/* Status-based Top Accent */}
      <div className={`h-1.5 w-full ${objectiveAccentStyle(currentStatus)}`} />

      <div className="p-5 sm:p-6">

        {/* Objective Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-lg bg-surface px-3 py-1.5 text-xs font-bold text-ink">
                Objective {objective.objective_number}
              </span>

              <span
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${objectiveStatusStyle(currentStatus)}`}
              >
                {statusLabel(currentStatus)}
              </span>
            </div>

            <h3 className="mt-4 text-lg font-semibold leading-7 text-ink">
              {objective.title}
            </h3>

            {objective.description && (
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted">
                {objective.description}
              </p>
            )}

            {departmentGoal && (
              <div className="mt-4 inline-flex flex-wrap items-center gap-2 rounded-lg bg-surface px-3 py-2 text-xs text-muted">
                <Building2 className="h-3.5 w-3.5 shrink-0" />
                <span className="font-semibold text-ink">
                  {departmentGoal.departmentName}
                </span>
                <span>·</span>
                <span>{departmentGoal.title}</span>
              </div>
            )}
          </div>

          {/* Actions */}
          {canEdit && (
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink transition hover:bg-surface"
                title="Edit objective"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>

              <button
                type="button"
                onClick={onDelete}
                className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                title="Delete objective"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          )}
        </div>

        {/* Key Results */}
        <div className="mt-6 border-t border-line pt-5">
          <div className="mb-1 flex items-center justify-between gap-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
              Key Results
            </h4>

            <span className="text-xs font-medium text-muted">
              {recordedKRs}/3 recorded
            </span>
          </div>

          <div className="mt-2 divide-y divide-line">
            {[1, 2, 3].map(number => {
              const kr = objective.keyResults.find(
                item => item.key_result_number === number
              )

              return (
                <div
                  key={number}
                  className="flex items-start gap-3 py-4"
                >
                  <div className="flex h-8 w-10 shrink-0 items-center justify-center rounded-lg bg-surface text-xs font-bold text-ink">
                    KR{number}
                  </div>

                  <p className={`whitespace-pre-wrap pt-1 text-sm leading-6 ${
                    kr?.title ? 'text-ink' : 'text-muted italic'
                  }`}>
                    {kr?.title || 'Not added'}
                  </p>
                </div>
              )
            })}
          </div>
        </div>

        {/* Approval Feedback */}
        {objective.approval_notes && (
          <div className="mt-2 rounded-lg bg-surface px-4 py-3">
            <p className="text-xs font-semibold text-ink">
              Approval feedback
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-5 text-muted">
              {objective.approval_notes}
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
