import { useCallback, useEffect, useMemo, useState } from 'react'
import { jsPDF } from 'jspdf'
import { supabase } from '@/services/supabase/client'

type Row = Record<string, any>
type Tab = 'company' | 'department' | 'employee'

const db = supabase as any

const COLORS = {
  red: '#E84B42',
  dark: '#171717',
  blue: '#3B82F6',
  green: '#16A34A',
  yellow: '#EAB308',
  purple: '#8B5CF6',
  slate: '#64748B',
  light: '#E5E7EB',
}

const today = new Date()

const dateValue = (date: Date) => {
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10)
}

const initialFrom = dateValue(new Date(today.getFullYear(), 0, 1))
const initialTo = dateValue(today)

const safeNumber = (value: unknown) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

const clamp = (value: number, min = 0, max = 100) =>
  Math.min(max, Math.max(min, value))

const formatPercent = (value: number) => `${Math.round(value)}%`

const inDateRange = (
  value: string | null | undefined,
  from: string,
  to: string,
) => {
  if (!value) return false
  const date = value.slice(0, 10)
  return date >= from && date <= to
}

const isCompleted = (row: Row) =>
  ['completed', 'achieved'].includes(
    String(row.status ?? '').toLowerCase(),
  )

const statusProgress = (row: Row) => (isCompleted(row) ? 100 : 0)

const average = (values: number[]) =>
  values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : 0

const getInitials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')

function getIndividualObjectiveProgress(
  objective: Row,
  keyResults: Row[],
) {
  const linked = keyResults.filter(
    (kr) => kr.individual_objective_id === objective.id,
  )

  const measurable = linked.filter(
    (kr) => safeNumber(kr.target_value) > 0,
  )

  if (measurable.length) {
    return average(
      measurable.map((kr) =>
        clamp(
          (safeNumber(kr.actual_value) /
            safeNumber(kr.target_value)) *
            100,
        ),
      ),
    )
  }

  return statusProgress(objective)
}

function getObjectiveProgress(
  objective: Row,
  keyResults: Row[],
  keyResultForeignKey: string,
) {
  const linked = keyResults.filter(
    (kr) => kr[keyResultForeignKey] === objective.id,
  )

  // Department and company KRs do not have confirmed numeric targets.
  // Their completion is therefore based on objective status.
  return statusProgress(objective)
}

function StatCard({
  label,
  value,
  description,
  icon,
}: {
  label: string
  value: string | number
  description: string
  icon: string
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{label}</p>
          <p className="mt-2 truncate text-2xl font-bold tracking-tight text-ink">
            {value}
          </p>
          <p className="mt-1 text-xs text-muted">{description}</p>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-lg">
          {icon}
        </div>
      </div>
    </div>
  )
}

function MonthlyLeaderboardModal({
  open,
  onClose,
  monthLabel,
  leaderboard,
  isAnnouncementDay,
}: {
  open: boolean
  onClose: () => void
  monthLabel: string
  leaderboard: { id: string; name: string; count: number }[]
  isAnnouncementDay: boolean
}) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="monthly-leaderboard-title"
        className="max-h-[85vh] w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-red-600">
              Monthly milestone leaderboard
            </p>
            <h2 id="monthly-leaderboard-title" className="mt-1 text-xl font-bold text-ink">
              {monthLabel}
            </h2>
            <p className="mt-1 text-xs text-muted">
              Ranked by approved milestones achieved this month.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboard"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-lg text-muted transition hover:bg-gray-50 hover:text-ink"
          >
            ×
          </button>
        </div>

        <div className="max-h-[55vh] space-y-2 overflow-y-auto p-5">
          {leaderboard.length ? (
            leaderboard.map((employee, index) => {
              const rank = leaderboard.findIndex(
                (entry) => entry.count === employee.count,
              ) + 1

              return (
                <div
                  key={employee.id}
                  className={`flex items-center gap-3 rounded-xl border p-3 ${
                    index === 0 && employee.count > 0
                      ? 'border-amber-200 bg-amber-50/70'
                      : 'border-line bg-white'
                  }`}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-bold text-ink">
                    #{rank}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {employee.name}
                    </p>
                    {index === 0 && employee.count > 0 && (
                      <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                        Current leader
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-lg font-bold tabular-nums text-ink">
                      {employee.count}
                    </p>
                    <p className="text-[10px] text-muted">
                      {employee.count === 1 ? 'milestone' : 'milestones'}
                    </p>
                  </div>
                </div>
              )
            })
          ) : (
            <div className="rounded-xl bg-gray-50 px-4 py-8 text-center text-sm text-muted">
              No active employees are available.
            </div>
          )}
        </div>

        <div className="border-t border-line bg-gray-50/70 p-4">
          <p className="text-xs leading-5 text-muted">
            {isAnnouncementDay
              ? 'Today is the final day of the month. The employee leading the approved-milestone leaderboard is the monthly winner.'
              : 'The leaderboard updates as milestones are approved. The winner will remain unannounced until the final day of the month.'}
          </p>
        </div>
      </section>
    </div>
  )
}

function SectionHeading({
  title,
  description,
}: {
  title: string
  description?: string
}) {
  return (
    <div className="mb-4">
      <h2 className="text-base font-bold text-ink">{title}</h2>
      {description && (
        <p className="mt-1 text-xs text-muted">{description}</p>
      )}
    </div>
  )
}

function ChartCard({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <section className="report-chart min-w-0 rounded-2xl border border-line bg-white p-4 shadow-sm">
      <div className="mb-4">
        <h3 className="text-sm font-bold text-ink">{title}</h3>
        {description && (
          <p className="mt-1 text-xs text-muted">{description}</p>
        )}
      </div>
      {children}
    </section>
  )
}

function EmptyChart({ message = 'No data available for this selection.' }) {
  return (
    <div className="flex min-h-[190px] items-center justify-center rounded-xl bg-gray-50 px-4 text-center text-xs text-muted">
      {message}
    </div>
  )
}

function DonutChart({
  value,
  label = 'Completed',
}: {
  value: number
  label?: string
}) {
  const percentage = clamp(value)
  const radius = 62
  const circumference = 2 * Math.PI * radius
  const dash = (percentage / 100) * circumference

  return (
    <div className="flex min-h-[190px] items-center justify-center gap-8">
      <svg viewBox="0 0 160 160" className="h-40 w-40">
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="#E5E7EB"
          strokeWidth="15"
        />
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke={COLORS.red}
          strokeWidth="15"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
          transform="rotate(-90 80 80)"
        />
        <text
          x="80"
          y="76"
          textAnchor="middle"
          className="fill-gray-900"
          fontSize="25"
          fontWeight="700"
        >
          {Math.round(percentage)}%
        </text>
        <text
          x="80"
          y="96"
          textAnchor="middle"
          className="fill-gray-500"
          fontSize="9"
        >
          {label}
        </text>
      </svg>
    </div>
  )
}

function BarChart({
  data,
  height = 220,
}: {
  data: { label: string; value: number; color?: string }[]
  height?: number
}) {
  if (!data.length) return <EmptyChart />

  const max = Math.max(100, ...data.map((item) => item.value))

  return (
    <div className="space-y-4" style={{ minHeight: height }}>
      {data.map((item, index) => (
        <div key={`${item.label}-${index}`}>
          <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
            <span className="truncate font-medium text-ink">
              {item.label}
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-muted">
              {formatPercent(item.value)}
            </span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${clamp((item.value / max) * 100)}%`,
                backgroundColor: item.color ?? COLORS.red,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

function StackedBarChart({
  data,
}: {
  data: {
    label: string
    department: number
    individual: number
  }[]
}) {
  if (!data.length) return <EmptyChart />

  return (
    <div className="space-y-4">
      {data.map((item) => {
        const total = item.department + item.individual
        const departmentWidth = total
          ? (item.department / total) * 100
          : 0
        const individualWidth = total
          ? (item.individual / total) * 100
          : 0

        return (
          <div key={item.label}>
            <div className="mb-1.5 flex justify-between gap-3 text-xs">
              <span className="truncate font-medium text-ink">
                {item.label}
              </span>
              <span className="text-muted">
                {total} contributions
              </span>
            </div>
            <div className="flex h-4 overflow-hidden rounded-full bg-gray-100">
              <div
                style={{
                  width: `${departmentWidth}%`,
                  backgroundColor: COLORS.blue,
                }}
              />
              <div
                style={{
                  width: `${individualWidth}%`,
                  backgroundColor: COLORS.red,
                }}
              />
            </div>
          </div>
        )
      })}
      <div className="flex flex-wrap gap-4 pt-2 text-xs text-muted">
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
          Department contributions
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-red-500" />
          Individual contributions
        </span>
      </div>
    </div>
  )
}

function LineChart({
  data,
}: {
  data: { label: string; value: number }[]
}) {
  if (!data.length) return <EmptyChart />

  const width = 620
  const height = 220
  const padding = 32
  const max = Math.max(100, ...data.map((item) => item.value))
  const x = (index: number) =>
    padding +
    (index / Math.max(1, data.length - 1)) *
      (width - padding * 2)
  const y = (value: number) =>
    height - padding - (value / max) * (height - padding * 2)

  const points = data
    .map((item, index) => `${x(index)},${y(item.value)}`)
    .join(' ')

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto min-w-[420px] w-full"
      >
        {[0, 25, 50, 75, 100].map((tick) => (
          <g key={tick}>
            <line
              x1={padding}
              x2={width - padding}
              y1={y(tick)}
              y2={y(tick)}
              stroke="#E5E7EB"
              strokeDasharray="4 4"
            />
            <text
              x="4"
              y={y(tick) + 4}
              fill="#9CA3AF"
              fontSize="10"
            >
              {tick}%
            </text>
          </g>
        ))}
        <polyline
          points={points}
          fill="none"
          stroke={COLORS.red}
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {data.map((item, index) => (
          <g key={`${item.label}-${index}`}>
            <circle
              cx={x(index)}
              cy={y(item.value)}
              r="4"
              fill={COLORS.red}
            />
            <text
              x={x(index)}
              y={height - 8}
              textAnchor="middle"
              fill="#6B7280"
              fontSize="10"
            >
              {item.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}

function Heatmap({
  data,
}: {
  data: { date: string; count: number }[]
}) {
  const byDate = new Map(data.map((item) => [item.date, item.count]))
  const days = 182
  const start = new Date()
  start.setDate(start.getDate() - days + 1)

  const cells = Array.from({ length: days }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    const key = dateValue(date)
    return { date: key, count: byDate.get(key) ?? 0 }
  })

  const max = Math.max(1, ...cells.map((cell) => cell.count))

  const shade = (count: number) => {
    if (!count) return '#F3F4F6'
    const level = count / max
    if (level <= 0.25) return '#DCFCE7'
    if (level <= 0.5) return '#86EFAC'
    if (level <= 0.75) return '#4ADE80'
    return '#15803D'
  }

  return (
    <div>
      <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-2">
        {cells.map((cell) => (
          <div
            key={cell.date}
            title={`${cell.date}: ${cell.count} activities`}
            className="h-3 w-3 rounded-[3px]"
            style={{ backgroundColor: shade(cell.count) }}
          />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between text-[10px] text-muted">
        <span>Less activity</span>
        <div className="flex items-center gap-1">
          {['#F3F4F6', '#DCFCE7', '#86EFAC', '#4ADE80', '#15803D'].map(
            (color) => (
              <span
                key={color}
                className="h-3 w-3 rounded-[3px]"
                style={{ backgroundColor: color }}
              />
            ),
          )}
        </div>
        <span>More activity</span>
      </div>
    </div>
  )
}

function CalendarHeatmap({
  data,
}: {
  data: { date: string; count: number }[]
}) {
  const byDate = new Map(data.map((item) => [item.date, item.count]))
  const year = new Date().getFullYear()
  const first = new Date(year, 0, 1)
  const last = new Date(year, 11, 31)
  const days: { date: string; count: number }[] = []

  for (
    const date = new Date(first);
    date <= last;
    date.setDate(date.getDate() + 1)
  ) {
    const key = dateValue(date)
    days.push({ date: key, count: byDate.get(key) ?? 0 })
  }

  const max = Math.max(1, ...days.map((item) => item.count))

  const colorFor = (count: number) => {
    if (!count) return '#F3F4F6'
    if (count / max < 0.25) return '#DCFCE7'
    if (count / max < 0.5) return '#86EFAC'
    if (count / max < 0.75) return '#4ADE80'
    return '#15803D'
  }

  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[680px] grid-flow-col grid-rows-7 gap-1">
        {days.map((day) => {
          const formattedDate = new Date(`${day.date}T00:00:00`).toLocaleDateString(
            'en-IN',
            { day: 'numeric', month: 'long', year: 'numeric' },
          )
          const tooltip = day.count > 0
            ? `${formattedDate} · ${day.count} ${day.count === 1 ? 'task' : 'tasks'} completed`
            : undefined

          return (
            <div
              key={day.date}
              title={tooltip}
              aria-label={tooltip}
              className={`h-3 w-3 rounded-[3px] ${day.count > 0 ? 'cursor-pointer' : ''}`}
              style={{ backgroundColor: colorFor(day.count) }}
            />
          )
        })}
      </div>
      <div className="mt-3 flex items-center justify-between text-[10px] text-muted">
        <span>Less</span>
        <div className="flex gap-1">
          {['#F3F4F6', '#DCFCE7', '#86EFAC', '#4ADE80', '#15803D'].map(
            (color) => (
              <span
                key={color}
                className="h-3 w-3 rounded-[3px]"
                style={{ backgroundColor: color }}
              />
            ),
          )}
        </div>
        <span>More</span>
      </div>
    </div>
  )
}

function GaugeChart({ value }: { value: number }) {
  const percentage = clamp(value)
  const radius = 70
  const circumference = Math.PI * radius
  const dash = (percentage / 100) * circumference

  return (
    <div className="flex min-h-[170px] items-center justify-center">
      <svg viewBox="0 0 180 115" className="w-full max-w-[280px]">
        <path
          d="M 20 95 A 70 70 0 0 1 160 95"
          fill="none"
          stroke="#E5E7EB"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 20 95 A 70 70 0 0 1 160 95"
          fill="none"
          stroke={COLORS.red}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
        />
        <text
          x="90"
          y="78"
          textAnchor="middle"
          fontSize="26"
          fontWeight="700"
          fill="#171717"
        >
          {Math.round(percentage)}%
        </text>
        <text
          x="90"
          y="98"
          textAnchor="middle"
          fontSize="9"
          fill="#6B7280"
        >
          Overall completion
        </text>
      </svg>
    </div>
  )
}

function RadarChart({
  values,
}: {
  values: { label: string; value: number }[]
}) {
  if (!values.length) return <EmptyChart />

  const count = values.length
  const center = 110
  const radius = 78

  const point = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2
    const distance = (clamp(value) / 100) * radius
    return {
      x: center + Math.cos(angle) * distance,
      y: center + Math.sin(angle) * distance,
    }
  }

  const polygon = values
    .map((item, index) => {
      const p = point(index, item.value)
      return `${p.x},${p.y}`
    })
    .join(' ')

  return (
    <div className="flex justify-center overflow-hidden">
      <svg viewBox="0 0 220 220" className="w-full max-w-[280px]">
        {[25, 50, 75, 100].map((level) => (
          <circle
            key={level}
            cx={center}
            cy={center}
            r={(radius * level) / 100}
            fill="none"
            stroke="#E5E7EB"
          />
        ))}
        {values.map((item, index) => {
          const outer = point(index, 100)
          const label = point(index, 116)
          return (
            <g key={item.label}>
              <line
                x1={center}
                y1={center}
                x2={outer.x}
                y2={outer.y}
                stroke="#D1D5DB"
              />
              <text
                x={label.x}
                y={label.y}
                fontSize="8"
                fill="#6B7280"
                textAnchor="middle"
              >
                {item.label.slice(0, 15)}
              </text>
            </g>
          )
        })}
        <polygon
          points={polygon}
          fill="#E84B42"
          fillOpacity="0.18"
          stroke="#E84B42"
          strokeWidth="2"
        />
      </svg>
    </div>
  )
}

function WaterfallChart({
  data,
}: {
  data: { label: string; value: number }[]
}) {
  if (!data.length) return <EmptyChart />

  const max = Math.max(1, ...data.map((item) => item.value))

  return (
    <div className="space-y-3">
      {data.map((item, index) => (
        <div key={`${item.label}-${index}`}>
          <div className="mb-1 flex justify-between gap-3 text-xs">
            <span className="truncate text-ink">{item.label}</span>
            <span className="font-semibold tabular-nums text-muted">
              {item.value}
            </span>
          </div>
          <div className="h-5 rounded bg-gray-100">
            <div
              className="h-full rounded"
              style={{
                width: `${(item.value / max) * 100}%`,
                backgroundColor: index === data.length - 1
                  ? COLORS.dark
                  : index % 2
                    ? COLORS.blue
                    : COLORS.red,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

function Treemap({
  data,
}: {
  data: { label: string; value: number; color?: string }[]
}) {
  if (!data.length) return <EmptyChart />

  const max = Math.max(1, ...data.map((item) => item.value))

  return (
    <div className="grid min-h-[190px] grid-cols-2 gap-2 sm:grid-cols-3">
      {data.map((item, index) => (
        <div
          key={`${item.label}-${index}`}
          className="flex min-h-[75px] flex-col justify-between rounded-xl p-3 text-white"
          style={{
            backgroundColor:
              item.color ??
              [COLORS.red, COLORS.blue, COLORS.green, COLORS.purple][
                index % 4
              ],
            opacity: 0.65 + (item.value / max) * 0.35,
          }}
        >
          <span className="line-clamp-2 text-xs font-semibold">
            {item.label}
          </span>
          <span className="text-lg font-bold tabular-nums">
            {item.value}
          </span>
        </div>
      ))}
    </div>
  )
}

function ComboChart({
  data,
}: {
  data: { label: string; goals: number; tasks: number }[]
}) {
  if (!data.length) return <EmptyChart />

  const max = Math.max(
    1,
    ...data.flatMap((item) => [item.goals, item.tasks]),
  )

  return (
    <div className="space-y-4">
      {data.map((item) => (
        <div key={item.label}>
          <div className="mb-1.5 flex justify-between text-xs">
            <span className="font-medium text-ink">{item.label}</span>
            <span className="text-muted">
              {item.goals} goals · {item.tasks} tasks
            </span>
          </div>
          <div className="space-y-1">
            <div className="h-2.5 rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-red-500"
                style={{ width: `${(item.goals / max) * 100}%` }}
              />
            </div>
            <div className="h-2.5 rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-blue-500"
                style={{ width: `${(item.tasks / max) * 100}%` }}
              />
            </div>
          </div>
        </div>
      ))}
      <div className="flex gap-4 text-xs text-muted">
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-red-500" />
          Goals achieved
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-blue-500" />
          Tasks completed
        </span>
      </div>
    </div>
  )
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

type PdfReportSection = {
  title: string
  description?: string
  columns: string[]
  rows: (string | number)[][]
  bars?: { label: string; value: number; suffix?: string }[]
}

type PdfReportPayload = {
  subtitle: string
  metrics: { label: string; value: string | number }[]
  sections: PdfReportSection[]
}

async function exportReportPdf(
  title: string,
  filename: string,
  payload: PdfReportPayload,
  employeeName?: string,
) {
  const pdf = new jsPDF('p', 'mm', 'a4')
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 14
  const contentWidth = pageWidth - margin * 2
  const bottomLimit = pageHeight - 17
  const logo = new Image()
  logo.crossOrigin = 'anonymous'
  logo.src = '/otomatiks-logo.png'

  await new Promise<void>((resolve) => {
    logo.onload = () => resolve()
    logo.onerror = () => resolve()
  })

  let pageNumber = 0
  let y = 0

  const addPage = () => {
    if (pageNumber > 0) pdf.addPage()
    pageNumber += 1
    y = 39

    if (logo.complete && logo.naturalWidth) {
      try {
        pdf.addImage(logo, 'PNG', margin, 8, 32, 13)
      } catch {
        // Keep the report readable even if the logo cannot be embedded.
      }
    }

    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(15)
    pdf.setTextColor(23, 23, 23)
    pdf.text(title, margin, 29)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(8)
    pdf.setTextColor(100, 100, 100)
    pdf.text(payload.subtitle, margin, 34)

    pdf.setDrawColor(229, 231, 235)
    pdf.line(margin, 36, pageWidth - margin, 36)

    pdf.setFontSize(7)
    pdf.setTextColor(130, 130, 130)
    pdf.text('HELM · Otomatiks Executive Management', margin, pageHeight - 8)
    pdf.text(`Page ${pageNumber}`, pageWidth - margin, pageHeight - 8, {
      align: 'right',
    })
  }

  const ensureSpace = (height: number) => {
    if (y + height > bottomLimit) addPage()
  }

  const writeSectionHeading = (sectionTitle: string, description?: string) => {
    ensureSpace(description ? 15 : 10)
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10)
    pdf.setTextColor(23, 23, 23)
    pdf.text(sectionTitle, margin, y)
    y += 4
    if (description) {
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(7.5)
      pdf.setTextColor(100, 100, 100)
      const lines = pdf.splitTextToSize(description, contentWidth)
      pdf.text(lines, margin, y + 1)
      y += lines.length * 3.5 + 2
    }
    y += 2
  }

  const drawMetrics = () => {
    if (!payload.metrics.length) return
    writeSectionHeading('At a glance')
    const gap = 3
    const columns = 3
    const cardWidth = (contentWidth - gap * (columns - 1)) / columns
    const cardHeight = 18

    payload.metrics.forEach((metric, index) => {
      const row = Math.floor(index / columns)
      const col = index % columns
      const x = margin + col * (cardWidth + gap)
      const cardY = y + row * (cardHeight + 3)
      if (cardY + cardHeight > bottomLimit) {
        addPage()
      }
      pdf.setFillColor(248, 249, 251)
      pdf.setDrawColor(229, 231, 235)
      pdf.roundedRect(x, cardY, cardWidth, cardHeight, 2, 2, 'FD')
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(7)
      pdf.setTextColor(100, 100, 100)
      const labelLines = pdf.splitTextToSize(metric.label, cardWidth - 5).slice(0, 2)
      pdf.text(labelLines, x + 2.5, cardY + 5)
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(11)
      pdf.setTextColor(23, 23, 23)
      pdf.text(String(metric.value), x + 2.5, cardY + 14)
    })
    y += Math.ceil(payload.metrics.length / columns) * (cardHeight + 3) + 5
  }

  const drawTable = (section: PdfReportSection) => {
    writeSectionHeading(section.title, section.description)
    if (section.bars?.length) {
      const maxValue = Math.max(1, ...section.bars.map((item) => item.value))
      section.bars.forEach((item) => {
        ensureSpace(9)
        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(7)
        pdf.setTextColor(55, 55, 55)
        pdf.text(item.label.slice(0, 62), margin, y + 3)
        pdf.setFillColor(239, 240, 242)
        pdf.roundedRect(margin + 67, y, contentWidth - 87, 4, 1, 1, 'F')
        pdf.setFillColor(232, 75, 66)
        pdf.roundedRect(margin + 67, y, Math.max(0, (contentWidth - 87) * Math.min(1, item.value / maxValue)), 4, 1, 1, 'F')
        pdf.setFont('helvetica', 'bold')
        pdf.text(`${Math.round(item.value)}${item.suffix ?? ''}`, pageWidth - margin, y + 3, { align: 'right' })
        y += 8
      })
      y += 2
    }
    if (!section.rows.length) {
      pdf.setFont('helvetica', 'italic')
      pdf.setFontSize(8)
      pdf.setTextColor(120, 120, 120)
      pdf.text('No records available for this selection.', margin, y + 3)
      y += 11
      return
    }

    const colCount = Math.max(1, section.columns.length)
    const colWidth = contentWidth / colCount
    const drawHeader = () => {
      pdf.setFillColor(37, 43, 53)
      pdf.rect(margin, y, contentWidth, 8, 'F')
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(7)
      pdf.setTextColor(255, 255, 255)
      section.columns.forEach((column, index) => {
        const text = pdf.splitTextToSize(String(column), colWidth - 3).slice(0, 2)
        pdf.text(text, margin + index * colWidth + 1.5, y + 5)
      })
      y += 8
    }

    drawHeader()
    section.rows.forEach((row, rowIndex) => {
      const cellLines = section.columns.map((_, colIndex) =>
        pdf.splitTextToSize(String(row[colIndex] ?? '—'), colWidth - 4),
      )
      const rowHeight = Math.max(7, ...cellLines.map((lines) => lines.length * 3.2 + 3))
      if (y + rowHeight > bottomLimit) {
        addPage()
        writeSectionHeading(`${section.title} (continued)`)
        drawHeader()
      }

      if (rowIndex % 2 === 0) {
        pdf.setFillColor(248, 249, 251)
        pdf.rect(margin, y, contentWidth, rowHeight, 'F')
      }
      pdf.setDrawColor(235, 237, 240)
      pdf.line(margin, y + rowHeight, pageWidth - margin, y + rowHeight)
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(7)
      pdf.setTextColor(45, 45, 45)
      cellLines.forEach((lines, colIndex) => {
        pdf.text(lines, margin + colIndex * colWidth + 1.5, y + 4)
      })
      y += rowHeight
    })
    y += 7
  }

  addPage()
  if (employeeName) {
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(8)
    pdf.setTextColor(70, 70, 70)
    pdf.text(`Employee: ${employeeName}`, pageWidth - margin, 29, { align: 'right' })
  }
  drawMetrics()
  payload.sections.forEach(drawTable)
  pdf.save(filename)
}

export default function ReportsPage() {
  const [tab, setTab] = useState<Tab>('company')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [profiles, setProfiles] = useState<Row[]>([])
  const [departments, setDepartments] = useState<Row[]>([])
  const [companyGoals, setCompanyGoals] = useState<Row[]>([])
  const [companyKeyResults, setCompanyKeyResults] = useState<Row[]>([])
  const [departmentObjectives, setDepartmentObjectives] = useState<Row[]>([])
  const [departmentKeyResults, setDepartmentKeyResults] = useState<Row[]>([])
  const [individualObjectives, setIndividualObjectives] = useState<Row[]>([])
  const [individualKeyResults, setIndividualKeyResults] = useState<Row[]>([])
  const [tasks, setTasks] = useState<Row[]>([])
  const [taskSteps, setTaskSteps] = useState<Row[]>([])
  const [milestones, setMilestones] = useState<Row[]>([])
  const [ideas, setIdeas] = useState<Row[]>([])

  // Draft filter values change as the user edits the controls.
  // Applied values are the only values used by report calculations.
  const [draftDateFrom, setDraftDateFrom] = useState(initialFrom)
  const [draftDateTo, setDraftDateTo] = useState(initialTo)
  const [draftDepartmentFilter, setDraftDepartmentFilter] = useState('all')

  const [dateFrom, setDateFrom] = useState(initialFrom)
  const [dateTo, setDateTo] = useState(initialTo)
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [selectedEmployee, setSelectedEmployee] = useState('')
  const [showMonthlyLeaderboard, setShowMonthlyLeaderboard] = useState(false)
  const [now, setNow] = useState(() => new Date())

  const filtersDirty =
    draftDateFrom !== dateFrom ||
    draftDateTo !== dateTo ||
    draftDepartmentFilter !== departmentFilter

  const applyDashboardFilters = () => {
    if (draftDateFrom > draftDateTo) return
    setDateFrom(draftDateFrom)
    setDateTo(draftDateTo)
    setDepartmentFilter(draftDepartmentFilter)
  }

  const resetDashboardFilters = () => {
    setDraftDateFrom(initialFrom)
    setDraftDateTo(initialTo)
    setDraftDepartmentFilter('all')
    setDateFrom(initialFrom)
    setDateTo(initialTo)
    setDepartmentFilter('all')
  }

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    const tables = [
      'founder_profiles',
      'founder_departments',
      'founder_company_goals',
      'founder_company_key_results',
      'founder_department_objectives',
      'founder_department_key_results',
      'founder_individual_objectives',
      'founder_individual_key_results',
      'founder_tasks',
      'founder_task_steps',
      'founder_milestones',
      'founder_marketing_bucket_ideas',
    ]

    try {
      const results = await Promise.all(
        tables.map((table) => db.from(table).select('*')),
      )

      const failed = results.find((result) => result.error)
      if (failed?.error) throw failed.error

      const [
        profileRows,
        departmentRows,
        companyGoalRows,
        companyKrRows,
        departmentObjectiveRows,
        departmentKrRows,
        individualObjectiveRows,
        individualKrRows,
        taskRows,
        taskStepRows,
        milestoneRows,
        ideaRows,
      ] = results.map((result) => result.data ?? [])

      setProfiles(profileRows)
      setDepartments(departmentRows)
      setCompanyGoals(companyGoalRows)
      setCompanyKeyResults(companyKrRows)
      setDepartmentObjectives(departmentObjectiveRows)
      setDepartmentKeyResults(departmentKrRows)
      setIndividualObjectives(individualObjectiveRows)
      setIndividualKeyResults(individualKrRows)
      setTasks(taskRows)
      setTaskSteps(taskStepRows)
      setMilestones(milestoneRows)
      setIdeas(ideaRows)

      if (!selectedEmployee && profileRows.length) {
        const firstActive = profileRows.find((profile: Row) => profile.is_active)
        setSelectedEmployee(firstActive?.id ?? profileRows[0].id)
      }
    } catch (err: any) {
      setError(err?.message ?? 'Unable to load report data.')
    } finally {
      setLoading(false)
    }
  }, [selectedEmployee])

  useEffect(() => {
    void loadData()
  }, [loadData])

  // Keep the month boundary current and refresh the leaderboard when a milestone changes.
  useEffect(() => {
    const clock = window.setInterval(() => setNow(new Date()), 60_000)
    const channel = db
      .channel('helm-monthly-milestone-leaderboard')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'founder_milestones' },
        async () => {
          const { data, error: milestoneError } = await db
            .from('founder_milestones')
            .select('*')
          if (!milestoneError) setMilestones(data ?? [])
        },
      )
      .subscribe()

    return () => {
      window.clearInterval(clock)
      void db.removeChannel(channel)
    }
  }, [])

  const activeProfiles = useMemo(
    () => profiles.filter((profile) => profile.is_active !== false),
    [profiles],
  )

  // Monthly competition is independent of dashboard filters and includes every active employee.
  const monthlyLeaderboard = useMemo(() => {
    const monthStart = dateValue(new Date(now.getFullYear(), now.getMonth(), 1))
    const monthEnd = dateValue(new Date(now.getFullYear(), now.getMonth() + 1, 0))
    const counts = new Map<string, number>()

    milestones.forEach((milestone) => {
      if (
        milestone.approval_status !== 'approved' ||
        !inDateRange(milestone.achieved_at, monthStart, monthEnd)
      ) {
        return
      }

      const userId = milestone.user_id
      if (!userId) return
      counts.set(userId, (counts.get(userId) ?? 0) + 1)
    })

    return activeProfiles
      .map((profile) => ({
        id: profile.id,
        name: profile.full_name || 'Unnamed employee',
        count: counts.get(profile.id) ?? 0,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  }, [activeProfiles, milestones, now])

  const isLastDayOfMonth =
    now.getDate() === new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const monthlyLeader = monthlyLeaderboard[0]
  const monthlyWinner =
    isLastDayOfMonth && monthlyLeader && monthlyLeader.count > 0
      ? monthlyLeader
      : null
  const monthLabel = now.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })

  const completedTasksAllTime = useMemo(
    () =>
      tasks.filter(
        (task) =>
          task.status === 'completed' || Boolean(task.completed_at),
      ).length,
    [tasks],
  )

  const filteredTasks = useMemo(
    () =>
      tasks.filter((task) => {
        const profile = profiles.find((p) => p.id === task.user_id)
        const matchesDepartment =
          departmentFilter === 'all' ||
          profile?.department_id === departmentFilter

        const activityDate =
          task.completed_at ?? task.updated_at ?? task.created_at

        return (
          matchesDepartment &&
          inDateRange(activityDate, dateFrom, dateTo)
        )
      }),
    [tasks, profiles, departmentFilter, dateFrom, dateTo],
  )

  const filteredMilestones = useMemo(
    () =>
      milestones.filter((milestone) => {
        const profile = profiles.find((p) => p.id === milestone.user_id)
        const matchesDepartment =
          departmentFilter === 'all' ||
          profile?.department_id === departmentFilter

        return (
          matchesDepartment &&
          inDateRange(milestone.achieved_at, dateFrom, dateTo)
        )
      }),
    [milestones, profiles, departmentFilter, dateFrom, dateTo],
  )

  const filteredDepartmentObjectives = useMemo(
    () =>
      departmentObjectives.filter((objective) => {
        const departmentMatches =
          departmentFilter === 'all' ||
          objective.department_id === departmentFilter

        return (
          departmentMatches &&
          inDateRange(objective.created_at, dateFrom, dateTo)
        )
      }),
    [departmentObjectives, departmentFilter, dateFrom, dateTo],
  )

  const filteredIndividualObjectives = useMemo(
    () =>
      individualObjectives.filter((objective) => {
        const profile = profiles.find(
          (p) => p.id === objective.owner_profile_id,
        )
        const departmentMatches =
          departmentFilter === 'all' ||
          profile?.department_id === departmentFilter

        return (
          departmentMatches &&
          inDateRange(objective.created_at, dateFrom, dateTo)
        )
      }),
    [individualObjectives, profiles, departmentFilter, dateFrom, dateTo],
  )

  const filteredCompanyGoals = useMemo(
    () =>
      companyGoals.filter((goal) =>
        inDateRange(goal.created_at, dateFrom, dateTo),
      ),
    [companyGoals, dateFrom, dateTo],
  )

  const companyGoalRows = useMemo(
    () =>
      filteredCompanyGoals.map((goal) => {
        const linkedDepartmentObjectives =
          filteredDepartmentObjectives.filter(
            (objective) => objective.company_goal_id === goal.id,
          )

        const linkedIndividualObjectives =
          filteredIndividualObjectives.filter((objective) => {
            if (objective.company_goal_id === goal.id) return true

            return linkedDepartmentObjectives.some(
              (departmentObjective) =>
                departmentObjective.id ===
                objective.department_objective_id,
            )
          })

        const completedDepartment = linkedDepartmentObjectives.filter(
          isCompleted,
        ).length

        const completedIndividual = linkedIndividualObjectives.filter(
          (objective) =>
            getIndividualObjectiveProgress(
              objective,
              individualKeyResults,
            ) >= 100,
        ).length

        return {
          id: goal.id,
          title: goal.title,
          department: linkedDepartmentObjectives.length,
          individual: linkedIndividualObjectives.length,
          completedDepartment,
          completedIndividual,
          total:
            linkedDepartmentObjectives.length +
            linkedIndividualObjectives.length,
        }
      }),
    [
      filteredCompanyGoals,
      filteredDepartmentObjectives,
      filteredIndividualObjectives,
      individualKeyResults,
    ],
  )

  const overallOkrCompletion = useMemo(() => {
    const departmentProgress = filteredDepartmentObjectives.map((item) =>
      getObjectiveProgress(
        item,
        departmentKeyResults,
        'department_objective_id',
      ),
    )

    const individualProgress = filteredIndividualObjectives.map((item) =>
      getIndividualObjectiveProgress(item, individualKeyResults),
    )

    return average([...departmentProgress, ...individualProgress])
  }, [
    filteredDepartmentObjectives,
    filteredIndividualObjectives,
    departmentKeyResults,
    individualKeyResults,
  ])

  const monthlyTrend = useMemo(() => {
    const result: { label: string; value: number }[] = []
    const start = new Date(`${dateFrom}T00:00:00`)
    const end = new Date(`${dateTo}T00:00:00`)

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return result
    }

    const cursor = new Date(start.getFullYear(), start.getMonth(), 1)
    const last = new Date(end.getFullYear(), end.getMonth(), 1)

    while (cursor <= last && result.length < 12) {
      const year = cursor.getFullYear()
      const month = cursor.getMonth()
      const next = new Date(year, month + 1, 1)

      const objectives = [
        ...filteredDepartmentObjectives,
        ...filteredIndividualObjectives,
      ].filter((objective) => {
        const date = new Date(objective.created_at)
        return date.getFullYear() === year && date.getMonth() === month
      })

      const progress = objectives.map((objective) => {
        if (individualObjectives.some((item) => item.id === objective.id)) {
          return getIndividualObjectiveProgress(
            objective,
            individualKeyResults,
          )
        }
        return statusProgress(objective)
      })

      result.push({
        label: cursor.toLocaleDateString('en', { month: 'short' }),
        value: average(progress),
      })

      cursor.setTime(next.getTime())
    }

    return result
  }, [
    dateFrom,
    dateTo,
    filteredDepartmentObjectives,
    filteredIndividualObjectives,
    individualObjectives,
    individualKeyResults,
  ])

  const departmentPerformance = useMemo(
    () =>
      departments
        .filter(
          (department) =>
            departmentFilter === 'all' ||
            department.id === departmentFilter,
        )
        .map((department) => {
          const objectives = filteredDepartmentObjectives.filter(
            (objective) =>
              objective.department_id === department.id,
          )

          return {
            id: department.id,
            name: department.name,
            color: department.color_hex,
            total: objectives.length,
            completed: objectives.filter(isCompleted).length,
            progress: average(
              objectives.map((objective) => statusProgress(objective)),
            ),
          }
        }),
    [departments, departmentFilter, filteredDepartmentObjectives],
  )

  const activityByDate = useMemo(() => {
    const counts = new Map<string, number>()

    filteredTasks.forEach((task) => {
      if (task.status !== 'completed' && !task.completed_at) return
      const date = (task.completed_at ?? task.updated_at ?? task.created_at)
        ?.slice(0, 10)
      if (date) counts.set(date, (counts.get(date) ?? 0) + 1)
    })

    filteredMilestones.forEach((milestone) => {
      const date = milestone.achieved_at?.slice(0, 10)
      if (date) counts.set(date, (counts.get(date) ?? 0) + 1)
    })

    return [...counts.entries()].map(([date, count]) => ({
      date,
      count,
    }))
  }, [filteredTasks, filteredMilestones])

  const completedGoalsByMonth = useMemo(() => {
    const result: { label: string; goals: number; tasks: number }[] = []
    const start = new Date(`${dateFrom}T00:00:00`)
    const end = new Date(`${dateTo}T00:00:00`)
    const cursor = new Date(start.getFullYear(), start.getMonth(), 1)
    const last = new Date(end.getFullYear(), end.getMonth(), 1)

    while (cursor <= last && result.length < 12) {
      const year = cursor.getFullYear()
      const month = cursor.getMonth()

      const goals = [
        ...filteredDepartmentObjectives,
        ...filteredIndividualObjectives,
      ].filter((objective) => {
        const date = new Date(objective.updated_at ?? objective.created_at)
        return (
          date.getFullYear() === year &&
          date.getMonth() === month &&
          isCompleted(objective)
        )
      }).length

      const monthTasks = filteredTasks.filter((task) => {
        if (task.status !== 'completed' && !task.completed_at) return false
        const date = new Date(task.completed_at ?? task.updated_at)
        return (
          date.getFullYear() === year &&
          date.getMonth() === month
        )
      }).length

      result.push({
        label: cursor.toLocaleDateString('en', { month: 'short' }),
        goals,
        tasks: monthTasks,
      })

      cursor.setMonth(cursor.getMonth() + 1)
    }

    return result
  }, [
    dateFrom,
    dateTo,
    filteredDepartmentObjectives,
    filteredIndividualObjectives,
    filteredTasks,
  ])

  const employee = profiles.find(
    (profile) => profile.id === selectedEmployee,
  )

  const employeeTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          task.user_id === selectedEmployee &&
          inDateRange(
            task.completed_at ?? task.updated_at ?? task.created_at,
            dateFrom,
            dateTo,
          ),
      ),
    [tasks, selectedEmployee, dateFrom, dateTo],
  )

  const employeeMilestones = useMemo(
    () =>
      milestones.filter(
        (milestone) =>
          milestone.user_id === selectedEmployee &&
          inDateRange(milestone.achieved_at, dateFrom, dateTo),
      ),
    [milestones, selectedEmployee, dateFrom, dateTo],
  )

  const employeeObjectives = useMemo(
    () =>
      individualObjectives.filter(
        (objective) =>
          objective.owner_profile_id === selectedEmployee &&
          inDateRange(objective.created_at, dateFrom, dateTo),
      ),
    [individualObjectives, selectedEmployee, dateFrom, dateTo],
  )

  const employeeCompletedTasks = employeeTasks.filter(
    (task) => task.status === 'completed' || Boolean(task.completed_at),
  )

  const employeeObjectiveProgress = employeeObjectives.map((objective) =>
    getIndividualObjectiveProgress(objective, individualKeyResults),
  )

  const employeeProgress = average(employeeObjectiveProgress)

  const employeeActivity = useMemo(() => {
    const counts = new Map<string, number>()

    tasks
      .filter((task) => task.user_id === selectedEmployee)
      .forEach((task) => {
        if (task.status !== 'completed' && !task.completed_at) return
        const date = (
          task.completed_at ??
          task.updated_at ??
          task.created_at
        )?.slice(0, 10)
        if (date) counts.set(date, (counts.get(date) ?? 0) + 1)
      })

    milestones
      .filter(
        (milestone) =>
          milestone.user_id === selectedEmployee &&
          milestone.approval_status === 'approved',
      )
      .forEach((milestone) => {
        const date = milestone.achieved_at?.slice(0, 10)
        if (date) counts.set(date, (counts.get(date) ?? 0) + 1)
      })

    return [...counts.entries()].map(([date, count]) => ({
      date,
      count,
    }))
  }, [tasks, milestones, selectedEmployee])

  // Calendar-only datasets: completed tasks only. Keep the existing activity
  // datasets above unchanged because PDFs and the Recent Activity section use them.
  const companyCalendarActivity = useMemo(() => {
    const counts = new Map<string, number>()

    filteredTasks.forEach((task) => {
      if (task.status !== 'completed' && !task.completed_at) return
      const date = (task.completed_at ?? task.updated_at ?? task.created_at)
        ?.slice(0, 10)
      if (date) counts.set(date, (counts.get(date) ?? 0) + 1)
    })

    return [...counts.entries()].map(([date, count]) => ({ date, count }))
  }, [filteredTasks])

  const departmentCalendarActivity = companyCalendarActivity

  const employeeCalendarActivity = useMemo(() => {
    const counts = new Map<string, number>()

    tasks
      .filter((task) => task.user_id === selectedEmployee)
      .forEach((task) => {
        if (task.status !== 'completed' && !task.completed_at) return
        const date = (task.completed_at ?? task.updated_at ?? task.created_at)
          ?.slice(0, 10)
        if (date) counts.set(date, (counts.get(date) ?? 0) + 1)
      })

    return [...counts.entries()].map(([date, count]) => ({ date, count }))
  }, [tasks, selectedEmployee])

  const departmentTaskCounts = useMemo(
    () =>
      departmentPerformance.map((department) => {
        const departmentTasks = filteredTasks.filter((task) => {
          const profile = profiles.find((p) => p.id === task.user_id)
          return profile?.department_id === department.id
        })

        return {
          label: department.name,
          goals: department.completed,
          tasks: departmentTasks.filter(
            (task) =>
              task.status === 'completed' || Boolean(task.completed_at),
          ).length,
        }
      }),
    [departmentPerformance, filteredTasks, profiles],
  )

  const employeeRadar = [
    {
      label: 'OKR progress',
      value: employeeProgress,
    },
    {
      label: 'Task completion',
      value: employeeTasks.length
        ? (employeeCompletedTasks.length / employeeTasks.length) * 100
        : 0,
    },
    {
      label: 'Milestones',
      value: clamp(employeeMilestones.length * 20),
    },
    {
      label: 'Key results',
      value: employeeObjectives.length
        ? average(employeeObjectiveProgress)
        : 0,
    },
  ]

  const exportCurrentTab = async () => {
    const names: Record<Tab, string> = {
      company: 'Company Performance',
      department: 'Department Performance',
      employee: 'Employee Performance',
    }

    const period = `${dateFrom} to ${dateTo}`
    const departmentLabel = departmentFilter === 'all'
      ? 'All departments'
      : departments.find((item) => item.id === departmentFilter)?.name ?? 'Selected department'

    let payload: PdfReportPayload

    if (tab === 'company') {
      const completedTasks = filteredTasks.filter(
        (task) => task.status === 'completed' || Boolean(task.completed_at),
      )
      const objectiveRows = [
        ...filteredDepartmentObjectives.map((objective) => ({
          department: departments.find((item) => item.id === objective.department_id)?.name ?? '—',
          title: objective.title,
          status: objective.status ?? '—',
          type: 'Department',
        })),
        ...filteredIndividualObjectives.map((objective) => ({
          department: departments.find((item) => item.id === profiles.find((profile) => profile.id === objective.owner_profile_id)?.department_id)?.name ?? '—',
          title: objective.title,
          status: objective.status ?? '—',
          type: 'Individual',
        })),
      ]
      payload = {
        subtitle: `Reporting period: ${period} · ${departmentLabel}`,
        metrics: [
          { label: 'Overall OKR completion', value: formatPercent(overallOkrCompletion) },
          { label: 'Company goals', value: filteredCompanyGoals.length },
          { label: 'Department objectives', value: filteredDepartmentObjectives.length },
          { label: 'Individual objectives', value: filteredIndividualObjectives.length },
          { label: 'Tasks completed', value: completedTasks.length },
          { label: 'Milestones recorded', value: filteredMilestones.length },
        ],
        sections: [
          {
            title: 'Company goal contributions',
            description: 'Department and individual objectives linked to each company goal. Individual contributions linked through a department objective are counted once.',
            columns: ['Company goal', 'Department objectives', 'Individual objectives', 'Total'],
            rows: companyGoalRows.map((goal) => [goal.title, goal.department, goal.individual, goal.total]),
          },
          {
            title: 'Objective register',
            description: 'All department and individual objectives included in the selected report period.',
            columns: ['Type', 'Department', 'Objective', 'Status'],
            rows: objectiveRows.map((item) => [item.type, item.department, item.title, item.status]),
          },
          {
            title: 'Monthly OKR performance trend',
            description: 'Average objective progress for objectives created in each month.',
            bars: monthlyTrend.map((item) => ({ label: item.label, value: item.value, suffix: '%' })),
            columns: ['Month', 'Average completion'],
            rows: monthlyTrend.map((item) => [item.label, formatPercent(item.value)]),
          },
          {
            title: 'Goals achieved vs tasks completed',
            description: 'Monthly completed objectives compared with completed tasks.',
            columns: ['Month', 'Goals achieved', 'Tasks completed'],
            rows: completedGoalsByMonth.map((item) => [item.label, item.goals, item.tasks]),
          },
          {
            title: 'Activity by date',
            description: 'Completed tasks and recorded milestones in the selected period.',
            columns: ['Date', 'Activity count'],
            rows: [...activityByDate].sort((a, b) => b.date.localeCompare(a.date)).map((item) => [item.date, item.count]),
          },
        ],
      }
    } else if (tab === 'department') {
      const departmentObjectiveRows = filteredDepartmentObjectives.map((objective) => {
        const department = departments.find((item) => item.id === objective.department_id)
        const head = profiles.find((profile) => profile.id === department?.department_head_profile_id)
        return [department?.name ?? '—', objective.title, objective.status ?? '—', head?.full_name ?? '—', objective.created_at?.slice(0, 10) ?? '—']
      })
      payload = {
        subtitle: `Reporting period: ${period} · ${departmentLabel}`,
        metrics: [
          { label: 'Departments', value: departmentPerformance.length },
          { label: 'Department objectives', value: filteredDepartmentObjectives.length },
          { label: 'Completed objectives', value: filteredDepartmentObjectives.filter(isCompleted).length },
          { label: 'Average achievement', value: formatPercent(average(departmentPerformance.map((item) => item.progress))) },
          { label: 'Completed tasks', value: filteredTasks.filter((task) => task.status === 'completed' || Boolean(task.completed_at)).length },
          { label: 'Milestones recorded', value: filteredMilestones.length },
        ],
        sections: [
          {
            title: 'Department performance summary',
            description: 'Objective completion is status-based because department key results do not have confirmed numeric targets.',
            bars: departmentPerformance.map((item) => ({ label: item.name, value: item.progress, suffix: '%' })),
            columns: ['Department', 'Objectives', 'Completed', 'Achievement'],
            rows: departmentPerformance.map((item) => [item.name, item.total, item.completed, formatPercent(item.progress)]),
          },
          {
            title: 'Department objective register',
            description: 'Detailed list of department objectives in the selected period.',
            columns: ['Department', 'Objective', 'Status', 'Department head', 'Created'],
            rows: departmentObjectiveRows,
          },
          {
            title: 'Department goals vs tasks',
            description: 'Completed objectives and completed tasks by department.',
            columns: ['Department', 'Goals completed', 'Tasks completed'],
            rows: departmentTaskCounts.map((item) => [item.label, item.goals, item.tasks]),
          },
          {
            title: 'Activity by date',
            description: 'Completed tasks and recorded milestones in the selected period.',
            columns: ['Date', 'Activity count'],
            rows: [...activityByDate].sort((a, b) => b.date.localeCompare(a.date)).map((item) => [item.date, item.count]),
          },
        ],
      }
    } else {
      const employeeObjectiveRows = employeeObjectives.map((objective) => [
        objective.quarter ?? '—',
        objective.title,
        objective.status ?? '—',
        formatPercent(getIndividualObjectiveProgress(objective, individualKeyResults)),
      ])
      const employeeKeyResultRows = employeeObjectives.flatMap((objective) =>
        individualKeyResults
          .filter((kr) => kr.individual_objective_id === objective.id)
          .map((kr) => {
            const target = safeNumber(kr.target_value)
            const actual = safeNumber(kr.actual_value)
            return [objective.title, kr.title, target > 0 ? `${actual} / ${target} ${kr.measurement_label ?? ''}` : 'No numeric target', target > 0 ? formatPercent(clamp((actual / target) * 100)) : 'Status-based']
          }),
      )
      const employeeTaskRows = employeeTasks.map((task) => [
        task.title,
        task.status ?? '—',
        task.priority ?? '—',
        task.due_date ?? '—',
        (task.completed_at ?? task.updated_at ?? task.created_at)?.slice(0, 10) ?? '—',
      ])
      const employeeMilestoneRows = employeeMilestones.map((milestone) => [
        milestone.title,
        milestone.approval_status ?? 'pending',
        milestone.achieved_at?.slice(0, 10) ?? '—',
        milestone.milestone_notes ?? milestone.description ?? '—',
      ])
      payload = {
        subtitle: `Reporting period: ${period}`,
        metrics: [
          { label: 'OKR progress', value: formatPercent(employeeProgress) },
          { label: 'Tasks completed', value: employeeCompletedTasks.length },
          { label: 'Tasks in period', value: employeeTasks.length },
          { label: 'Approved milestones', value: employeeMilestones.filter((item) => item.approval_status === 'approved').length },
          { label: 'Objectives', value: employeeObjectives.length },
          { label: 'Average key result progress', value: formatPercent(average(employeeObjectiveProgress)) },
        ],
        sections: [
          {
            title: 'Individual objectives',
            description: 'Objective progress uses measurable key results when target values exist, otherwise objective status.',
            bars: employeeObjectives.map((objective) => ({ label: objective.title, value: getIndividualObjectiveProgress(objective, individualKeyResults), suffix: '%' })),
            columns: ['Quarter', 'Objective', 'Status', 'Progress'],
            rows: employeeObjectiveRows,
          },
          {
            title: 'Key result details',
            description: 'Actual and target values are shown where numeric targets are configured.',
            columns: ['Objective', 'Key result', 'Actual / target', 'Progress'],
            rows: employeeKeyResultRows,
          },
          {
            title: 'Task register',
            description: 'Tasks assigned to this employee in the selected reporting period.',
            columns: ['Task', 'Status', 'Priority', 'Due date', 'Last activity'],
            rows: employeeTaskRows,
          },
          {
            title: 'Milestone register',
            description: 'Milestones recorded for this employee, including their approval status.',
            columns: ['Milestone', 'Approval', 'Achieved', 'Notes'],
            rows: employeeMilestoneRows,
          },
          {
            title: 'Activity by date',
            description: 'Completed tasks and approved milestones across the calendar year.',
            columns: ['Date', 'Activity count'],
            rows: [...employeeActivity].sort((a, b) => b.date.localeCompare(a.date)).map((item) => [item.date, item.count]),
          },
        ],
      }
    }

    const employeeSuffix =
      tab === 'employee' && employee?.full_name
        ? `-${employee.full_name.replace(/[^a-z0-9]+/gi, '-')}`
        : ''

    await exportReportPdf(
      names[tab],
      `${names[tab].toLowerCase().replace(/ /g, '-')}${employeeSuffix}.pdf`,
      payload,
      tab === 'employee' ? employee?.full_name : undefined,
    )
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'company', label: 'Company Performance' },
    { id: 'department', label: 'Department Performance' },
    { id: 'employee', label: 'Employee Performance' },
  ]

  if (loading) {
    return (
      <div className="min-h-[60vh] p-8">
        <div className="mx-auto max-w-7xl animate-pulse space-y-5">
          <div className="h-8 w-64 rounded bg-gray-200" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-28 rounded-2xl bg-gray-100" />
            ))}
          </div>
          <div className="h-14 rounded-xl bg-gray-100" />
          <div className="h-72 rounded-2xl bg-gray-100" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
          <h2 className="font-bold text-red-800">
            Unable to load reports
          </h2>
          <p className="mt-2 text-sm text-red-700">{error}</p>
          <button
            onClick={() => void loadData()}
            className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            Try again
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full min-h-0 overflow-y-auto bg-paper px-3 py-4 sm:px-5 sm:py-6 lg:px-7">
      <div className="mx-auto max-w-[1500px] rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-6 lg:p-7">
        {/* Page heading */}
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-red-500">
              HELM · Analytics
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">
              Performance Reports
            </h1>
            <p className="mt-1 text-sm text-muted">
              Track OKRs, department progress and individual contributions.
            </p>
          </div>

          <button
            onClick={() => void loadData()}
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-gray-50 sm:self-auto"
          >
            <span>↻</span>
            Refresh data
          </button>
        </div>

        {/* Global summary cards */}
        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted">
                  Best Employee of the Month
                </p>
                <p className="mt-2 truncate text-2xl font-bold tracking-tight text-ink">
                  {monthlyWinner?.name ?? 'None'}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {monthlyWinner
                    ? `${monthlyWinner.count} approved milestones · ${monthLabel}`
                    : isLastDayOfMonth
                      ? 'No approved milestones to announce a winner this month'
                      : `Winner announced on the last day of ${monthLabel}`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowMonthlyLeaderboard(true)}
                  aria-label="View monthly employee leaderboard"
                  title="View monthly leaderboard"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-sm font-bold text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  i
                </button>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-lg">
                  🏆
                </div>
              </div>
            </div>
          </div>
          <StatCard
            label="Content Ideas Recorded"
            value={ideas.length}
            description="Total ideas recorded across buckets"
            icon="💡"
          />
          <StatCard
            label="Total Tasks Completed"
            value={completedTasksAllTime}
            description="All-time completed tasks"
            icon="✓"
          />
        </div>

        <MonthlyLeaderboardModal
          open={showMonthlyLeaderboard}
          onClose={() => setShowMonthlyLeaderboard(false)}
          monthLabel={monthLabel}
          leaderboard={monthlyLeaderboard}
          isAnnouncementDay={isLastDayOfMonth}
        />

        {/* Global filters */}
        <section className="mb-6 rounded-2xl border border-line bg-gray-50/70 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-ink">
                Dashboard Filters
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                These filters apply to the report charts below.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`text-xs font-medium ${
                  filtersDirty ? 'text-amber-700' : 'text-green-700'
                }`}
                aria-live="polite"
              >
                {filtersDirty ? 'Unapplied changes' : 'Filters applied'}
              </span>
              <button
                type="button"
                onClick={resetDashboardFilters}
                className="text-xs font-semibold text-red-600 hover:text-red-700"
              >
                Reset filters
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-muted">
                From date
              </span>
              <input
                type="date"
                value={draftDateFrom}
                max={draftDateTo}
                onChange={(event) => setDraftDateFrom(event.target.value)}
                className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-red-400"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-muted">
                To date
              </span>
              <input
                type="date"
                value={draftDateTo}
                min={draftDateFrom}
                onChange={(event) => setDraftDateTo(event.target.value)}
                className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-red-400"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-muted">
                Department
              </span>
              <select
                value={draftDepartmentFilter}
                onChange={(event) => setDraftDepartmentFilter(event.target.value)}
                className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-red-400"
              >
                <option value="all">All departments</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted">
              {filtersDirty
                ? 'Your selections have changed. Apply them to refresh the report charts.'
                : `Showing ${dateFrom} to ${dateTo} · ${
                    departmentFilter === 'all'
                      ? 'All departments'
                      : departments.find((item) => item.id === departmentFilter)?.name ?? 'Selected department'
                  }`}
            </p>
            <button
              type="button"
              onClick={applyDashboardFilters}
              disabled={!filtersDirty || draftDateFrom > draftDateTo}
              className="inline-flex items-center justify-center rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none"
            >
              Apply Filters
            </button>
          </div>
        </section>

        {/* Three top navigation tabs */}
        <div className="mb-6 border-b border-line">
          <nav
            className="-mb-px flex gap-2 overflow-x-auto"
            aria-label="Report sections"
          >
            {tabs.map((item) => {
              const active = tab === item.id

              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`relative shrink-0 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition ${
                    active
                      ? 'border-red-500 text-red-600'
                      : 'border-transparent text-muted hover:border-gray-300 hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </nav>
        </div>

        {/* Company Performance */}
        {tab === 'company' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink">
                  Company Performance
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Company-level OKR progress and contributions from departments and individuals.
                </p>
              </div>
              <button
                onClick={() => void exportCurrentTab()}
                className="rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700"
              >
                Download company report
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <ChartCard
                title="Overall OKR Completion"
                description="Combined department and individual objective progress."
              >
                <DonutChart value={overallOkrCompletion} />
              </ChartCard>

              <ChartCard
                title="Company Performance Gauge"
                description="Overall completion across the selected reporting period."
              >
                <GaugeChart value={overallOkrCompletion} />
              </ChartCard>

              <ChartCard
                title="Performance Summary"
                description="Current filtered reporting figures."
              >
                <div className="space-y-4 py-2">
                  {[
                    {
                      label: 'Company goals',
                      value: filteredCompanyGoals.length,
                    },
                    {
                      label: 'Department objectives',
                      value: filteredDepartmentObjectives.length,
                    },
                    {
                      label: 'Individual objectives',
                      value: filteredIndividualObjectives.length,
                    },
                    {
                      label: 'Completed tasks',
                      value: filteredTasks.filter(
                        (task) =>
                          task.status === 'completed' ||
                          Boolean(task.completed_at),
                      ).length,
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between border-b border-gray-100 pb-3 last:border-0"
                    >
                      <span className="text-xs text-muted">
                        {item.label}
                      </span>
                      <span className="text-lg font-bold tabular-nums text-ink">
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ChartCard
                title="Company Goal Contributions"
                description="Linked department and individual objectives for each company goal."
              >
                <StackedBarChart
                  data={companyGoalRows.map((goal) => ({
                    label: goal.title,
                    department: goal.department,
                    individual: goal.individual,
                  }))}
                />
              </ChartCard>

              <ChartCard
                title="Monthly OKR Performance Trend"
                description="Average objective completion based on the month objectives were created."
              >
                <LineChart data={monthlyTrend} />
              </ChartCard>

              <ChartCard
                title="Company Goal Contribution Breakdown"
                description="Number of linked objectives contributing to each company goal."
              >
                <WaterfallChart
                  data={companyGoalRows.map((goal) => ({
                    label: goal.title,
                    value: goal.total,
                  }))}
                />
              </ChartCard>

              <ChartCard
                title="Goal Distribution"
                description="Distribution of linked objectives across company goals."
              >
                <Treemap
                  data={companyGoalRows.map((goal) => ({
                    label: goal.title,
                    value: goal.total,
                  }))}
                />
              </ChartCard>
            </div>

            <ChartCard
              title="Goals Achieved vs Tasks Completed"
              description="Monthly activity across the selected departments."
            >
              <ComboChart data={completedGoalsByMonth} />
            </ChartCard>

            <ChartCard
              title="Company Activity Calendar"
              description="Daily completed tasks across the selected departments. Hover over a highlighted date to see the date and number of tasks completed."
            >
              <CalendarHeatmap data={companyCalendarActivity} />
            </ChartCard>
          </div>
        )}

        {/* Department Performance */}
        {tab === 'department' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink">
                  Department Performance
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Review department objectives, completion and task activity.
                </p>
              </div>
              <button
                onClick={() => void exportCurrentTab()}
                className="rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700"
              >
                Download department report
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard
                label="Departments"
                value={departmentPerformance.length}
                description="Departments in current selection"
                icon="🏢"
              />
              <StatCard
                label="Department Objectives"
                value={filteredDepartmentObjectives.length}
                description="Objectives in selected period"
                icon="🎯"
              />
              <StatCard
                label="Completed Objectives"
                value={filteredDepartmentObjectives.filter(isCompleted).length}
                description="Status-based completion"
                icon="✓"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ChartCard
                title="Department Goal Achievement"
                description="Percentage of department objectives marked completed or achieved."
              >
                <BarChart
                  data={departmentPerformance.map((department) => ({
                    label: department.name,
                    value: department.progress,
                    color: department.color || COLORS.red,
                  }))}
                />
              </ChartCard>

              <ChartCard
                title="Department Objective Distribution"
                description="Number of objectives assigned to each department."
              >
                <Treemap
                  data={departmentPerformance.map((department) => ({
                    label: department.name,
                    value: department.total,
                    color: department.color,
                  }))}
                />
              </ChartCard>

              <ChartCard
                title="Department Performance Breakdown"
                description="Completed objectives by department."
              >
                <WaterfallChart
                  data={departmentPerformance.map((department) => ({
                    label: department.name,
                    value: department.completed,
                  }))}
                />
              </ChartCard>

              <ChartCard
                title="Department Goals vs Tasks"
                description="Completed department objectives compared with completed tasks."
              >
                <ComboChart data={departmentTaskCounts} />
              </ChartCard>
            </div>

            <ChartCard
              title="Department Activity Calendar"
              description="Daily completed tasks for the selected department selection. Hover over a highlighted date to see the date and number of tasks completed."
            >
              <CalendarHeatmap data={departmentCalendarActivity} />
            </ChartCard>

            <section className="overflow-hidden rounded-2xl border border-line bg-white">
              <div className="border-b border-line p-4">
                <h3 className="text-sm font-bold text-ink">
                  Department Summary
                </h3>
                <p className="mt-1 text-xs text-muted">
                  Detailed objective completion by department.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs text-muted">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Department</th>
                      <th className="px-4 py-3 font-semibold">Objectives</th>
                      <th className="px-4 py-3 font-semibold">Completed</th>
                      <th className="px-4 py-3 font-semibold">Achievement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {departmentPerformance.map((department) => (
                      <tr key={department.id}>
                        <td className="px-4 py-3 font-medium text-ink">
                          {department.name}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-muted">
                          {department.total}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-muted">
                          {department.completed}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-20 overflow-hidden rounded-full bg-gray-100">
                              <div
                                className="h-full rounded-full bg-red-500"
                                style={{
                                  width: `${department.progress}%`,
                                }}
                              />
                            </div>
                            <span className="text-xs font-semibold text-ink">
                              {formatPercent(department.progress)}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!departmentPerformance.length && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-8 text-center text-xs text-muted"
                        >
                          No department data available for this selection.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* Employee Performance */}
        {tab === 'employee' && (
          <div className="space-y-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-lg font-bold text-ink">
                  Employee Performance
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Review one employee’s goals, tasks, milestones and activity.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:min-w-[260px]">
                <label
                  htmlFor="report-employee"
                  className="text-xs font-medium text-muted"
                >
                  Select employee
                </label>
                <select
                  id="report-employee"
                  value={selectedEmployee}
                  onChange={(event) =>
                    setSelectedEmployee(event.target.value)
                  }
                  className="rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-red-400"
                >
                  {activeProfiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.full_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {employee ? (
              <>
                <div className="flex flex-col gap-4 rounded-2xl border border-line bg-gray-50/70 p-4 sm:flex-row sm:items-center">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gray-900 text-lg font-bold text-white">
                    {getInitials(employee.full_name ?? 'Employee')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold text-ink">
                      {employee.full_name}
                    </h3>
                    <p className="mt-1 text-xs text-muted">
                      {employee.designation || 'Team member'}
                      {employee.department_id
                        ? ` · ${
                            departments.find(
                              (department) =>
                                department.id === employee.department_id,
                            )?.name ?? ''
                          }`
                        : ''}
                    </p>
                  </div>
                  <button
                    onClick={() => void exportCurrentTab()}
                    className="rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-red-700"
                  >
                    Download employee report
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <StatCard
                    label="OKR Progress"
                    value={formatPercent(employeeProgress)}
                    description="Individual objective progress"
                    icon="🎯"
                  />
                  <StatCard
                    label="Tasks Completed"
                    value={employeeCompletedTasks.length}
                    description={`Out of ${employeeTasks.length} tasks in period`}
                    icon="✓"
                  />
                  <StatCard
                    label="Milestones"
                    value={employeeMilestones.filter(
                      (milestone) =>
                        milestone.approval_status === 'approved',
                    ).length}
                    description="Approved milestones in period"
                    icon="🏆"
                  />
                  <StatCard
                    label="Individual Objectives"
                    value={employeeObjectives.length}
                    description="Objectives in selected period"
                    icon="📌"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <ChartCard
                    title="Individual Performance Dimensions"
                    description="A summary of this employee’s OKR, task and milestone activity."
                  >
                    <RadarChart values={employeeRadar} />
                  </ChartCard>

                  <ChartCard
                    title="Individual OKR Completion"
                    description="Average progress from measurable key results, with status fallback where targets are unavailable."
                  >
                    <DonutChart value={employeeProgress} label="OKR progress" />
                  </ChartCard>
                </div>

                <ChartCard
                  title="Employee Activity Calendar"
                  description="Daily completed tasks for this employee. Hover over a highlighted date to see the date and number of tasks completed."
                >
                  <CalendarHeatmap data={employeeCalendarActivity} />
                </ChartCard>

                <ChartCard
                  title="Recent Activity"
                  description="Tasks completed and milestones achieved during the selected period."
                >
                  <Heatmap data={employeeActivity} />
                </ChartCard>

                <section className="overflow-hidden rounded-2xl border border-line bg-white">
                  <div className="border-b border-line p-4">
                    <h3 className="text-sm font-bold text-ink">
                      Individual Objectives
                    </h3>
                    <p className="mt-1 text-xs text-muted">
                      Objective progress based on key-result measurements where available.
                    </p>
                  </div>

                  <div className="divide-y divide-gray-100">
                    {employeeObjectives.map((objective) => {
                      const progress = getIndividualObjectiveProgress(
                        objective,
                        individualKeyResults,
                      )

                      const objectiveKeyResults =
                        individualKeyResults.filter(
                          (kr) =>
                            kr.individual_objective_id === objective.id,
                        )

                      return (
                        <div key={objective.id} className="p-4">
                          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                            <div className="min-w-0">
                              <h4 className="text-sm font-semibold text-ink">
                                {objective.title}
                              </h4>
                              <p className="mt-1 text-xs text-muted">
                                {objective.quarter
                                  ? `${objective.quarter} · `
                                  : ''}
                                {objective.status ?? 'Active'}
                              </p>
                            </div>
                            <span className="shrink-0 text-sm font-bold text-ink">
                              {formatPercent(progress)}
                            </span>
                          </div>

                          <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
                            <div
                              className="h-full rounded-full bg-red-500"
                              style={{ width: `${progress}%` }}
                            />
                          </div>

                          {objectiveKeyResults.length > 0 && (
                            <div className="mt-3 space-y-2">
                              {objectiveKeyResults.map((kr) => {
                                const target = safeNumber(kr.target_value)
                                const actual = safeNumber(kr.actual_value)
                                const krProgress =
                                  target > 0
                                    ? clamp((actual / target) * 100)
                                    : null

                                return (
                                  <div
                                    key={kr.id}
                                    className="flex flex-wrap items-center justify-between gap-2 text-xs"
                                  >
                                    <span className="text-muted">
                                      {kr.title}
                                    </span>
                                    <span className="font-medium text-ink">
                                      {krProgress !== null
                                        ? `${actual} / ${target} ${kr.measurement_label ?? ''} · ${Math.round(krProgress)}%`
                                        : 'No numeric target'}
                                    </span>
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })}

                    {!employeeObjectives.length && (
                      <div className="px-4 py-8 text-center text-xs text-muted">
                        No individual objectives found for this employee in the selected period.
                      </div>
                    )}
                  </div>
                </section>
              </>
            ) : (
              <div className="rounded-2xl border border-line bg-gray-50 p-8 text-center text-sm text-muted">
                No active employees are available.
              </div>
            )}
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[11px] text-muted">
          <span>HELM · Otomatiks Executive Management</span>
          <span>
            Reports are based on the data currently accessible to your account.
          </span>
        </div>
      </div>
    </div>
  )
}