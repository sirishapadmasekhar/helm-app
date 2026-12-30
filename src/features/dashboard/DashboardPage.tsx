
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Target,
  ListChecks,
  Users2,
  Trophy,
  Flag,
  Building2,
  AlertCircle,
  CheckCircle2,
  Circle,
  MapPin,
  Video,
  ChevronRight,
} from 'lucide-react'

import { useAuth } from '@/features/auth/AuthProvider'
import { supabase } from '@/services/supabase/client'
import { fetchDepartments } from '@/services/supabase/profiles.repo'
import { Panel, Empty } from '@/components/dashboard/Panel'
import { ROLE_LABEL } from '@/components/navigation/nav'

type CalendarEvent = {
  id: string
  title: string
  description: string | null
  start_at: string
  end_at: string
  location: string | null
  meeting_link: string | null
  event_type: string
  status: string
}

type MeetingRequest = {
  id: string
  title: string
  agenda: string | null
  preferred_start_at: string
  duration_minutes: number
  status: string
}

type CompanyGoal = {
  id: string
  title: string
  description: string | null
  target_value: number | null
  target_unit: string | null
  year: number
  status: string
}

type Task = {
  id: string
  title: string
  due_date: string | null
  status: string
  progress_percentage: number
}

type MeetingAction = {
  id: string
  description: string
  due_date: string | null
  status: string
}

type Milestone = {
  id: string
  title: string
  description: string | null
  achieved_at: string
}

const today = new Date()

const dateLabel = today.toLocaleDateString('en-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const greeting = () => {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

const localDateKey = (date: Date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const startOfToday = new Date()
startOfToday.setHours(0, 0, 0, 0)

const startOfTomorrow = new Date(startOfToday)
startOfTomorrow.setDate(startOfTomorrow.getDate() + 1)

const formatTime = (value: string) =>
  new Date(value).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  })

const formatDate = (value: string) =>
  new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  })

const isOverdue = (value: string | null) =>
  !!value && value < localDateKey(today)

const statusLabel = (status: string): string =>
  status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c: string) => c.toUpperCase())
function SectionHeading({
  title,
  to,
  action = 'View all',
}: {
  title: string
  to: string
  action?: string
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="font-display text-base font-semibold">{title}</h2>
      <Link
        to={to}
        className="flex shrink-0 items-center gap-1 text-xs font-medium text-muted transition hover:text-ink"
      >
        {action}
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  )
}

function MetricCard({
  label,
  value,
  detail,
  to,
  icon: Icon,
}: {
  label: string
  value: string | number
  detail: string
  to: string
  icon: typeof Target
}) {
  return (
    <Link
      to={to}
      className="group rounded-2xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-muted">{label}</span>
        <Icon className="h-4 w-4 text-muted transition group-hover:text-ink" />
      </div>
      <div className="mt-3 font-display text-3xl font-semibold tabular-nums">
        {value}
      </div>
      <div className="mt-1 text-xs text-muted">{detail}</div>
    </Link>
  )
}

export function DashboardPage() {
  const { profile } = useAuth()

  if (!profile) return null

  const admin = profile.role === 'founder' || profile.role === 'pa'
  const year = new Date().getFullYear()

  const departments = useQuery({
    queryKey: ['departments'],
    queryFn: fetchDepartments,
  })

  const schedule = useQuery({
    queryKey: ['dashboard', 'schedule', profile.id, localDateKey(today)],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('founder_calendar_events')
        .select('*')
        .gte('start_at', startOfToday.toISOString())
        .lt('start_at', startOfTomorrow.toISOString())
        .neq('status', 'cancelled')
        .order('start_at', { ascending: true })

      if (error) throw error
      return (data ?? []) as CalendarEvent[]
    },
  })

  const requests = useQuery({
    queryKey: ['dashboard', 'meeting-requests', profile.id, profile.role],
    enabled: admin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('founder_meeting_requests')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
        .limit(5)

      if (error) throw error
      return (data ?? []) as MeetingRequest[]
    },
  })

  const myRequests = useQuery({
    queryKey: ['dashboard', 'my-meeting-requests', profile.id],
    enabled: !admin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('founder_meeting_requests')
        .select('*')
        .eq('requested_by', profile.id)
        .order('created_at', { ascending: false })
        .limit(5)

      if (error) throw error
      return (data ?? []) as MeetingRequest[]
    },
  })

  const goals = useQuery({
    queryKey: ['dashboard', 'company-goals', year],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('founder_company_goals')
        .select('*')
        .eq('year', year)
        .order('sort_order', { ascending: true })

      if (error) throw error
      return (data ?? []) as CompanyGoal[]
    },
  })

  const tasks = useQuery({
    queryKey: ['dashboard', 'my-tasks', profile.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('founder_tasks')
        .select('*')
        .eq('user_id', profile.id)
        .neq('status', 'completed')
        .order('due_date', { ascending: true })
        .limit(6)

      if (error) throw error
      return (data ?? []) as Task[]
    },
  })

  const actions = useQuery({
    queryKey: ['dashboard', 'meeting-actions', profile.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('founder_meeting_actions')
        .select('*')
        .eq('assigned_to', profile.id)
        .neq('status', 'completed')
        .order('due_date', { ascending: true })
        .limit(6)

      if (error) throw error
      return (data ?? []) as MeetingAction[]
    },
  })

  const milestones = useQuery({
    queryKey: ['dashboard', 'milestones'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('founder_milestones')
        .select('*')
        .eq('is_published', true)
        .order('achieved_at', { ascending: false })
        .limit(4)

      if (error) throw error
      return (data ?? []) as Milestone[]
    },
  })

  const overdueTasks = (tasks.data ?? []).filter(task =>
    isOverdue(task.due_date),
  )

  const openActions = actions.data ?? []
  const pendingCount = admin
    ? requests.data?.length ?? 0
    : myRequests.data?.filter(r => r.status === 'pending').length ?? 0

  const metrics = admin
    ? [
        {
          label: 'Company goals',
          value: goals.data?.length ?? '—',
          detail: `Annual goals · ${year}`,
          to: '/company-goals',
          icon: Target,
        },
        {
          label: 'Departments',
          value: departments.data?.length ?? '—',
          detail: 'Organisation-wide',
          to: '/departments',
          icon: Building2,
        },
        {
          label: 'Meeting requests',
          value: requests.data?.length ?? '—',
          detail: 'Awaiting your review',
          to: '/meetings',
          icon: Users2,
        },
        {
          label: 'My open tasks',
          value: tasks.data?.length ?? '—',
          detail: `${overdueTasks.length} overdue`,
          to: '/tasks',
          icon: ListChecks,
        },
      ]
    : [
        {
          label: 'My open tasks',
          value: tasks.data?.length ?? '—',
          detail: `${overdueTasks.length} overdue`,
          to: '/tasks',
          icon: ListChecks,
        },
        {
          label: 'Meeting requests',
          value: pendingCount,
          detail: 'Pending requests',
          to: '/meetings',
          icon: Users2,
        },
        {
          label: 'Departments',
          value: departments.data?.length ?? '—',
          detail: 'Organisation-wide',
          to: '/departments',
          icon: Building2,
        },
        {
          label: 'My goals',
          value: 'View',
          detail: 'Quarterly progress',
          to: '/my-goals',
          icon: Flag,
        },
      ]

  return (
    <div className="mx-auto max-w-7xl space-y-7 px-4 py-6 sm:px-8 sm:py-9">

      {/* Welcome */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-muted">{dateLabel}</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {greeting()}, {profile.full_name.split(' ')[0]}.
          </h1>
          <p className="mt-2 text-sm text-muted">
            {profile.designation || ROLE_LABEL[profile.role]}
            {profile.role === 'core_team' && ' · Core Team'}
            {profile.department_id && departments.data
              ? ` · ${departments.data.find(d => d.id === profile.department_id)?.name ?? ''}`
              : ''}
          </p>
        </div>

        <Link
          to="/calendar"
          className="inline-flex w-fit items-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-medium text-paper transition hover:opacity-90"
        >
          <CalendarDays className="h-4 w-4" />
          Open calendar
          <ArrowRight className="h-4 w-4" />
        </Link>
      </header>

      {/* Metrics */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">
            At a glance
          </p>
          <span className="text-xs text-muted">
            {ROLE_LABEL[profile.role]} overview
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {metrics.map(metric => (
            <MetricCard key={metric.label} {...metric} />
          ))}
        </div>
      </section>

      {/* Main dashboard grid */}
      <div className="grid gap-5 xl:grid-cols-3">

        {/* Schedule */}
        <Panel
          title="Today's schedule"
          connected={schedule.isSuccess}
          className="xl:col-span-2"
        >
          <SectionHeading title="" to="/calendar" action="Full calendar" />

          {schedule.isLoading && (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-line/50" />
              ))}
            </div>
          )}

          {schedule.isError && (
            <p role="alert" className="text-sm text-red-700">
              Could not load today's schedule: {(schedule.error as Error).message}
            </p>
          )}

          {schedule.data?.length === 0 && (
            <div className="rounded-xl bg-paper p-5 text-center">
              <CalendarDays className="mx-auto h-7 w-7 text-muted" />
              <p className="mt-2 text-sm font-medium">Your day is clear.</p>
              <p className="mt-1 text-xs text-muted">No scheduled events for today.</p>
            </div>
          )}

          <div className="space-y-2">
            {schedule.data?.map(event => (
              <Link
                key={event.id}
                to="/calendar"
                className="flex items-start gap-3 rounded-xl border border-line p-3 transition hover:bg-paper"
              >
                <div className="min-w-[65px] pt-0.5">
                  <p className="text-sm font-semibold tabular-nums">
                    {formatTime(event.start_at)}
                  </p>
                  <p className="text-[11px] text-muted">
                    {formatTime(event.end_at)}
                  </p>
                </div>
                <div className="min-w-0 flex-1 border-l border-line pl-3">
                  <p className="truncate text-sm font-medium">{event.title}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted">
                    {event.location
                      ? <><MapPin className="h-3 w-3" />{event.location}</>
                      : <><Clock3 className="h-3 w-3" />{statusLabel(event.event_type)}</>}
                  </p>
                </div>
                {event.meeting_link && <Video className="h-4 w-4 shrink-0 text-muted" />}
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
              </Link>
            ))}
          </div>
        </Panel>

        {/* Meeting requests */}
        <Panel
          title={admin ? 'Meeting requests' : 'My meeting requests'}
          connected={admin ? requests.isSuccess : myRequests.isSuccess}
        >
          <SectionHeading title="" to="/meetings" />

          {(admin ? requests.isLoading : myRequests.isLoading) && (
            <p className="text-sm text-muted">Loading requests…</p>
          )}

          {(admin ? requests.data : myRequests.data)?.length === 0 && (
            <Empty>No meeting requests to display.</Empty>
          )}

          <div className="space-y-3">
            {(admin ? requests.data : myRequests.data)?.map(request => (
              <Link
                key={request.id}
                to="/meetings"
                className="block rounded-xl border border-line p-3 transition hover:bg-paper"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium">{request.title}</p>
                  <span className="shrink-0 rounded-full bg-paper px-2 py-1 text-[10px] text-muted">
                    {statusLabel(request.status)}
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted">
                  {new Date(request.preferred_start_at).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                  })}
                  {' · '}
                  {request.duration_minutes} min
                </p>
              </Link>
            ))}
          </div>

          {admin && (
            <Link to="/meetings" className="mt-4 flex items-center gap-2 text-xs font-medium">
              Review meeting requests <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </Panel>

        {/* Company goals */}
        <Panel
          title={`Company goals · ${year}`}
          connected={goals.isSuccess}
          className="xl:col-span-2"
        >
          <SectionHeading title="" to="/company-goals" />

          {goals.isLoading && <p className="text-sm text-muted">Loading company goals…</p>}

          {goals.data?.length === 0 && (
            <Empty>No company goals have been created for {year} yet.</Empty>
          )}

          <div className="space-y-3">
            {goals.data?.map(goal => (
              <Link
                key={goal.id}
                to="/company-goals"
                className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 transition hover:bg-paper"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{goal.title}</p>
                  <p className="mt-1 text-xs text-muted">
                    {goal.target_value != null
                      ? `Target: ${goal.target_value} ${goal.target_unit ?? ''}`
                      : statusLabel(goal.status)}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
              </Link>
            ))}
          </div>
        </Panel>

        {/* Tasks */}
        <Panel title="My priorities" connected={tasks.isSuccess}>
          <SectionHeading title="" to="/tasks" />

          {tasks.isLoading && <p className="text-sm text-muted">Loading tasks…</p>}

          {tasks.data?.length === 0 && (
            <Empty>You have no open tasks. Enjoy the breathing room.</Empty>
          )}

          <div className="space-y-3">
            {tasks.data?.slice(0, 5).map(task => (
              <Link
                key={task.id}
                to="/tasks"
                className="flex items-start gap-2 rounded-lg py-1"
              >
                {task.status === 'blocked'
                  ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted" />}
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{task.title}</p>
                  <p className={`mt-1 text-xs ${isOverdue(task.due_date) ? 'font-medium text-red-600' : 'text-muted'}`}>
                    {task.due_date
                      ? `${isOverdue(task.due_date) ? 'Overdue · ' : 'Due · '}${formatDate(task.due_date)}`
                      : statusLabel(task.status)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </Panel>

        {/* Departments */}
        <Panel
          title="Departments"
          connected={departments.isSuccess}
          className="xl:col-span-2"
        >
          <SectionHeading title="" to="/departments" />

          {departments.isLoading && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-line/50" />
              ))}
            </div>
          )}

          {departments.isError && (
            <p role="alert" className="text-sm text-red-700">
              Could not load departments: {(departments.error as Error).message}
            </p>
          )}

          {departments.data?.length === 0 && (
            <Empty>No departments returned.</Empty>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {departments.data?.map(department => (
              <Link
                key={department.id}
                to="/departments"
                className="flex min-w-0 items-center gap-2 rounded-xl border border-line p-3 transition hover:bg-paper"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: department.color_hex }}
                />
                <span className="truncate text-xs font-medium">{department.name}</span>
              </Link>
            ))}
          </div>
        </Panel>

        {/* Milestones */}
        <Panel title="Recent milestones" connected={milestones.isSuccess}>
          <SectionHeading title="" to="/milestones" />

          {milestones.isLoading && <p className="text-sm text-muted">Loading milestones…</p>}

          {milestones.data?.length === 0 && (
            <Empty>Published achievements will appear here.</Empty>
          )}

          <div className="space-y-3">
            {milestones.data?.map(milestone => (
              <Link
                key={milestone.id}
                to="/milestones"
                className="flex items-start gap-2 rounded-lg py-1"
              >
                <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">{milestone.title}</p>
                  <p className="mt-1 text-xs text-muted">
                    {new Date(milestone.achieved_at).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </Panel>

        {/* Meeting actions */}
        <Panel
          title="Outstanding action items"
          connected={actions.isSuccess}
          className="xl:col-span-3"
        >
          <SectionHeading title="" to="/meetings" />

          {actions.isLoading && <p className="text-sm text-muted">Loading action items…</p>}

          {actions.data?.length === 0 && (
            <Empty>No outstanding meeting action items assigned to you.</Empty>
          )}

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {openActions.map(action => (
              <Link
                key={action.id}
                to="/meetings"
                className="flex items-start gap-3 rounded-xl border border-line p-3 transition hover:bg-paper"
              >
                <ListChecks className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                <div className="min-w-0">
                  <p className="text-sm">{action.description}</p>
                  <p className={`mt-1 text-xs ${isOverdue(action.due_date) ? 'text-red-600' : 'text-muted'}`}>
                    {action.due_date
                      ? `${isOverdue(action.due_date) ? 'Overdue · ' : 'Due · '}${formatDate(action.due_date)}`
                      : statusLabel(action.status)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      {/* Footer */}
      <footer className="flex flex-col justify-between gap-2 border-t border-line pt-5 text-xs text-muted sm:flex-row">
        <span>HELM · Executive Management Platform</span>
        <span>Lead with clarity.</span>
      </footer>
    </div>
  )
}
