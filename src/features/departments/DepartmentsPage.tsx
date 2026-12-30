
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Building2,
  BriefcaseBusiness,
  Users,
  Plus,
  Pencil,
  Save,
  X,
  Check,
  Trash2,
  RefreshCw,
  Download,
  HelpCircle,
  Target,
  Crown,
} from 'lucide-react'
import jsPDF from 'jspdf'
import { useAuth } from '@/features/auth/AuthProvider'
import { supabase } from '@/services/supabase/client'

const db = supabase as any

type ObjectiveStatus = 'active' | 'completed'

type Department = {
  id: string
  name: string
  color_hex: string
  parent_department_id: string | null
}

type BusinessUnit = {
  id: string
  name: string
  color_hex: string
  department_id: string | null
}

type Employee = {
  id: string
  full_name: string
  email?: string | null
  designation: string | null
  role: string
  department_id: string | null
  is_active: boolean
}

type CompanyGoal = {
  id: string
  title: string
  year: number
  status: string
  color_hex: string
}

type KeyResult = {
  id?: string
  department_objective_id?: string
  key_result_number: number
  title: string
}

type DepartmentObjective = {
  id: string
  department_id: string
  company_goal_id: string
  title: string
  description: string | null
  year: number
  status: ObjectiveStatus
  created_by: string
  created_at: string
  updated_at?: string
  color_hex?: string
  created_by_name?: string
  department_name?: string
  company_goal_title?: string
  key_results: KeyResult[]
}

type Tab = 'okrs' | 'maintenance'
type MaintenanceTab = 'heads' | 'designations' | 'units'

const YEARS = [2027, 2028, 2029, 2030, 2031]

const COLORS = [
  '#2563EB',
  '#7C3AED',
  '#DB2777',
  '#EA580C',
  '#CA8A04',
  '#16A34A',
  '#0891B2',
  '#4F46E5',
  '#475569',
  '#DC2626',
]

const EMPTY_KRS: KeyResult[] = [
  { key_result_number: 1, title: '' },
  { key_result_number: 2, title: '' },
  { key_result_number: 3, title: '' },
]

const STATUS_LABELS: Record<ObjectiveStatus, string> = {
  active: 'Active',
  completed: 'Completed',
}

const STATUS_STYLES: Record<ObjectiveStatus, string> = {
  active: 'bg-blue-50 text-blue-700',
  completed: 'bg-emerald-50 text-emerald-700',
}

const inputClass =
  'w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-ink'

const buttonPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50'

const buttonSecondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-paper disabled:opacity-50'

function normalizeStatus(status: string): ObjectiveStatus {
  return status === 'completed' ? 'completed' : 'active'
}

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error) return error.message

  if (error && typeof error === 'object') {
    const err = error as {
      message?: string
      details?: string
      hint?: string
      code?: string
    }

    return [
      err.message,
      err.details,
      err.hint ? `Hint: ${err.hint}` : null,
      err.code ? `Code: ${err.code}` : null,
    ]
      .filter(Boolean)
      .join(' | ') || fallback
  }

  return fallback
}

function hexToRgb(hex: string): [number, number, number] {
  const safeHex = /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : COLORS[0]

  return [
    parseInt(safeHex.slice(1, 3), 16),
    parseInt(safeHex.slice(3, 5), 16),
    parseInt(safeHex.slice(5, 7), 16),
  ]
}

function StatusPill({ status }: { status: string }) {
  const normalized = normalizeStatus(status)

  return (
    <span
      className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${STATUS_STYLES[normalized]}`}
    >
      {STATUS_LABELS[normalized]}
    </span>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </span>
      {children}
    </label>
  )
}

function MetricCard({
  label,
  value,
  description,
}: {
  label: string
  value: string
  description: string
}) {
  return (
    <div className="rounded-xl border border-line bg-white p-4 sm:p-5">
      <p className="text-xs leading-5 text-muted sm:text-sm">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
        {value}
      </p>
      <p className="mt-1 text-[10px] leading-4 text-muted sm:text-xs">
        {description}
      </p>
    </div>
  )
}

function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-white px-5 py-12 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-paper text-lg font-semibold text-muted">
        +
      </div>
      <h3 className="mt-4 text-sm font-semibold text-ink">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
        {description}
      </p>
      {action}
    </div>
  )
}

export default function DepartmentsPage() {
  const { profile } = useAuth()

  const isFounder = profile?.role === 'founder'
  const isPA = profile?.role === 'pa'
  const isAdmin = isFounder || isPA
  const currentProfileId = profile?.id

  const [tab, setTab] = useState<Tab>('okrs')
  const [maintenanceTab, setMaintenanceTab] =
    useState<MaintenanceTab>('heads')
  const [year, setYear] = useState(2027)

  const [departments, setDepartments] = useState<Department[]>([])
  const [businessUnits, setBusinessUnits] = useState<BusinessUnit[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [companyGoals, setCompanyGoals] = useState<CompanyGoal[]>([])
  const [objectives, setObjectives] = useState<DepartmentObjective[]>([])
  const [departmentHeads, setDepartmentHeads] = useState<
    { id: string; department_id: string; profile_id: string }[]
  >([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [selectedDepartment, setSelectedDepartment] = useState('all')

  const [showHelp, setShowHelp] = useState(false)
  const [showObjectiveForm, setShowObjectiveForm] = useState(false)
  const [editingObjective, setEditingObjective] =
    useState<DepartmentObjective | null>(null)

  const [objectiveDepartment, setObjectiveDepartment] = useState('')
  const [objectiveCompanyGoal, setObjectiveCompanyGoal] = useState('')
  const [objectiveTitle, setObjectiveTitle] = useState('')
  const [objectiveDescription, setObjectiveDescription] = useState('')
  const [objectiveColor, setObjectiveColor] = useState(COLORS[0])
  const [objectiveStatus, setObjectiveStatus] =
    useState<ObjectiveStatus>('active')
  const [keyResults, setKeyResults] = useState<KeyResult[]>(EMPTY_KRS)

  const [headDepartment, setHeadDepartment] = useState('')
  const [headEmployee, setHeadEmployee] = useState('')

  const [editingDesignation, setEditingDesignation] = useState('')
  const [designationValue, setDesignationValue] = useState('')

  const [editingUnit, setEditingUnit] = useState<BusinessUnit | null>(null)
  const [unitName, setUnitName] = useState('')
  const [unitColor, setUnitColor] = useState(COLORS[0])
  const [unitDepartment, setUnitDepartment] = useState('')

  const mainDepartments = useMemo(
    () =>
      departments
        .filter(department => !department.parent_department_id)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [departments],
  )

  const sortedDepartments = useMemo(
    () => [...departments].sort((a, b) => a.name.localeCompare(b.name)),
    [departments],
  )

  const getDepartmentLabel = useCallback(
    (departmentId: string | null) => {
      if (!departmentId) return 'Not assigned'

      const department = departments.find(item => item.id === departmentId)
      if (!department) return 'Not assigned'

      const parent = departments.find(
        item => item.id === department.parent_department_id,
      )

      return parent
        ? `${parent.name} / ${department.name}`
        : department.name
    },
    [departments],
  )

  const canManageDepartment = useCallback(
    (departmentId: string) => {
      if (isFounder) return true

      return departmentHeads.some(
        head =>
          head.department_id === departmentId &&
          head.profile_id === currentProfileId,
      )
    },
    [isFounder, departmentHeads, currentProfileId],
  )

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [
        departmentResult,
        unitResult,
        employeeResult,
        headResult,
        goalResult,
        objectiveResult,
      ] = await Promise.all([
        db
          .from('founder_departments')
          .select('id, name, color_hex, parent_department_id')
          .order('name'),

        db
          .from('founder_business_units')
          .select('id, name, color_hex, department_id')
          .order('name'),

        db
          .from('founder_profiles')
          .select(
            'id, full_name, email, designation, role, department_id, is_active',
          )
          .eq('is_active', true)
          .order('full_name'),

        db
          .from('founder_department_heads')
          .select('id, department_id, profile_id'),

        db
          .from('founder_company_goals')
          .select('id, title, year, status, color_hex')
          .eq('year', year)
          .order('sort_order'),

        db
          .from('founder_department_objectives')
          .select(
            'id, department_id, company_goal_id, title, description, year, status, created_by, created_at, updated_at, color_hex',
          )
          .eq('year', year)
          .order('created_at', { ascending: false }),
      ])

      if (departmentResult.error) throw departmentResult.error
      if (unitResult.error) throw unitResult.error
      if (employeeResult.error) throw employeeResult.error
      if (headResult.error) throw headResult.error
      if (goalResult.error) throw goalResult.error
      if (objectiveResult.error) throw objectiveResult.error

      const loadedDepartments = departmentResult.data || []
      const loadedUnits = unitResult.data || []
      const loadedEmployees = employeeResult.data || []
      const loadedHeads = headResult.data || []
      const loadedGoals = goalResult.data || []
      const loadedObjectives = objectiveResult.data || []

      setDepartments(loadedDepartments)
      setBusinessUnits(loadedUnits)
      setEmployees(loadedEmployees)
      setDepartmentHeads(loadedHeads)
      setCompanyGoals(loadedGoals)

      if (
        selectedDepartment !== 'all' &&
        !loadedDepartments.some(
          (department: Department) =>
            department.id === selectedDepartment,
        )
      ) {
        setSelectedDepartment('all')
      }

      if (loadedObjectives.length === 0) {
        setObjectives([])
      } else {
        const objectiveIds = loadedObjectives.map(
          (objective: DepartmentObjective) => objective.id,
        )

        const creatorIds = Array.from(
          new Set(
            loadedObjectives
              .map((objective: DepartmentObjective) => objective.created_by)
              .filter(Boolean),
          ),
        )

        const [krResult, profileResult] = await Promise.all([
          db
            .from('founder_department_key_results')
            .select(
              'id, department_objective_id, key_result_number, title',
            )
            .in('department_objective_id', objectiveIds)
            .order('key_result_number'),

          creatorIds.length
            ? db
                .from('founder_profiles')
                .select('id, full_name')
                .in('id', creatorIds)
            : Promise.resolve({ data: [], error: null }),
        ])

        if (krResult.error) throw krResult.error
        if (profileResult.error) throw profileResult.error

        const profileNames = new Map(
          (profileResult.data || []).map(
            (item: { id: string; full_name: string | null }) => [
              item.id,
              item.full_name || 'HELM User',
            ],
          ),
        )

        const loadedKrs = krResult.data || []

        const enriched = loadedObjectives.map((objective: any) => {
          const department = loadedDepartments.find(
            (item: Department) => item.id === objective.department_id,
          )

          const companyGoal = loadedGoals.find(
            (item: CompanyGoal) => item.id === objective.company_goal_id,
          )

          return {
            ...objective,
            status: normalizeStatus(objective.status),
            department_name: department?.name || 'Unknown department',
            company_goal_title:
              companyGoal?.title || 'Company Objective',
            created_by_name:
              profileNames.get(objective.created_by) || 'Unknown',
            key_results: loadedKrs
              .filter(
                (kr: KeyResult) =>
                  kr.department_objective_id === objective.id,
              )
              .sort(
                (a: KeyResult, b: KeyResult) =>
                  a.key_result_number - b.key_result_number,
              ),
          }
        })

        setObjectives(enriched)
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load Department OKRs.'))
    } finally {
      setLoading(false)
    }
  }, [year, selectedDepartment])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const visibleObjectives = useMemo(() => {
    if (selectedDepartment === 'all') return objectives

    return objectives.filter(
      objective => objective.department_id === selectedDepartment,
    )
  }, [objectives, selectedDepartment])

  const activeObjectives = useMemo(
    () =>
      visibleObjectives.filter(objective => objective.status === 'active'),
    [visibleObjectives],
  )

  const completedObjectives = useMemo(
    () =>
      visibleObjectives.filter(
        objective => objective.status === 'completed',
      ),
    [visibleObjectives],
  )

  const activeKeyResults = useMemo(
    () =>
      activeObjectives.reduce(
        (total, objective) =>
          total +
          objective.key_results.filter(kr => kr.title.trim()).length,
        0,
      ),
    [activeObjectives],
  )

  const totalObjectives = visibleObjectives.length

  const openNewObjective = () => {
    setEditingObjective(null)
    setObjectiveDepartment(
      selectedDepartment !== 'all' ? selectedDepartment : '',
    )
    setObjectiveCompanyGoal('')
    setObjectiveTitle('')
    setObjectiveDescription('')
    setObjectiveColor(COLORS[0])
    setObjectiveStatus('active')
    setKeyResults(EMPTY_KRS.map(kr => ({ ...kr })))
    setError('')
    setSuccess('')
    setShowObjectiveForm(true)
  }

  const openEditObjective = (objective: DepartmentObjective) => {
    setEditingObjective(objective)
    setObjectiveDepartment(objective.department_id)
    setObjectiveCompanyGoal(objective.company_goal_id)
    setObjectiveTitle(objective.title)
    setObjectiveDescription(objective.description || '')
    setObjectiveColor(objective.color_hex || COLORS[0])
    setObjectiveStatus(normalizeStatus(objective.status))

    setKeyResults(
      ([1, 2, 3] as const).map(number => {
        const existing = objective.key_results.find(
          kr => kr.key_result_number === number,
        )

        return {
          id: existing?.id,
          department_objective_id: objective.id,
          key_result_number: number,
          title: existing?.title || '',
        }
      }),
    )

    setError('')
    setSuccess('')
    setShowObjectiveForm(true)
  }

  const updateKeyResult = (number: number, value: string) => {
    setKeyResults(current =>
      current.map(kr =>
        kr.key_result_number === number ? { ...kr, title: value } : kr,
      ),
    )
  }

  const saveObjective = async () => {
    if (!currentProfileId) {
      setError('Your profile could not be identified.')
      return
    }

    if (!objectiveDepartment) {
      setError('Please select a department.')
      return
    }

    if (!canManageDepartment(objectiveDepartment)) {
      setError('You do not have permission to manage this department.')
      return
    }

    if (!objectiveCompanyGoal) {
      setError('Please select a linked Company Objective.')
      return
    }

    if (!objectiveTitle.trim()) {
      setError('Please enter the Department Objective.')
      return
    }

    if (objectiveTitle.trim().length < 5) {
      setError('Please write a more descriptive Objective.')
      return
    }

    if (keyResults.length !== 3) {
      setError('An objective must have exactly three Key Results.')
      return
    }

    for (const kr of keyResults) {
      if (!kr.title.trim()) {
        setError(`Please enter KR${kr.key_result_number}.`)
        return
      }

      if (kr.title.trim().length < 5) {
        setError(
          `Please provide a more descriptive KR${kr.key_result_number}.`,
        )
        return
      }
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const payload = {
        department_id: objectiveDepartment,
        company_goal_id: objectiveCompanyGoal,
        title: objectiveTitle.trim(),
        description: objectiveDescription.trim() || null,
        year,
        status: objectiveStatus,
        color_hex: objectiveColor,
      }

      let objectiveId = editingObjective?.id

      if (editingObjective) {
        const { error: updateError } = await db
          .from('founder_department_objectives')
          .update(payload)
          .eq('id', editingObjective.id)

        if (updateError) throw updateError
      } else {
        const { data, error: insertError } = await db
          .from('founder_department_objectives')
          .insert({
            ...payload,
            created_by: currentProfileId,
            approval_status: 'draft',
          })
          .select('id')
          .single()

        if (insertError) throw insertError

        objectiveId = data.id
      }

      if (!objectiveId) {
        throw new Error('Could not determine the Department Objective ID.')
      }

      const krRows = keyResults.map(kr => ({
        department_objective_id: objectiveId,
        key_result_number: kr.key_result_number,
        title: kr.title.trim(),
        measurement_label: null,
        baseline_value: null,
      }))

      const { error: krError } = await db
        .from('founder_department_key_results')
        .upsert(krRows, {
          onConflict: 'department_objective_id,key_result_number',
        })

      if (krError) throw krError

      setSuccess(
        editingObjective
          ? 'Department Objective and Key Results updated successfully.'
          : 'Department Objective and Key Results created successfully.',
      )

      setShowObjectiveForm(false)
      setEditingObjective(null)

      await loadData()
    } catch (err) {
      setError(
        getErrorMessage(err, 'Unable to save the Department Objective.'),
      )
    } finally {
      setSaving(false)
    }
  }

  const deleteObjective = async (objective: DepartmentObjective) => {
    if (!isFounder) return

    const confirmed = window.confirm(
      `Permanently delete "${objective.title}" and all its Key Results? This action cannot be undone.`,
    )

    if (!confirmed) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const { error: krError } = await db
        .from('founder_department_key_results')
        .delete()
        .eq('department_objective_id', objective.id)

      if (krError) throw krError

      const { error: objectiveError } = await db
        .from('founder_department_objectives')
        .delete()
        .eq('id', objective.id)

      if (objectiveError) throw objectiveError

      setSuccess('Department Objective and its Key Results deleted successfully.')
      await loadData()
    } catch (err) {
      setError(
        getErrorMessage(err, 'Unable to delete the Department Objective.'),
      )
    } finally {
      setSaving(false)
    }
  }

  const addDepartmentHead = async () => {
    if (!isAdmin) return

    if (!headDepartment || !headEmployee) {
      setError('Select a department and an employee.')
      return
    }

    const alreadyAssigned = departmentHeads.some(
      head =>
        head.department_id === headDepartment &&
        head.profile_id === headEmployee,
    )

    if (alreadyAssigned) {
      setError('This employee is already assigned as a Department Head.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const { error } = await db
        .from('founder_department_heads')
        .insert({
          department_id: headDepartment,
          profile_id: headEmployee,
        })

      if (error) throw error

      setHeadEmployee('')
      setSuccess('Department Head assigned.')
      await loadData()
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to assign Department Head.'))
    } finally {
      setSaving(false)
    }
  }

  const removeDepartmentHead = async (headId: string) => {
    if (!isAdmin) return

    if (!window.confirm('Remove this Department Head assignment?')) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const { error } = await db
        .from('founder_department_heads')
        .delete()
        .eq('id', headId)

      if (error) throw error

      setSuccess('Department Head assignment removed.')
      await loadData()
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to remove Department Head.'))
    } finally {
      setSaving(false)
    }
  }

  const saveDesignation = async (employeeId: string) => {
    if (!isAdmin) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const { error } = await db
        .from('founder_profiles')
        .update({ designation: designationValue.trim() || null })
        .eq('id', employeeId)

      if (error) throw error

      setEditingDesignation('')
      setDesignationValue('')
      setSuccess('Leadership designation updated.')
      await loadData()
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update designation.'))
    } finally {
      setSaving(false)
    }
  }

  const openNewUnit = () => {
    setEditingUnit(null)
    setUnitName('')
    setUnitColor(COLORS[0])
    setUnitDepartment('')
  }

  const openEditUnit = (unit: BusinessUnit) => {
    setEditingUnit(unit)
    setUnitName(unit.name)
    setUnitColor(unit.color_hex || COLORS[0])
    setUnitDepartment(unit.department_id || '')
  }

  const saveBusinessUnit = async () => {
    if (!isAdmin) return

    if (!unitName.trim()) {
      setError('Please enter a Business Unit name.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const payload = {
        name: unitName.trim(),
        color_hex: unitColor,
        department_id: unitDepartment || null,
      }

      const result = editingUnit
        ? await db
            .from('founder_business_units')
            .update(payload)
            .eq('id', editingUnit.id)
        : await db.from('founder_business_units').insert(payload)

      if (result.error) throw result.error

      setSuccess(
        editingUnit ? 'Business Unit updated.' : 'Business Unit created.',
      )

      openNewUnit()
      await loadData()
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save Business Unit.'))
    } finally {
      setSaving(false)
    }
  }

  const deleteBusinessUnit = async (unit: BusinessUnit) => {
    if (!isAdmin) return

    if (!window.confirm(`Delete "${unit.name}"?`)) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const { error } = await db
        .from('founder_business_units')
        .delete()
        .eq('id', unit.id)

      if (error) throw error

      setSuccess('Business Unit deleted.')
      await loadData()
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to delete Business Unit.'))
    } finally {
      setSaving(false)
    }
  }

  const downloadPDF = () => {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    })

    const pageWidth = 210
    const pageHeight = 297
    const margin = 18
    const contentWidth = pageWidth - margin * 2

    let y = 20

    const addPageIfNeeded = (height: number) => {
      if (y + height > pageHeight - 18) {
        pdf.addPage()
        y = 20
      }
    }

    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(9)
    pdf.setTextColor(100, 100, 100)
    pdf.text('HELM by Otomatiks | FOUNDER EXECUTIVE MANAGEMENT', margin, y)

    y += 10

    pdf.setFontSize(21)
    pdf.setTextColor(25, 25, 25)
    pdf.text('Department Objectives & Key Results', margin, y)

    y += 8

    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(10)
    pdf.setTextColor(100, 100, 100)
    pdf.text(`Department OKRs: ${year}`, margin, y)

    y += 7

    pdf.setDrawColor(225, 225, 225)
    pdf.line(margin, y, pageWidth - margin, y)

    y += 10

    if (!visibleObjectives.length) {
      pdf.setFontSize(11)
      pdf.setTextColor(90, 90, 90)
      pdf.text(`No Department Objectives found for ${year}.`, margin, y)
    }

    visibleObjectives.forEach((objective, index) => {
      const [red, green, blue] = hexToRgb(
        objective.color_hex || COLORS[0],
      )

      addPageIfNeeded(35)

      pdf.setFillColor(red, green, blue)
      pdf.roundedRect(margin, y - 3, 3, 13, 1, 1, 'F')

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(8)
      pdf.setTextColor(red, green, blue)
      pdf.text(`OBJECTIVE ${index + 1}`, margin + 7, y)

      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(8)
      pdf.setTextColor(100, 100, 100)
      pdf.text(
        STATUS_LABELS[normalizeStatus(objective.status)],
        pageWidth - margin,
        y,
        { align: 'right' },
      )

      y += 7

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(13)
      pdf.setTextColor(25, 25, 25)

      const titleLines = pdf.splitTextToSize(
        objective.title,
        contentWidth - 8,
      )

      addPageIfNeeded(titleLines.length * 6 + 2)
      pdf.text(titleLines, margin + 7, y)
      y += titleLines.length * 6 + 2

      if (objective.description) {
        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(9)
        pdf.setTextColor(85, 85, 85)

        const descriptionLines = pdf.splitTextToSize(
          objective.description,
          contentWidth - 8,
        )

        addPageIfNeeded(descriptionLines.length * 4.5)
        pdf.text(descriptionLines, margin + 7, y)
        y += descriptionLines.length * 4.5 + 2
      }

      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(8)
      pdf.setTextColor(100, 100, 100)

      const details = [
        `Department: ${objective.department_name || 'Unknown'}`,
        `Company Objective: ${objective.company_goal_title || 'Not linked'}`,
        `Created by: ${objective.created_by_name || 'Unknown'}`,
      ]

      details.forEach(detail => {
        addPageIfNeeded(6)
        pdf.text(detail, margin + 7, y)
        y += 5
      })

      y += 3

      ;([1, 2, 3] as const).forEach(number => {
        const kr = objective.key_results.find(
          item => item.key_result_number === number,
        )

        const lines = pdf.splitTextToSize(
          `KR${number}: ${kr?.title || 'Not entered'}`,
          contentWidth - 17,
        )

        const blockHeight = Math.max(12, lines.length * 4.8 + 6)

        addPageIfNeeded(blockHeight + 3)

        pdf.setDrawColor(225, 225, 225)
        pdf.setFillColor(248, 249, 251)

        pdf.roundedRect(
          margin + 7,
          y - 3,
          contentWidth - 7,
          blockHeight,
          2,
          2,
          'FD',
        )

        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(9)
        pdf.setTextColor(35, 35, 35)
        pdf.text(lines, margin + 11, y + 3)

        y += blockHeight + 3
      })

      y += 8
    })

    const pageCount = pdf.getNumberOfPages()

    for (let page = 1; page <= pageCount; page++) {
      pdf.setPage(page)
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(8)
      pdf.setTextColor(130, 130, 130)

      pdf.text(
        `HELM by Otomatiks | Department OKRs ${year}`,
        margin,
        pageHeight - 9,
      )

      pdf.text(
        `Page ${page} of ${pageCount}`,
        pageWidth - margin,
        pageHeight - 9,
        { align: 'right' },
      )
    }

    pdf.save(`HELM-Department-OKRs-${year}.pdf`)
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 pb-12 pt-20 sm:px-6 sm:pt-24 lg:px-8 lg:pt-28">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
            HELM by Otomatiks / Strategy
          </p>

          <h1 className="mt-4 font-display text-3xl font-semibold text-ink">
            Department Objectives & Key Results
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            Align department priorities with the company strategy and track
            the outcomes each team is working towards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={year}
            onChange={event => setYear(Number(event.target.value))}
            className="rounded-lg border border-line bg-white px-3 py-2.5 text-sm"
            aria-label="Select OKR year"
          >
            {YEARS.map(value => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowHelp(true)}
            className={buttonSecondary}
          >
            <HelpCircle className="h-4 w-4" />
            How to write OKRs
          </button>

          <button
            type="button"
            onClick={downloadPDF}
            disabled={visibleObjectives.length === 0}
            className={buttonPrimary}
          >
            <Download className="h-4 w-4" />
            Download PDF
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <div className="flex items-center gap-2">
            <X className="h-4 w-4 shrink-0" />
            {error}
          </div>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
        >
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" />
            {success}
          </div>
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto border-b border-line">
        <button
          type="button"
          onClick={() => {
            setTab('okrs')
            setError('')
            setSuccess('')
          }}
          className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition ${
            tab === 'okrs'
              ? 'border-ink text-ink'
              : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Target className="h-4 w-4" />
            Department OKRs
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab('maintenance')
            setError('')
            setSuccess('')
          }}
          className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition ${
            tab === 'maintenance'
              ? 'border-ink text-ink'
              : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            Maintenance
          </span>
        </button>
      </div>

      {tab === 'okrs' && (
        <div className="space-y-6">
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            <MetricCard
              label="Active Objectives"
              value={String(activeObjectives.length)}
              description="Department Objectives marked Active"
            />

            <MetricCard
              label="Completed Objectives"
              value={String(completedObjectives.length)}
              description="Department Objectives marked Completed"
            />

            <MetricCard
              label="Active Key Results"
              value={String(activeKeyResults)}
              description="Key Results under Active Objectives"
            />
          </section>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <Field label="Filter by department">
              <select
                value={selectedDepartment}
                onChange={event => setSelectedDepartment(event.target.value)}
                className={`${inputClass} min-w-0 sm:min-w-[260px]`}
              >
                <option value="all">All departments</option>
                {sortedDepartments.map(department => (
                  <option key={department.id} value={department.id}>
                    {getDepartmentLabel(department.id)}
                  </option>
                ))}
              </select>
            </Field>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void loadData()}
                className={buttonSecondary}
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </button>

              {(isFounder ||
                departments.some(department =>
                  canManageDepartment(department.id),
                )) && (
                <button
                  type="button"
                  onClick={openNewObjective}
                  className={buttonPrimary}
                >
                  <Plus className="h-4 w-4" />
                  Add Department Objective
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="rounded-xl border border-line bg-white p-12 text-center text-sm text-muted">
              <span className="inline-flex items-center gap-2">
                <RefreshCw className="h-4 w-4 animate-spin" />
                Loading Department OKRs...
              </span>
            </div>
          ) : visibleObjectives.length > 0 ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {visibleObjectives.map((objective, index) => (
                <DepartmentObjectiveCard
                  key={objective.id}
                  objective={objective}
                  index={index}
                  canEdit={canManageDepartment(objective.department_id)}
                  isFounder={isFounder}
                  saving={saving}
                  onEdit={() => openEditObjective(objective)}
                  onDelete={() => void deleteObjective(objective)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title={`No Department Objectives for ${year}`}
              description={
                selectedDepartment === 'all'
                  ? 'Department Objectives created for this year will appear here.'
                  : 'No Objectives have been created for this department yet.'
              }
              action={
                isFounder ||
                departments.some(department =>
                  canManageDepartment(department.id),
                ) ? (
                  <button
                    type="button"
                    onClick={openNewObjective}
                    className={`${buttonPrimary} mt-4`}
                  >
                    <Plus className="h-4 w-4" />
                    Create first Objective
                  </button>
                ) : undefined
              }
            />
          )}
        </div>
      )}

      {tab === 'maintenance' && (
        <div className="space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-ink">
              Organisation Maintenance
            </h2>
            <p className="mt-1 text-sm text-muted">
              Maintain department leadership, employee designations and
              Business Units.
            </p>
          </div>

          <div className="flex gap-2 overflow-x-auto border-b border-line">
            {[
              {
                id: 'heads' as MaintenanceTab,
                label: 'Department Members & Heads',
                icon: Users,
              },
              {
                id: 'designations' as MaintenanceTab,
                label: 'Leadership Designations',
                icon: Crown,
              },
              {
                id: 'units' as MaintenanceTab,
                label: 'Business Units',
                icon: BriefcaseBusiness,
              },
            ].map(item => {
              const Icon = item.icon

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMaintenanceTab(item.id)}
                  className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium ${
                    maintenanceTab === item.id
                      ? 'border-ink text-ink'
                      : 'border-transparent text-muted hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              )
            })}
          </div>

          {maintenanceTab === 'heads' && (
            <div className="space-y-5">
              <div>
                <h3 className="font-semibold text-ink">
                  Department Members & Heads
                </h3>
                <p className="mt-1 text-sm leading-6 text-muted">
                  Assign one or more employees to lead each main department.
                  A department can have multiple heads.
                </p>
              </div>

              {isAdmin && (
                <div className="rounded-xl border border-line bg-white p-5">
                  <h4 className="font-semibold text-ink">
                    Assign Department Head
                  </h4>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Field label="Department">
                      <select
                        value={headDepartment}
                        onChange={event =>
                          setHeadDepartment(event.target.value)
                        }
                        className={inputClass}
                      >
                        <option value="">Select department</option>
                        {mainDepartments.map(department => (
                          <option key={department.id} value={department.id}>
                            {department.name}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Employee">
                      <select
                        value={headEmployee}
                        onChange={event =>
                          setHeadEmployee(event.target.value)
                        }
                        className={inputClass}
                      >
                        <option value="">Select employee</option>
                        {employees.map(employee => (
                          <option key={employee.id} value={employee.id}>
                            {employee.full_name}
                            {employee.designation
                              ? ` · ${employee.designation}`
                              : ''}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <button
                    type="button"
                    onClick={() => void addDepartmentHead()}
                    disabled={saving}
                    className={`${buttonPrimary} mt-4`}
                  >
                    <Plus className="h-4 w-4" />
                    Assign Head
                  </button>
                </div>
              )}

              <div className="overflow-hidden rounded-xl border border-line bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead className="border-b border-line bg-paper text-xs uppercase tracking-wider text-muted">
                      <tr>
                        <th className="px-5 py-4 font-semibold">
                          Department
                        </th>
                        <th className="px-5 py-4 font-semibold">
                          Department Members & Heads
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-line">
                      {mainDepartments.map(department => {
                        const assignedHeads = departmentHeads.filter(
                          head => head.department_id === department.id,
                        )

                        return (
                          <tr key={department.id}>
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <span
                                  className="h-3 w-3 shrink-0 rounded-full"
                                  style={{
                                    backgroundColor: department.color_hex,
                                  }}
                                />
                                <span className="font-medium text-ink">
                                  {department.name}
                                </span>
                              </div>
                            </td>

                            <td className="px-5 py-4">
                              {assignedHeads.length > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                  {assignedHeads.map(head => {
                                    const employee = employees.find(
                                      item => item.id === head.profile_id,
                                    )

                                    return (
                                      <span
                                        key={head.id}
                                        className="inline-flex items-center gap-2 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-xs"
                                      >
                                        <span className="font-medium text-ink">
                                          {employee?.full_name ||
                                            'Unknown employee'}
                                        </span>

                                        {employee?.designation && (
                                          <span className="text-muted">
                                            · {employee.designation}
                                          </span>
                                        )}

                                        {isAdmin && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void removeDepartmentHead(
                                                head.id,
                                              )
                                            }
                                            aria-label={`Remove ${
                                              employee?.full_name || 'head'
                                            }`}
                                            className="ml-1 text-muted hover:text-red-600"
                                          >
                                            <X className="h-3.5 w-3.5" />
                                          </button>
                                        )}
                                      </span>
                                    )
                                  })}
                                </div>
                              ) : (
                                <span className="text-xs text-muted">
                                  No Department Head assigned
                                </span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <p className="text-xs leading-5 text-muted">
                Department Head assignments are separate from employee
                designations and system permissions. Assigning someone as a
                Department Head gives them management access to that
                department's OKRs.
              </p>
            </div>
          )}

          {maintenanceTab === 'designations' && (
            <div className="space-y-5">
              <div>
                <h3 className="font-semibold text-ink">
                  Leadership Designations
                </h3>
                <p className="mt-1 text-sm leading-6 text-muted">
                  Maintain employee titles such as CTO, CHRO, COO, CFO, CMO
                  and other leadership positions. These titles do not change
                  system permissions.
                </p>
              </div>

              <div className="rounded-xl border border-line bg-white">
                <div className="border-b border-line px-5 py-4">
                  <p className="text-sm font-semibold text-ink">
                    Employee Designations
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Designations are stored in the employee profile.
                  </p>
                </div>

                <div className="divide-y divide-line">
                  {employees.map(employee => {
                    const isEditing = editingDesignation === employee.id

                    return (
                      <div
                        key={employee.id}
                        className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper text-sm font-semibold text-ink">
                            {employee.full_name.charAt(0).toUpperCase()}
                          </span>

                          <div className="min-w-0">
                            <p className="font-medium text-ink">
                              {employee.full_name}
                            </p>
                            <p className="mt-0.5 text-xs text-muted">
                              {getDepartmentLabel(employee.department_id)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-1 items-center gap-2 sm:max-w-md">
                          {isEditing && isAdmin ? (
                            <>
                              <input
                                value={designationValue}
                                onChange={event =>
                                  setDesignationValue(event.target.value)
                                }
                                placeholder="e.g. Chief Technology Officer"
                                className={inputClass}
                              />

                              <button
                                type="button"
                                onClick={() =>
                                  void saveDesignation(employee.id)
                                }
                                disabled={saving}
                                className="rounded-lg bg-ink p-2.5 text-white"
                                aria-label="Save designation"
                              >
                                <Save className="h-4 w-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setEditingDesignation('')
                                  setDesignationValue('')
                                }}
                                className="rounded-lg border border-line p-2.5 text-muted"
                                aria-label="Cancel designation edit"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </>
                          ) : (
                            <>
                              <span className="min-w-0 flex-1 text-sm text-ink">
                                {employee.designation || (
                                  <span className="text-muted">
                                    No designation assigned
                                  </span>
                                )}
                              </span>

                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingDesignation(employee.id)
                                    setDesignationValue(
                                      employee.designation || '',
                                    )
                                  }}
                                  className="rounded-lg border border-line p-2.5 text-muted hover:bg-paper hover:text-ink"
                                  aria-label={`Edit designation for ${employee.full_name}`}
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {maintenanceTab === 'units' && (
            <div className="space-y-5">
              <div>
                <h3 className="font-semibold text-ink">Business Units</h3>
                <p className="mt-1 text-sm leading-6 text-muted">
                  Maintain business units and associate each unit with the
                  department responsible for it.
                </p>
              </div>

              {isAdmin && (
                <div className="rounded-xl border border-line bg-white p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="font-semibold text-ink">
                      {editingUnit ? 'Edit Business Unit' : 'Add Business Unit'}
                    </h4>

                    {editingUnit && (
                      <button
                        type="button"
                        onClick={openNewUnit}
                        className="rounded-lg p-2 text-muted hover:bg-paper"
                        aria-label="Cancel editing Business Unit"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Field label="Business Unit name">
                      <input
                        value={unitName}
                        onChange={event => setUnitName(event.target.value)}
                        placeholder="Enter Business Unit name"
                        className={inputClass}
                      />
                    </Field>

                    <Field label="Responsible department">
                      <select
                        value={unitDepartment}
                        onChange={event =>
                          setUnitDepartment(event.target.value)
                        }
                        className={inputClass}
                      >
                        <option value="">Select department</option>
                        {sortedDepartments.map(department => (
                          <option key={department.id} value={department.id}>
                            {getDepartmentLabel(department.id)}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <div className="mt-4">
                    <p className="mb-2 text-xs font-semibold text-muted">
                      Business Unit colour
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {COLORS.map(color => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setUnitColor(color)}
                          className={`h-8 w-8 rounded-full border-2 ${
                            unitColor === color
                              ? 'border-ink ring-2 ring-ink/20'
                              : 'border-transparent'
                          }`}
                          style={{ backgroundColor: color }}
                          aria-label={`Choose ${color}`}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void saveBusinessUnit()}
                    disabled={saving}
                    className={`${buttonPrimary} mt-5`}
                  >
                    <Save className="h-4 w-4" />
                    {saving
                      ? 'Saving...'
                      : editingUnit
                        ? 'Update Business Unit'
                        : 'Add Business Unit'}
                  </button>
                </div>
              )}

              {businessUnits.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-white p-10 text-center text-sm text-muted">
                  No Business Units have been created.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {businessUnits.map(unit => (
                    <div
                      key={unit.id}
                      className="flex items-start gap-3 rounded-xl border border-line bg-white p-4"
                    >
                      <span
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl"
                        style={{
                          backgroundColor: `${unit.color_hex}18`,
                          color: unit.color_hex,
                        }}
                      >
                        <BriefcaseBusiness className="h-5 w-5" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-ink">{unit.name}</p>
                        <p className="mt-1 text-xs text-muted">
                          {getDepartmentLabel(unit.department_id)}
                        </p>
                      </div>

                      {isAdmin && (
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => openEditUnit(unit)}
                            className="rounded-lg p-2 text-muted hover:bg-paper hover:text-ink"
                            aria-label={`Edit ${unit.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => void deleteBusinessUnit(unit)}
                            className="rounded-lg p-2 text-muted hover:bg-red-50 hover:text-red-600"
                            aria-label={`Delete ${unit.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {showObjectiveForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-white px-5 py-4 sm:px-7">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {year} / Department OKR Framework
                </p>

                <h2 className="mt-1 text-xl font-semibold text-ink">
                  {editingObjective
                    ? 'Edit Department Objective'
                    : 'Create Department Objective'}
                </h2>

                <p className="mt-1 text-sm text-muted">
                  Define one clear department priority and three measurable
                  results.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowObjectiveForm(false)}
                className="rounded-lg border border-line px-3 py-2 text-sm hover:bg-paper"
              >
                Close
              </button>
            </div>

            <div className="space-y-6 p-5 sm:p-7">
              <section className="space-y-4">
                <Field label="Department *">
                  <select
                    value={objectiveDepartment}
                    onChange={event =>
                      setObjectiveDepartment(event.target.value)
                    }
                    disabled={!!editingObjective}
                    className={inputClass}
                  >
                    <option value="">Select department</option>
                    {sortedDepartments
                      .filter(department =>
                        canManageDepartment(department.id),
                      )
                      .map(department => (
                        <option
                          key={department.id}
                          value={department.id}
                        >
                          {getDepartmentLabel(department.id)}
                        </option>
                      ))}
                  </select>
                </Field>

                <Field label="Linked Company Objective *">
                  <select
                    value={objectiveCompanyGoal}
                    onChange={event =>
                      setObjectiveCompanyGoal(event.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="">Select Company Objective</option>
                    {companyGoals.map(goal => (
                      <option key={goal.id} value={goal.id}>
                        {goal.title}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Department Objective *">
                  <textarea
                    required
                    minLength={5}
                    maxLength={250}
                    rows={2}
                    value={objectiveTitle}
                    onChange={event => setObjectiveTitle(event.target.value)}
                    className="w-full rounded-lg border border-line px-3 py-3 text-sm leading-6 outline-none focus:border-ink"
                    placeholder="What meaningful change should this department achieve?"
                  />
                </Field>

                <Field label="Objective description">
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={objectiveDescription}
                    onChange={event =>
                      setObjectiveDescription(event.target.value)
                    }
                    className="w-full rounded-lg border border-line px-3 py-3 text-sm outline-none focus:border-ink"
                    placeholder="Add context about why this Objective matters."
                  />
                </Field>
              </section>

              <section className="space-y-3">
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Objective colour
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Choose a colour to distinguish this Objective across HELM.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  {COLORS.map(color => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setObjectiveColor(color)}
                      aria-label={`Select colour ${color}`}
                      aria-pressed={objectiveColor === color}
                      className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                        objectiveColor === color
                          ? 'ring-2 ring-ink ring-offset-2'
                          : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: color }}
                    >
                      {objectiveColor === color && (
                        <span className="text-sm font-bold text-white">
                          ✓
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </section>

              <section className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    Key Results *
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    Add exactly three measurable outcomes. Each Key Result
                    should describe a result that can be verified.
                  </p>
                </div>

                {([1, 2, 3] as const).map(number => {
                  const kr = keyResults.find(
                    item => item.key_result_number === number,
                  )

                  return (
                    <div
                      key={number}
                      className="space-y-3 rounded-xl border border-line p-4 sm:p-5"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-9 w-11 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                          style={{
                            backgroundColor: `${objectiveColor}18`,
                            color: objectiveColor,
                          }}
                        >
                          KR{number}
                        </span>

                        <div>
                          <p className="text-sm font-semibold text-ink">
                            Key Result {number}
                          </p>
                          <p className="text-xs text-muted">
                            A measurable outcome that demonstrates success.
                          </p>
                        </div>
                      </div>

                      <textarea
                        required
                        minLength={5}
                        maxLength={300}
                        rows={2}
                        value={kr?.title || ''}
                        onChange={event =>
                          updateKeyResult(number, event.target.value)
                        }
                        className="w-full rounded-lg border border-line px-3 py-3 text-sm leading-6 outline-none focus:border-ink"
                        placeholder={
                          number === 1
                            ? 'Example: Generate 100 qualified school leads.'
                            : number === 2
                              ? 'Example: Conduct 60 school demonstrations.'
                              : 'Example: Secure 25 active school partnerships.'
                        }
                      />
                    </div>
                  )
                })}
              </section>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-ink">Status</span>
                <select
                  value={objectiveStatus}
                  onChange={event =>
                    setObjectiveStatus(
                      event.target.value as ObjectiveStatus,
                    )
                  }
                  className={inputClass}
                >
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                </select>
              </label>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                >
                  {error}
                </p>
              )}

              <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowObjectiveForm(false)}
                  className={buttonSecondary}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => void saveObjective()}
                  disabled={saving}
                  className={buttonPrimary}
                >
                  <Save className="h-4 w-4" />
                  {saving
                    ? 'Saving...'
                    : editingObjective
                      ? 'Save Changes'
                      : 'Create Objective'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl space-y-5 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  HELM by Otomatiks / Help
                </p>
                <h2 className="mt-1 text-xl font-semibold text-ink">
                  How to write Department OKRs
                </h2>
                <p className="mt-1 text-sm text-muted">
                  OKR means Objectives and Key Results.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="rounded-lg border border-line px-3 py-2 text-sm"
              >
                Close
              </button>
            </div>

            <section className="rounded-xl bg-paper p-4">
              <h3 className="text-sm font-semibold text-ink">
                1. Write one clear Objective
              </h3>
              <p className="mt-2 text-sm leading-6 text-muted">
                Describe the important outcome your department wants to
                achieve. Keep it clear, ambitious and focused.
              </p>
            </section>

            <section className="rounded-xl bg-paper p-4">
              <h3 className="text-sm font-semibold text-ink">
                2. Add three Key Results
              </h3>
              <p className="mt-2 text-sm leading-6 text-muted">
                Key Results are measurable outcomes that demonstrate whether
                the Objective has been achieved. They should describe results,
                not just tasks or intentions.
              </p>
            </section>

            <section className="rounded-xl bg-paper p-4">
              <h3 className="text-sm font-semibold text-ink">
                3. Align with a Company Objective
              </h3>
              <p className="mt-2 text-sm leading-6 text-muted">
                Every Department Objective must contribute to an existing
                Company Objective.
              </p>
            </section>

            <section className="rounded-xl bg-paper p-4">
              <h3 className="text-sm font-semibold text-ink">
                4. Keep it focused
              </h3>
              <p className="mt-2 text-sm leading-6 text-muted">
                Use specific, realistic wording. Avoid combining unrelated
                priorities into one Objective.
              </p>
            </section>

            <div className="rounded-xl border border-line p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">
                Example
              </p>
              <p className="mt-3 text-sm font-semibold text-ink">
                Company Objective
              </p>
              <p className="mt-1 text-sm text-muted">
                Increase Otomatiks’ presence in schools.
              </p>
              <p className="mt-3 text-sm font-semibold text-ink">
                Department: Sales
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">
                Objective
              </p>
              <p className="mt-1 text-sm text-muted">
                Build a stronger school partnership pipeline.
              </p>

              <div className="mt-4 space-y-3">
                {[
                  'Generate 100 qualified school leads.',
                  'Conduct 60 school demonstrations.',
                  'Secure 25 active school partnerships.',
                ].map((example, index) => (
                  <div key={example} className="flex gap-3">
                    <span className="flex h-7 w-9 shrink-0 items-center justify-center rounded-md text-xs font-bold"
                      style={{
                        backgroundColor: `${COLORS[index]}18`,
                        color: COLORS[index],
                      }}
                    >
                      KR{index + 1}
                    </span>
                    <p className="text-sm leading-6 text-ink">{example}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-line p-4">
              <p className="text-sm font-semibold text-ink">Remember</p>
              <p className="mt-1 text-sm leading-6 text-muted">
                The Objective explains what the department wants to achieve.
                KR1, KR2 and KR3 explain how success will be measured.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className={`${buttonPrimary} w-full`}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function DepartmentObjectiveCard({
  objective,
  index,
  canEdit,
  isFounder,
  saving,
  onEdit,
  onDelete,
}: {
  objective: DepartmentObjective
  index: number
  canEdit: boolean
  isFounder: boolean
  saving: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const color = objective.color_hex || COLORS[0]
  const status = normalizeStatus(objective.status)

  const getKr = (number: number) =>
    objective.key_results.find(
      kr => kr.key_result_number === number,
    )

  const recordedCount = ([1, 2, 3] as const).filter(
    number => Boolean(getKr(number)?.title?.trim()),
  ).length

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white">
      <div
        className="h-1.5 w-full"
        style={{ backgroundColor: color }}
      />

      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span
              className="rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide"
              style={{
                backgroundColor: `${color}18`,
                color,
              }}
            >
              {objective.department_name || 'Department'}
            </span>

            <StatusPill status={status} />
          </div>

          <div className="flex flex-wrap gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="rounded-lg border border-line px-3 py-2 text-xs font-semibold hover:bg-paper"
              >
                Edit
              </button>
            )}

            {isFounder && (
              <button
                type="button"
                onClick={onDelete}
                disabled={saving}
                className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                Delete
              </button>
            )}
          </div>
        </div>

        <h3 className="mt-4 text-lg font-semibold leading-7 text-ink">
          {objective.title}
        </h3>

        {objective.description && (
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted">
            {objective.description}
          </p>
        )}

        <div className="mt-5 rounded-lg bg-paper p-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Linked Company Objective
          </p>
          <p className="mt-1 text-sm font-medium text-ink">
            {objective.company_goal_title || 'Company Objective'}
          </p>
        </div>

        <div className="mt-5 flex items-center justify-between border-b border-line pb-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
            Key Results
          </h4>

          <span className="text-xs font-medium tabular-nums text-muted">
            {recordedCount}/3 recorded
          </span>
        </div>

        <div className="divide-y divide-line">
          {([1, 2, 3] as const).map(number => {
            const kr = getKr(number)

            return (
              <div key={number} className="flex gap-3 py-4">
                <span
                  className="flex h-8 w-9 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold"
                  style={{
                    backgroundColor: `${color}18`,
                    color,
                  }}
                >
                  KR{number}
                </span>

                <p
                  className={`pt-1 text-sm leading-6 ${
                    kr?.title ? 'text-ink' : 'text-muted'
                  }`}
                >
                  {kr?.title || 'Key Result not entered yet.'}
                </p>
              </div>
            )
          })}
        </div>

        <div className="mt-2 border-t border-line pt-3">
          <p className="text-[11px] text-muted">
            Created by:{' '}
            <span className="font-medium text-ink">
              {objective.created_by_name || 'Unknown'}
            </span>
          </p>
        </div>
      </div>
    </section>
  )
}
