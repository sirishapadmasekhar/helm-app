
import { supabase } from '@/services/supabase/client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { jsPDF } from 'jspdf'
import { useAuth } from '@/features/auth/AuthProvider'

type ObjectiveStatus = 'active' | 'completed'

interface Objective {
  id: string
  title: string
  description: string | null
  year: number
  sort_order: number
  status: ObjectiveStatus
  color_hex: string
  created_by: string | null
  created_at: string
  created_by_name?: string
}

interface KeyResult {
  id: string
  company_goal_id: string
  key_result_number: number
  title: string
}

interface KeyResultForm {
  key_result_number: 1 | 2 | 3
  title: string
}

const OBJECTIVE_COLORS = [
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

const EMPTY_KRS = (): KeyResultForm[] => [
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
  const safeHex = /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : '#2563EB'

  return [
    parseInt(safeHex.slice(1, 3), 16),
    parseInt(safeHex.slice(3, 5), 16),
    parseInt(safeHex.slice(5, 7), 16),
  ]
}

export function CompanyGoalsPage() {
  const { profile } = useAuth()
  const isFounder = profile?.role === 'founder'

  const db = supabase as any

  const [year, setYear] = useState(2027)
  const [objectives, setObjectives] = useState<Objective[]>([])
  const [keyResults, setKeyResults] = useState<KeyResult[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [showHelp, setShowHelp] = useState(false)

  const [editingObjective, setEditingObjective] =
    useState<Objective | null>(null)

  const [objectiveForm, setObjectiveForm] = useState({
    title: '',
    description: '',
    color_hex: OBJECTIVE_COLORS[0],
    status: 'active' as ObjectiveStatus,
  })

  const [krForms, setKrForms] = useState<KeyResultForm[]>(EMPTY_KRS())

  // Load Objectives, Key Results and creator names.
  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const { data: objectiveRows, error: objectiveError } = await db
        .from('founder_company_goals')
        .select(
          'id, title, description, year, sort_order, status, color_hex, created_by, created_at',
        )
        .eq('year', year)
        .order('sort_order', { ascending: true })

      if (objectiveError) throw objectiveError

      const rows = ((objectiveRows ?? []) as Objective[]).map(objective => ({
        ...objective,
        status: normalizeStatus(objective.status),
      }))

      const objectiveIds = rows.map(objective => objective.id)

      let krRows: KeyResult[] = []

      if (objectiveIds.length > 0) {
        const { data, error: krError } = await db
          .from('founder_company_key_results')
          .select('id, company_goal_id, key_result_number, title')
          .in('company_goal_id', objectiveIds)
          .order('key_result_number', { ascending: true })

        if (krError) throw krError

        krRows = (data ?? []) as KeyResult[]
      }

      const creatorIds = [
        ...new Set(
          rows
            .map(objective => objective.created_by)
            .filter((id): id is string => Boolean(id)),
        ),
      ]

      let creatorMap: Record<string, string> = {}

      if (creatorIds.length > 0) {
        const { data: creators, error: creatorError } = await db
          .from('founder_profiles')
          .select('id, full_name')
          .in('id', creatorIds)

        if (creatorError) throw creatorError

        creatorMap = Object.fromEntries(
          (creators ?? []).map(
            (creator: { id: string; full_name: string | null }) => [
              creator.id,
              creator.full_name || 'HELM User',
            ],
          ),
        )
      }

      const enrichedObjectives = rows.map(objective => ({
        ...objective,
        created_by_name: objective.created_by
          ? creatorMap[objective.created_by] || 'HELM User'
          : 'Unknown',
      }))

      setObjectives(enrichedObjectives)
      setKeyResults(krRows)
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load OKRs.'))
    } finally {
      setLoading(false)
    }
  }, [year])

  useEffect(() => {
    void loadData()
  }, [loadData])

  // Both Active and Completed Objectives count towards the annual limit.
  const totalObjectives = objectives.length

  const activeObjectives = useMemo(
    () => objectives.filter(objective => objective.status === 'active'),
    [objectives],
  )

  const completedObjectives = useMemo(
    () => objectives.filter(objective => objective.status === 'completed'),
    [objectives],
  )

  const activeKeyResultsCount = useMemo(() => {
    return keyResults.filter(kr =>
      activeObjectives.some(
        objective => objective.id === kr.company_goal_id,
      ),
    ).length
  }, [keyResults, activeObjectives])

  const getObjectiveKrs = (objectiveId: string) =>
    ([1, 2, 3] as const).map(number =>
      keyResults.find(
        kr =>
          kr.company_goal_id === objectiveId &&
          kr.key_result_number === number,
      ),
    )

  const openNewObjective = () => {
    setEditingObjective(null)

    setObjectiveForm({
      title: '',
      description: '',
      color_hex: OBJECTIVE_COLORS[0],
      status: 'active',
    })

    setKrForms(EMPTY_KRS())
    setError('')
    setNotice('')
    setShowForm(true)
  }

  const openEditObjective = (objective: Objective) => {
    setEditingObjective(objective)

    setObjectiveForm({
      title: objective.title,
      description: objective.description ?? '',
      color_hex: objective.color_hex || OBJECTIVE_COLORS[0],
      status: normalizeStatus(objective.status),
    })

    const existing = getObjectiveKrs(objective.id)

    setKrForms(
      ([1, 2, 3] as const).map(number => ({
        key_result_number: number,
        title: existing[number - 1]?.title ?? '',
      })),
    )

    setError('')
    setNotice('')
    setShowForm(true)
  }

  const updateKr = (index: number, value: string) => {
    setKrForms(previous =>
      previous.map((kr, i) =>
        i === index ? { ...kr, title: value } : kr,
      ),
    )
  }

  const validateForm = () => {
    if (!objectiveForm.title.trim()) {
      return 'Please enter an Objective.'
    }

    if (objectiveForm.title.trim().length < 5) {
      return 'Please write a more descriptive Objective.'
    }

    for (const kr of krForms) {
      if (!kr.title.trim()) {
        return `Please enter KR${kr.key_result_number}.`
      }

      if (kr.title.trim().length < 5) {
        return `Please provide a more descriptive KR${kr.key_result_number}.`
      }
    }

    return ''
  }

  const handleSaveObjective = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    if (!isFounder || !profile?.id) return

    const validationError = validateForm()

    if (validationError) {
      setError(validationError)
      return
    }

    if (!editingObjective && totalObjectives >= 3) {
      setError(
        'You can create a maximum of three Objectives per year.',
      )
      return
    }

    setSaving(true)
    setError('')
    setNotice('')

    try {
      const objectivePayload = {
        title: objectiveForm.title.trim(),
        description: objectiveForm.description.trim() || null,
        color_hex: objectiveForm.color_hex,
        year,
        sort_order:
          editingObjective?.sort_order ??
          totalObjectives + 1,
        status: objectiveForm.status,
        created_by: editingObjective?.created_by ?? profile.id,
      }

      let objectiveId = editingObjective?.id

      if (editingObjective) {
        const { error: updateError } = await db
          .from('founder_company_goals')
          .update(objectivePayload)
          .eq('id', editingObjective.id)

        if (updateError) throw updateError
      } else {
        const { data, error: insertError } = await db
          .from('founder_company_goals')
          .insert(objectivePayload)
          .select('id')
          .single()

        if (insertError) throw insertError

        objectiveId = data.id
      }

      if (!objectiveId) {
        throw new Error('Could not determine the Objective ID.')
      }

      const krPayload = krForms.map(kr => ({
        company_goal_id: objectiveId,
        key_result_number: kr.key_result_number,
        title: kr.title.trim(),
      }))

      const { error: krError } = await db
        .from('founder_company_key_results')
        .upsert(krPayload, {
          onConflict: 'company_goal_id,key_result_number',
        })

      if (krError) throw krError

      setShowForm(false)

      setNotice(
        editingObjective
          ? 'Objective and Key Results updated successfully.'
          : 'Objective and Key Results created successfully.',
      )

      await loadData()
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save the Objective.'))
    } finally {
      setSaving(false)
    }
  }

  // Permanently delete an Objective and its Key Results.
  const handleDeleteObjective = async (objective: Objective) => {
    if (!isFounder) return

    const confirmed = window.confirm(
      `Permanently delete "${objective.title}" and all its Key Results? This action cannot be undone.`,
    )

    if (!confirmed) return

    setError('')
    setNotice('')

    try {
      const { error: deleteError } = await db
        .from('founder_company_goals')
        .delete()
        .eq('id', objective.id)

      if (deleteError) throw deleteError

      setNotice('Objective and its Key Results deleted successfully.')
      await loadData()
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to delete the Objective.'))
    }
  }

  // Download a PDF for the selected year.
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
    pdf.text('HELM by Otomatiks| FOUNDER EXECUTIVE MANAGEMENT', margin, y)

    y += 10

    pdf.setFontSize(21)
    pdf.setTextColor(25, 25, 25)
    pdf.text('Objectives & Key Results', margin, y)

    y += 8

    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(10)
    pdf.setTextColor(100, 100, 100)
    pdf.text(`Company OKRs: ${year}`, margin, y)

    y += 7

    pdf.setDrawColor(225, 225, 225)
    pdf.line(margin, y, pageWidth - margin, y)

    y += 10

    if (!objectives.length) {
      pdf.setFontSize(11)
      pdf.setTextColor(90, 90, 90)
      pdf.text(`No Objectives have been created for ${year}.`, margin, y)
    }

    objectives.forEach((objective, index) => {
      const krs = getObjectiveKrs(objective.id)
      const [red, green, blue] = hexToRgb(objective.color_hex)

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
        STATUS_LABELS[objective.status],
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

      pdf.setFont('helvetica', 'italic')
      pdf.setFontSize(8)
      pdf.setTextColor(120, 120, 120)
      pdf.text(
        `Created by: ${objective.created_by_name || 'Unknown'}`,
        margin + 7,
        y,
      )

      y += 8

      krs.forEach((kr, krIndex) => {
        const krTitle = kr?.title || 'Not entered'
        const krText = `KR${krIndex + 1}: ${krTitle}`

        const lines = pdf.splitTextToSize(
          krText,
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

      pdf.text(`HELM by Otomatiks| Company OKRs ${year}`, margin, pageHeight - 9)
      pdf.text(
        `Page ${page} of ${pageCount}`,
        pageWidth - margin,
        pageHeight - 9,
        { align: 'right' },
      )
    }

    pdf.save(`HELM-Company-OKRs-${year}.pdf`)
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 pb-12 pt-20 sm:px-6 sm:pt-24 lg:px-8 lg:pt-28">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
            HELM by Otomatiks / Strategy
          </p>

          <h1 className="mt-4 font-display text-3xl font-semibold text-ink">
            Objectives & Key Results
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            Define the company's strategic priorities and measurable outcomes.
            Defined by Founder Sathish Suresh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={year}
            onChange={event => setYear(Number(event.target.value))}
            className="rounded-lg border border-line bg-white px-3 py-2.5 text-sm"
            aria-label="Select OKR year"
          >
            {[2027, 2028, 2029, 2030, 2031].map(value => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowHelp(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2.5 text-sm font-medium hover:bg-paper"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full border border-current text-xs font-bold">
              ?
            </span>
            How to write OKRs
          </button>

          <button
            type="button"
            onClick={downloadPDF}
            disabled={objectives.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <DownloadIcon />
            Download PDF
          </button>
        </div>
      </header>

      {/* Alerts */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
        >
          {notice}
        </div>
      )}

      {/* Summary cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <MetricCard
          label="Active Objectives"
          value={`${activeObjectives.length} / 3`}
          description="Objectives currently marked Active"
        />

        <MetricCard
          label="Completed Objectives"
          value={String(completedObjectives.length)}
          description="Objectives marked Completed"
        />

        <MetricCard
          label="Active Key Results"
          value={`${activeKeyResultsCount} / 9`}
          description="Key Results under Active Objectives"
        />
      </section>

      {/* Objective cards */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">
              Company Objectives
            </h2>

            <p className="mt-1 text-sm text-muted">
              Strategic priorities and their three Key Results for {year}.
            </p>
          </div>

          {isFounder && (
            <button
              type="button"
              onClick={openNewObjective}
              disabled={totalObjectives >= 3}
              className="rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              + Add Objective
            </button>
          )}
        </div>

        {isFounder && totalObjectives >= 3 && (
          <p className="rounded-lg bg-paper p-3 text-xs text-muted">
            You have reached the limit of three Objectives for {year}.
            Delete an Objective before creating another.
          </p>
        )}

        {loading ? (
          <div className="rounded-xl border border-line bg-white p-12 text-center text-sm text-muted">
            Loading Objectives...
          </div>
        ) : objectives.length > 0 ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {objectives.map((objective, index) => (
              <ObjectiveCard
                key={objective.id}
                objective={objective}
                index={index}
                keyResults={getObjectiveKrs(objective.id)}
                isFounder={isFounder}
                onEdit={() => openEditObjective(objective)}
                onDelete={() => void handleDeleteObjective(objective)}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title={`No Objectives for ${year}`}
            description={
              isFounder
                ? 'Create your first Objective and define its three Key Results.'
                : 'The Founder has not created any Objectives for this year yet.'
            }
            action={
              isFounder ? (
                <button
                  type="button"
                  onClick={openNewObjective}
                  className="mt-4 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Create first Objective
                </button>
              ) : undefined
            }
          />
        )}
      </section>

      {/* Objective editor */}
      {showForm && isFounder && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <form
            onSubmit={handleSaveObjective}
            className="max-h-[94vh] w-full max-w-2xl space-y-6 overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {year} / OKR Framework
                </p>

                <h2 className="mt-1 text-xl font-semibold">
                  {editingObjective ? 'Edit Objective' : 'Create Objective'}
                </h2>

                <p className="mt-1 text-sm text-muted">
                  Define one clear priority and three measurable results.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-line px-3 py-2 text-sm hover:bg-paper"
              >
                Close
              </button>
            </div>

            <section className="space-y-3">
              <div>
                <label className="text-sm font-semibold">
                  Objective *
                </label>

                <p className="mt-1 text-xs leading-5 text-muted">
                  What meaningful change should the company achieve?
                  Keep it clear, ambitious and easy to understand.
                </p>
              </div>

              <textarea
                required
                minLength={5}
                maxLength={250}
                rows={2}
                value={objectiveForm.title}
                onChange={event =>
                  setObjectiveForm(previous => ({
                    ...previous,
                    title: event.target.value,
                  }))
                }
                className="w-full rounded-lg border border-line px-3 py-3 text-sm leading-6 outline-none focus:border-ink"
                placeholder="Example: Become a leading provider of practical AI and robotics education."
              />

              <label className="block space-y-1.5">
                <span className="text-sm font-medium">
                  Objective description
                </span>

                <textarea
                  rows={2}
                  maxLength={1000}
                  value={objectiveForm.description}
                  onChange={event =>
                    setObjectiveForm(previous => ({
                      ...previous,
                      description: event.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-line px-3 py-3 text-sm outline-none focus:border-ink"
                  placeholder="Add context about why this Objective matters."
                />
              </label>
            </section>

            <section className="space-y-3">
              <div>
                <p className="text-sm font-semibold">Objective colour</p>

                <p className="mt-1 text-xs text-muted">
                  Choose a colour to distinguish this Objective across HELM.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                {OBJECTIVE_COLORS.map(color => (
                  <button
                    key={color}
                    type="button"
                    onClick={() =>
                      setObjectiveForm(previous => ({
                        ...previous,
                        color_hex: color,
                      }))
                    }
                    aria-label={`Select colour ${color}`}
                    aria-pressed={objectiveForm.color_hex === color}
                    className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                      objectiveForm.color_hex === color
                        ? 'ring-2 ring-ink ring-offset-2'
                        : 'hover:scale-110'
                    }`}
                    style={{ backgroundColor: color }}
                  >
                    {objectiveForm.color_hex === color && (
                      <span className="text-sm font-bold text-white">✓</span>
                    )}
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold">
                  Key Results *
                </h3>

                <p className="mt-1 text-xs leading-5 text-muted">
                  Add exactly three measurable outcomes. Each Key Result
                  should describe a result that can be verified.
                </p>
              </div>

              {krForms.map((kr, index) => (
                <div
                  key={kr.key_result_number}
                  className="space-y-3 rounded-xl border border-line p-4 sm:p-5"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-9 w-11 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                      style={{
                        backgroundColor: `${objectiveForm.color_hex}18`,
                        color: objectiveForm.color_hex,
                      }}
                    >
                      KR{kr.key_result_number}
                    </span>

                    <div>
                      <p className="text-sm font-semibold">
                        Key Result {kr.key_result_number}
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
                    value={kr.title}
                    onChange={event => updateKr(index, event.target.value)}
                    className="w-full rounded-lg border border-line px-3 py-3 text-sm leading-6 outline-none focus:border-ink"
                    placeholder={
                      index === 0
                        ? 'Example: Increase active school partnerships from 40 to 100.'
                        : index === 1
                          ? 'Example: Train and certify 200 educators in AI and robotics.'
                          : 'Example: Achieve 90% student project completion across active programmes.'
                    }
                  />
                </div>
              ))}
            </section>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Status</span>

              <select
                value={objectiveForm.status}
                onChange={event =>
                  setObjectiveForm(previous => ({
                    ...previous,
                    status: event.target.value as ObjectiveStatus,
                  }))
                }
                className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm"
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
              </select>
            </label>

            <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-line px-4 py-2.5 text-sm font-medium"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : editingObjective
                    ? 'Save changes'
                    : 'Create Objective'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* OKR help guide */}
      {showHelp && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl space-y-5 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  HELM by Otomatiks / Help
                </p>

                <h2 className="mt-1 text-xl font-semibold">
                  How to write good OKRs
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
              <h3 className="text-sm font-semibold">
                1. Objective: Where do we want to go?
              </h3>

              <p className="mt-2 text-sm leading-6 text-muted">
                An Objective describes an important goal or meaningful change.
                It should be clear, ambitious and easy for everyone to understand.
              </p>

              <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted">
                Example
              </p>

              <p className="mt-1 text-sm font-semibold">
                Become a leading provider of practical AI and robotics education.
              </p>
            </section>

            <section className="rounded-xl bg-paper p-4">
              <h3 className="text-sm font-semibold">
                2. Key Results: How will we know we succeeded?
              </h3>

              <p className="mt-2 text-sm leading-6 text-muted">
                Key Results are measurable outcomes that prove whether the
                Objective has been achieved. They should describe results,
                not just tasks or intentions.
              </p>

              <div className="mt-4 space-y-3">
                {[
                  'Increase active school partnerships from 40 to 100.',
                  'Train and certify 200 educators in AI and robotics.',
                  'Achieve 90% student project completion across active programmes.',
                ].map((example, index) => (
                  <div key={example} className="flex gap-3">
                    <span
                      className="flex h-7 w-9 shrink-0 items-center justify-center rounded-md text-xs font-bold"
                      style={{
                        backgroundColor: `${OBJECTIVE_COLORS[index]}18`,
                        color: OBJECTIVE_COLORS[index],
                      }}
                    >
                      KR{index + 1}
                    </span>

                    <p className="text-sm leading-6">{example}</p>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h3 className="text-sm font-semibold">
                3. What makes a good Key Result?
              </h3>

              <ul className="mt-2 space-y-2 text-sm leading-6 text-muted">
                <li>• It describes a result, not an activity.</li>
                <li>• It includes a quantity, percentage, milestone or verifiable outcome.</li>
                <li>• It is specific enough to evaluate objectively.</li>
                <li>• All three Key Results should contribute to the same Objective.</li>
              </ul>
            </section>

            <div className="rounded-xl border border-line p-4">
              <p className="text-sm font-semibold">Remember</p>

              <p className="mt-1 text-sm leading-6 text-muted">
                The Objective explains what we want to achieve.
                KR1, KR2 and KR3 explain how we will measure whether we achieved it.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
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
      <p className="text-xs leading-5 text-muted sm:text-sm">
        {label}
      </p>

      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
        {value}
      </p>

      <p className="mt-1 text-[10px] leading-4 text-muted sm:text-xs">
        {description}
      </p>
    </div>
  )
}

function ObjectiveCard({
  objective,
  index,
  keyResults,
  isFounder,
  onEdit,
  onDelete,
}: {
  objective: Objective
  index: number
  keyResults: (KeyResult | undefined)[]
  isFounder: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const recordedCount = keyResults.filter(Boolean).length
  const status = normalizeStatus(objective.status)

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white">
      <div
        className="h-1.5 w-full"
        style={{ backgroundColor: objective.color_hex }}
      />

      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span
              className="rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide"
              style={{
                backgroundColor: `${objective.color_hex}18`,
                color: objective.color_hex,
              }}
            >
              Objective {index + 1}
            </span>

            <span
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${STATUS_STYLES[status]}`}
            >
              {STATUS_LABELS[status]}
            </span>
          </div>

          {isFounder && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onEdit}
                className="rounded-lg border border-line px-3 py-2 text-xs font-semibold hover:bg-paper"
              >
                Edit
              </button>

              <button
                type="button"
                onClick={onDelete}
                className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                Delete
              </button>
            </div>
          )}
        </div>

        <h3 className="mt-4 text-lg font-semibold leading-7">
          {objective.title}
        </h3>

        {objective.description && (
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted">
            {objective.description}
          </p>
        )}

        <div className="mt-5 flex items-center justify-between border-b border-line pb-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
            Key Results
          </h4>

          <span className="text-xs font-medium tabular-nums text-muted">
            {recordedCount}/3 recorded
          </span>
        </div>

        <div className="divide-y divide-line">
          {[1, 2, 3].map(number => {
            const kr = keyResults[number - 1]

            return (
              <div key={number} className="flex gap-3 py-4">
                <span
                  className="flex h-8 w-9 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold"
                  style={{
                    backgroundColor: `${objective.color_hex}18`,
                    color: objective.color_hex,
                  }}
                >
                  KR{number}
                </span>

                <p
                  className={`pt-1 text-sm leading-6 ${
                    kr ? 'text-ink' : 'text-muted'
                  }`}
                >
                  {kr?.title || 'Key Result not entered yet.'}
                </p>
              </div>
            )
          })}
        </div>

        <p className="mt-2 text-[11px] text-muted">
          Created by: {objective.created_by_name || 'Unknown'}
        </p>
      </div>
    </section>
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

      <h3 className="mt-4 text-sm font-semibold">
        {title}
      </h3>

      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
        {description}
      </p>

      {action}
    </div>
  )
}

function DownloadIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-4 w-4"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v3h16v-3"
      />
    </svg>
  )
}
