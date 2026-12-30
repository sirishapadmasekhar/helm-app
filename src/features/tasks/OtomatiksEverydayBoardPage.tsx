
import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, CalendarDays, LoaderCircle, Users } from 'lucide-react'
import { supabase } from '@/services/supabase/client'
import { useAuth } from '@/features/auth/AuthProvider'

type Member = {
  id: string
  full_name: string | null
}

type Task = {
  id: string
  user_id: string
  title: string
  description: string | null
  due_date: string | null
  status: string
  priority: string
  steps: { id: string; title: string; is_completed: boolean }[]
}

const colours = [
  { bg: 'bg-slate-50', border: 'border-slate-200', dot: 'bg-slate-500', text: 'text-slate-700' },
  { bg: 'bg-blue-50', border: 'border-blue-200', dot: 'bg-blue-500', text: 'text-blue-800' },
  { bg: 'bg-emerald-50', border: 'border-emerald-200', dot: 'bg-emerald-600', text: 'text-emerald-800' },
  { bg: 'bg-amber-50', border: 'border-amber-200', dot: 'bg-amber-500', text: 'text-amber-800' },
  { bg: 'bg-stone-50', border: 'border-stone-200', dot: 'bg-stone-500', text: 'text-stone-700' },
  { bg: 'bg-indigo-50', border: 'border-indigo-200', dot: 'bg-indigo-500', text: 'text-indigo-800' },
  { bg: 'bg-teal-50', border: 'border-teal-200', dot: 'bg-teal-600', text: 'text-teal-800' },
]

function getColour(id: string) {
  const hash = [...id].reduce((value, char) => value + char.charCodeAt(0), 0)
  return colours[hash % colours.length]
}

export default function OtomatiksEverydayBoardPage() {
  const { profile } = useAuth()
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [memberFilter, setMemberFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('active')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadBoard = useCallback(async () => {
    if (!profile?.id) return
    setLoading(true)
    setError('')

    try {
      const { data: access, error: accessError } = await supabase
        .from('founder_profiles')
        .select('can_view_everyday_board')
        .eq('id', profile.id)
        .single()

      if (accessError) throw accessError

      if (!access?.can_view_everyday_board) {
        setAllowed(false)
        setTasks([])
        setMembers([])
        return
      }

      setAllowed(true)

      const [memberResult, taskResult, stepResult] = await Promise.all([
        supabase
          .from('founder_profiles')
          .select('id, full_name')
          .eq('is_active', true)
          .order('full_name'),

        supabase
          .from('founder_tasks')
          .select('id, user_id, title, description, due_date, status, priority')
          .order('due_date', { ascending: true, nullsFirst: false }),

        supabase
          .from('founder_task_steps')
          .select('id, task_id, title, is_completed')
          .order('sort_order'),
      ])

      if (memberResult.error) throw memberResult.error
      if (taskResult.error) throw taskResult.error
      if (stepResult.error) throw stepResult.error

      const loadedMembers = memberResult.data || []
      const loadedSteps = stepResult.data || []

      setMembers(loadedMembers)
      setTasks((taskResult.data || []).map((task: any) => ({
        ...task,
        priority: task.priority || 'medium',
        steps: loadedSteps.filter(step => step.task_id === task.id),
      })))
    } catch (err: any) {
      setError(err.message || 'Unable to load the everyday board.')
    } finally {
      setLoading(false)
    }
  }, [profile?.id])

  useEffect(() => {
    loadBoard()
  }, [loadBoard])

  const filteredTasks = tasks.filter(task => {
    const matchesMember =
      memberFilter === 'all' || task.user_id === memberFilter

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && task.status === 'active') ||
      (statusFilter === 'completed' &&
        ['completed', 'achieved'].includes(task.status))

    return matchesMember && matchesStatus
  })

  const grouped = members
    .map(member => ({
      member,
      tasks: filteredTasks.filter(task => task.user_id === member.id),
    }))
    .filter(group => group.tasks.length > 0)

  if (loading) {
    return (
      <div className="flex justify-center py-20 text-muted">
        <LoaderCircle className="animate-spin" size={22} />
      </div>
    )
  }

  if (allowed === false) {
    return (
      <div className="rounded-2xl border border-line bg-white p-8 text-center">
        <AlertCircle className="mx-auto text-muted" size={28} />
        <h2 className="mt-3 font-semibold text-ink">Access restricted</h2>
        <p className="mt-1 text-sm text-muted">
          You do not have permission to view the Otomatiks Everyday Board.
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-muted">
          Team execution
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
          Otomatiks Everyday Board
        </h1>
        <p className="mt-1 text-sm text-muted">
          A read-only overview of what each team member is working on.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <label className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2">
          <Users size={16} className="text-muted" />
          <select
            value={memberFilter}
            onChange={event => setMemberFilter(event.target.value)}
            className="bg-transparent text-sm outline-none"
          >
            <option value="all">All team members</option>
            {members.map(member => (
              <option key={member.id} value={member.id}>
                {member.full_name || 'Unnamed member'}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2">
          <CalendarDays size={16} className="text-muted" />
          <select
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
            className="bg-transparent text-sm outline-none"
          >
            <option value="active">Active tasks</option>
            <option value="completed">Completed tasks</option>
            <option value="all">All tasks</option>
          </select>
        </label>
      </div>

      {grouped.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white p-12 text-center text-sm text-muted">
          No tasks match these filters.
        </div>
      ) : (
        <div className="space-y-7">
          {grouped.map(({ member, tasks: memberTasks }) => {
            const colour = getColour(member.id)

            return (
              <section key={member.id} className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className={`h-3 w-3 rounded-full ${colour.dot}`} />
                  <h2 className="font-semibold text-ink">
                    {member.full_name || 'Team member'}
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-muted">
                    {memberTasks.length} tasks
                  </span>
                  <div className="h-px flex-1 bg-line" />
                </div>

                <div className="grid gap-3 xl:grid-cols-2">
                  {memberTasks.map(task => {
                    const done = task.steps.filter(step => step.is_completed).length

                    return (
                      <article
                        key={task.id}
                        className={`rounded-2xl border p-4 ${colour.bg} ${colour.border}`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3 className="font-semibold text-ink">
                            {task.title}
                          </h3>
                          <span className={`rounded-full bg-white/80 px-2 py-1 text-xs font-semibold ${colour.text}`}>
                            {task.status}
                          </span>
                        </div>

                        {task.description && (
                          <p className="mt-2 whitespace-pre-wrap text-sm text-muted">
                            {task.description}
                          </p>
                        )}

                        <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
                          <span>
                            Due: {task.due_date || 'Not scheduled'}
                          </span>
                          <span>
                            Priority: {task.priority}
                          </span>
                          <span>
                            Steps: {done}/{task.steps.length}
                          </span>
                        </div>

                        {task.steps.length > 0 && (
                          <div className="mt-3 space-y-1 border-t border-white/80 pt-3">
                            {task.steps.map(step => (
                              <div
                                key={step.id}
                                className={`text-xs ${
                                  step.is_completed
                                    ? 'text-muted line-through'
                                    : 'text-ink'
                                }`}
                              >
                                {step.is_completed ? '✓' : '○'} {step.title}
                              </div>
                            ))}
                          </div>
                        )}
                      </article>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
