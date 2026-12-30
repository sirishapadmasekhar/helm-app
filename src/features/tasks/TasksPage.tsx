
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Plus,
  CalendarDays,
  X,
  Pencil,
  Trash2,
  Check,
  Circle,
  Trophy,
  ListChecks,
  LoaderCircle,
  AlertCircle,
  Save,
  Menu,
  ChevronDown,
} from 'lucide-react'

import { supabase } from '@/services/supabase/client'
import { useAuth } from '@/features/auth/AuthProvider'

type TaskStatus = 'active' | 'completed'
type Priority = 'high' | 'medium' | 'low'

type ViewMode =
  | 'all'
  | 'overdue'
  | 'today'
  | 'tomorrow'
  | 'this-week'
  | 'later'
  | 'completed'

type TaskStep = {
  id: string
  task_id?: string
  title: string
  is_completed: boolean
  completed_at?: string | null
  sort_order: number
}

type TaskMilestone = {
  id: string
}

type Task = {
  id: string
  user_id: string
  title: string
  description: string | null
  due_date: string | null
  status: TaskStatus
  priority: Priority
  is_my_day: boolean
  my_day_date: string | null
  created_at: string
  updated_at: string
  completed_at: string | null
  sort_order: number
  steps: TaskStep[]
  milestone: TaskMilestone | null
}

type TaskForm = {
  title: string
  description: string
  due_date: string
  status: TaskStatus
  priority: Priority
  is_my_day: boolean
  my_day_date: string
  steps: TaskStep[]
  mark_as_milestone: boolean
  milestone_notes: string
  department_objective_id: string
}

const STATUS_OPTIONS: TaskStatus[] = ['active', 'completed']

const PRIORITY_OPTIONS: Priority[] = ['high', 'medium', 'low']

const PRIORITY_STYLE: Record<Priority, string> = {
  high: 'bg-red-50 text-red-700 border-red-200',
  medium: 'bg-amber-50 text-amber-800 border-amber-200',
  low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
}

const STATUS_STYLE: Record<TaskStatus, string> = {
  active: 'bg-blue-100 text-blue-700',
  completed: 'bg-emerald-100 text-emerald-700',
}

const todayISO = () => {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const dateOnly = (date: Date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const getWeekStart = (date: Date) => {
  const result = new Date(date)
  const day = result.getDay()
  result.setDate(result.getDate() + (day === 0 ? -6 : 1 - day))
  result.setHours(0, 0, 0, 0)
  return result
}

const getWeekEnd = (date: Date) => {
  const result = getWeekStart(date)
  result.setDate(result.getDate() + 5)
  return result
}

const formatDate = (value: string | null) => {
  if (!value) return 'No due date'

  return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const formatShortDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  })

const emptyTask = (): TaskForm => ({
  title: '',
  description: '',
  due_date: '',
  status: 'active',
  priority: 'medium',
  is_my_day: false,
  my_day_date: todayISO(),
  steps: [],
  mark_as_milestone: false,
  milestone_notes: '',
  department_objective_id: '',
})

export function TasksPage() {
  const { profile } = useAuth()
  const currentProfileId = profile?.id

  const [view, setView] = useState<ViewMode>('all')
  const [selectedCompletedMonth, setSelectedCompletedMonth] = useState('all')
  const [navigationOpen, setNavigationOpen] = useState(false)

  const [tasks, setTasks] = useState<Task[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [sundayPopupOpen, setSundayPopupOpen] = useState(false)
  const [pendingSundayDate, setPendingSundayDate] = useState('')
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [form, setForm] = useState<TaskForm>(emptyTask())
  const [stepDraft, setStepDraft] = useState('')

  const today = todayISO()

  // --------------------------------------------------
  // LOAD TASKS
  // --------------------------------------------------

  const loadData = useCallback(async () => {
    if (!currentProfileId) return

    setLoading(true)
    setError('')

    try {
      const [
        taskResult,
        stepResult,
        milestoneResult,
      ] = await Promise.all([
        supabase
          .from('founder_tasks')
          .select('*')
          .eq('user_id', currentProfileId)
          .order('due_date', {
            ascending: true,
            nullsFirst: false,
          })
          .order('created_at', { ascending: false }),

        supabase
          .from('founder_task_steps')
          .select('*')
          .order('sort_order', { ascending: true }),

        supabase
          .from('founder_milestones')
          .select('id, task_id')
          .not('task_id', 'is', null),
      ])

      if (taskResult.error) throw taskResult.error
      if (stepResult.error) throw stepResult.error

      const steps = stepResult.data || []
      const milestoneRows = milestoneResult.error
        ? []
        : milestoneResult.data || []

      const stepMap = new Map<string, TaskStep[]>()

      steps.forEach((step: TaskStep) => {
        const existing = stepMap.get(step.task_id || '') || []
        existing.push(step)
        stepMap.set(step.task_id || '', existing)
      })

      const milestoneMap = new Map<string, TaskMilestone>()

      milestoneRows.forEach((milestone: any) => {
        if (milestone.task_id) {
          milestoneMap.set(milestone.task_id, { id: milestone.id })
        }
      })

      const mappedTasks: Task[] = (taskResult.data || []).map(
        (task: any) => ({
          ...task,
          status: task.status === 'completed' ? 'completed' : 'active',
          priority: task.priority || 'medium',
          is_my_day: Boolean(task.is_my_day),
          steps: stepMap.get(task.id) || [],
          milestone: milestoneMap.get(task.id) || null,
        }),
      )

      setTasks(mappedTasks)
    } catch (err: any) {
      setError(err.message || 'Unable to load tasks.')
    } finally {
      setLoading(false)
    }
  }, [currentProfileId])

  useEffect(() => {
    loadData()
  }, [loadData])

  // --------------------------------------------------
  // TASK EDITOR
  // --------------------------------------------------

  const openNewTask = (initialDueDate?: string) => {
    setEditingTask(null)
    setForm({
      ...emptyTask(),
      due_date: initialDueDate || '',
      is_my_day: Boolean(initialDueDate && initialDueDate === todayISO()),
      my_day_date: initialDueDate || todayISO(),
    })
    setStepDraft('')
    setError('')
    setModalOpen(true)
  }

  const openEditTask = (task: Task) => {
    if (task.user_id !== currentProfileId) return

    setEditingTask(task)

    setForm({
      title: task.title,
      description: task.description || '',
      due_date: task.due_date || '',
      status: task.status,
      priority: task.priority || 'medium',
      is_my_day: task.is_my_day,
      my_day_date: task.my_day_date || today,
      steps: task.steps.map(step => ({ ...step })),
      mark_as_milestone:
        Boolean(task.milestone) && task.status === 'completed',
      milestone_notes: '',
      department_objective_id: '',
    })

    setStepDraft('')
    setError('')
    setModalOpen(true)
  }

  // --------------------------------------------------
  // STEP EDITING
  // --------------------------------------------------

  const addStep = () => {
    const title = stepDraft.trim()
    if (!title) return

    setForm(previous => ({
      ...previous,
      steps: [
        ...previous.steps,
        {
          id: `new-${crypto.randomUUID()}`,
          title,
          is_completed: false,
          completed_at: null,
          sort_order: previous.steps.length,
        },
      ],
    }))

    setStepDraft('')
  }

  const updateStepTitle = (id: string, title: string) => {
    setForm(previous => ({
      ...previous,
      steps: previous.steps.map(step =>
        step.id === id ? { ...step, title } : step,
      ),
    }))
  }

  const removeStepFromForm = (id: string) => {
    setForm(previous => ({
      ...previous,
      steps: previous.steps.filter(step => step.id !== id),
    }))
  }

  const saveSteps = async (
    taskId: string,
    currentSteps: TaskStep[],
  ) => {
    const existingSteps =
      tasks.find(task => task.id === taskId)?.steps || []

    const retainedIds = currentSteps
      .filter(step => !step.id.startsWith('new-'))
      .map(step => step.id)

    const removedIds = existingSteps
      .filter(step => !retainedIds.includes(step.id))
      .map(step => step.id)

    if (removedIds.length > 0) {
      const { error: deleteError } = await supabase
        .from('founder_task_steps')
        .delete()
        .in('id', removedIds)

      if (deleteError) throw deleteError
    }

    for (let index = 0; index < currentSteps.length; index++) {
      const step = currentSteps[index]

      if (!step.title.trim()) {
        throw new Error('A task step cannot have an empty title.')
      }

      const payload = {
        title: step.title.trim(),
        sort_order: index,
        is_completed: step.is_completed,
        completed_at: step.is_completed
          ? step.completed_at || new Date().toISOString()
          : null,
      }

      if (step.id.startsWith('new-')) {
        const { error: insertError } = await supabase
          .from('founder_task_steps')
          .insert({
            task_id: taskId,
            ...payload,
          })

        if (insertError) throw insertError
      } else {
        const { error: updateError } = await supabase
          .from('founder_task_steps')
          .update(payload)
          .eq('id', step.id)
          .eq('task_id', taskId)

        if (updateError) throw updateError
      }
    }
  }

  // --------------------------------------------------
  // COMPLETION VALIDATION
  // --------------------------------------------------

  const validateCompletion = (steps: TaskStep[]) => {
    if (steps.length === 0) {
      return 'Add at least one task step before completing this task.'
    }

    const completed = steps.filter(step => step.is_completed).length

    if (completed !== steps.length) {
      return `This task has unfinished steps (${completed}/${steps.length}). Please complete all steps first.`
    }

    return null
  }

  // --------------------------------------------------
  // MILESTONE BACKEND
  // --------------------------------------------------

  const syncTaskMilestone = async (
    taskId: string,
    title: string,
    description: string,
    shouldBeMilestone: boolean,
  ) => {
    const existing = tasks.find(task => task.id === taskId)?.milestone

    if (!shouldBeMilestone) {
      if (!existing) return

      const { error: deleteError } = await supabase
        .from('founder_milestones')
        .delete()
        .eq('id', existing.id)

      if (deleteError) throw deleteError
      return
    }

    if (existing) return

    const { error: insertError } = await supabase
      .from('founder_milestones')
      .insert({
        user_id: currentProfileId,
        task_id: taskId,
        title,
        description: description || null,
        milestone_notes: null,
        department_objective_id: null,
        company_goal_id: null,
        quarterly_goal_id: null,
        achieved_at: new Date().toISOString(),
        is_published: true,
        approval_status: 'approved',
      })

    if (insertError) throw insertError
  }

  // --------------------------------------------------
  // SAVE TASK
  // --------------------------------------------------

  const handleSaveTask = async () => {
    if (!currentProfileId) {
      setError('Your profile could not be identified. Please sign in again.')
      return
    }

    if (!form.title.trim()) {
      setError('Please enter a task title.')
      return
    }

    const finalStatus = form.status

    if (finalStatus === 'completed') {
      const validation = validateCompletion(form.steps)

      if (validation) {
        setError(validation)
        return
      }
    }

    if (form.steps.some(step => !step.title.trim())) {
      setError('Please give every task step a title.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const temporaryStatus: TaskStatus =
        finalStatus === 'completed' ? 'active' : finalStatus

      const taskPayload = {
        user_id: currentProfileId,
        quarterly_goal_id: null,
        title: form.title.trim(),
        description: form.description.trim() || null,
        due_date: form.due_date || null,
        status: temporaryStatus,
        priority: form.priority,
        is_my_day: false,
        my_day_date: null,
        completed_at: null,
        updated_at: new Date().toISOString(),
      }

      let taskId = editingTask?.id

      if (editingTask) {
        if (editingTask.user_id !== currentProfileId) {
          throw new Error('You can only edit your own tasks.')
        }

        const { error: updateError } = await supabase
          .from('founder_tasks')
          .update(taskPayload)
          .eq('id', editingTask.id)
          .eq('user_id', currentProfileId)

        if (updateError) throw updateError
      } else {
        const { data, error: insertError } = await supabase
          .from('founder_tasks')
          .insert(taskPayload)
          .select('id')
          .single()

        if (insertError) throw insertError
        taskId = data.id
      }

      if (!taskId) {
        throw new Error('Unable to identify the saved task.')
      }

      await saveSteps(taskId, form.steps)

      if (finalStatus === 'completed') {
        const { error: finalStatusError } = await supabase
          .from('founder_tasks')
          .update({
            status: 'completed',
            completed_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', taskId)
          .eq('user_id', currentProfileId)

        if (finalStatusError) throw finalStatusError
      }

      const shouldShareAsMilestone =
        finalStatus === 'completed' && form.mark_as_milestone

      await syncTaskMilestone(
        taskId,
        form.title.trim(),
        form.description.trim(),
        shouldShareAsMilestone,
      )

      setModalOpen(false)

      setSuccess(
        shouldShareAsMilestone
          ? 'Completed task shared as a milestone.'
          : editingTask?.milestone
            ? 'Task saved and removed from Milestones.'
            : 'Task saved successfully.',
      )

      await loadData()
    } catch (err: any) {
      setError(err.message || 'Unable to save task.')
    } finally {
      setSaving(false)
    }
  }

  // --------------------------------------------------
  // DELETE TASK
  // --------------------------------------------------

  const deleteTask = async (task: Task) => {
    if (!currentProfileId || task.user_id !== currentProfileId) return

    const confirmed = window.confirm(
      `Permanently delete "${task.title}"? This will also delete its task steps and any milestone record linked to this task. This action cannot be undone.`,
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    try {
      const { error: stepError } = await supabase
        .from('founder_task_steps')
        .delete()
        .eq('task_id', task.id)

      if (stepError) throw stepError

      const { error: milestoneError } = await supabase
        .from('founder_milestones')
        .delete()
        .eq('task_id', task.id)
        .eq('user_id', currentProfileId)

      if (milestoneError) throw milestoneError

      const { data: deletedRows, error: taskError } = await supabase
        .from('founder_tasks')
        .delete()
        .eq('id', task.id)
        .eq('user_id', currentProfileId)
        .select('id')

      if (taskError) throw taskError

      if (!deletedRows || deletedRows.length === 0) {
        throw new Error(
          'The task was not deleted. Check the founder_tasks DELETE policy (RLS) and confirm that this task belongs to the signed-in profile.',
        )
      }

      setTasks(previous => previous.filter(item => item.id !== task.id))
      setSuccess('Task permanently deleted.')
    } catch (err: any) {
      setError(err.message || 'Unable to permanently delete task.')
      await loadData()
    }
  }

  // --------------------------------------------------
  // TOGGLE STEP COMPLETION
  // --------------------------------------------------

  const toggleStep = async (task: Task, step: TaskStep) => {
    if (task.user_id !== currentProfileId) return

    const nextValue = !step.is_completed
    const completedAt = nextValue
      ? new Date().toISOString()
      : null

    setTasks(previous =>
      previous.map(item =>
        item.id === task.id
          ? {
              ...item,
              steps: item.steps.map(existing =>
                existing.id === step.id
                  ? {
                      ...existing,
                      is_completed: nextValue,
                      completed_at: completedAt,
                    }
                  : existing,
              ),
            }
          : item,
      ),
    )

    const { error: updateError } = await supabase
      .from('founder_task_steps')
      .update({
        is_completed: nextValue,
        completed_at: completedAt,
      })
      .eq('id', step.id)
      .eq('task_id', task.id)

    if (updateError) {
      setError(updateError.message)
      await loadData()
    }
  }

  // --------------------------------------------------
  // CHANGE STATUS
  // --------------------------------------------------

  const changeStatus = async (
    task: Task,
    status: TaskStatus,
  ) => {
    if (task.user_id !== currentProfileId) return

    if (status === 'completed') {
      const validation = validateCompletion(task.steps)

      if (validation) {
        setError(validation)
        return
      }
    }

    const { error: updateError } = await supabase
      .from('founder_tasks')
      .update({
        status,
        completed_at:
          status === 'completed'
            ? new Date().toISOString()
            : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', task.id)
      .eq('user_id', currentProfileId)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setSuccess('Task status updated.')
    await loadData()
  }

  const changePriority = async (
    task: Task,
    priority: Priority,
  ) => {
    if (task.user_id !== currentProfileId) return

    const { error: updateError } = await supabase
      .from('founder_tasks')
      .update({
        priority,
        updated_at: new Date().toISOString(),
      })
      .eq('id', task.id)
      .eq('user_id', currentProfileId)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setTasks(previous =>
      previous.map(item =>
        item.id === task.id ? { ...item, priority } : item,
      ),
    )
  }

  // --------------------------------------------------
  // AUTOMATIC DATE-BASED TASK CATEGORIES
  // --------------------------------------------------

  const getTaskCategory = useCallback((task: Task): ViewMode | 'unscheduled' => {
    if (!task.due_date) return 'unscheduled'
    if (task.due_date < today) return 'overdue'
    if (task.due_date === today) return 'today'

    const tomorrowDate = new Date(`${today}T00:00:00`)
    tomorrowDate.setDate(tomorrowDate.getDate() + 1)
    const tomorrowISO = dateOnly(tomorrowDate)

    if (task.due_date === tomorrowISO) return 'tomorrow'

    const weekEnd = dateOnly(getWeekEnd(new Date(`${today}T00:00:00`)))
    if (task.due_date <= weekEnd) return 'this-week'

    return 'later'
  }, [today])

  const categoryLabels: Record<ViewMode, string> = {
    all: 'All Planned',
    overdue: 'Overdue',
    today: 'Today',
    tomorrow: 'Tomorrow',
    'this-week': 'This Week',
    later: 'Later',
    completed: 'Completed',
  }

  const navigationOrder: ViewMode[] = [
    'all',
    'overdue',
    'later',
    'completed',
    'today',
    'tomorrow',
    'this-week',
  ]

  const isOpenTask = useCallback(
    (task: Task) => task.status !== 'completed',
    [],
  )

  const completedMonthOptions = useMemo(() => {
    const months = new Map<string, string>()

    tasks
      .filter(task => task.status === 'completed')
      .forEach(task => {
        const completedDate = task.completed_at || task.updated_at
        if (!completedDate) return

        const date = new Date(completedDate)
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
        const label = date.toLocaleDateString('en-IN', {
          month: 'long',
          year: 'numeric',
        })

        months.set(key, label)
      })

    return Array.from(months.entries()).sort(([a], [b]) => b.localeCompare(a))
  }, [tasks])

  const visibleTasks = useMemo(() => {
    let result = view === 'completed'
      ? tasks.filter(task => task.status === 'completed')
      : tasks.filter(isOpenTask)

    if (view !== 'all' && view !== 'completed') {
      result = result.filter(task => getTaskCategory(task) === view)
    }

    if (view === 'completed' && selectedCompletedMonth !== 'all') {
      result = result.filter(task => {
        const completedDate = task.completed_at || task.updated_at
        if (!completedDate) return false

        const date = new Date(completedDate)
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

        return key === selectedCompletedMonth
      })
    }

    return result.sort((a, b) => {
      const aDate = view === 'completed'
        ? (a.completed_at || a.updated_at)
        : a.due_date

      const bDate = view === 'completed'
        ? (b.completed_at || b.updated_at)
        : b.due_date

      if (aDate && bDate && aDate !== bDate) {
        return view === 'completed'
          ? bDate.localeCompare(aDate)
          : aDate.localeCompare(bDate)
      }

      if (aDate && !bDate) return -1
      if (!aDate && bDate) return 1

      return a.title.localeCompare(b.title)
    })
  }, [
    tasks,
    view,
    selectedCompletedMonth,
    getTaskCategory,
    isOpenTask,
  ])

  const groupedTasks = useMemo(() => {
    const groups = new Map<string, Task[]>()

    visibleTasks.forEach(task => {
      let key = task.due_date || 'No date set'

      if (view === 'completed') {
        const completedDate = task.completed_at || task.updated_at

        if (completedDate) {
          const date = new Date(completedDate)
          key = date.toLocaleDateString('en-IN', {
            month: 'long',
            year: 'numeric',
          })
        } else {
          key = 'Completion date unavailable'
        }
      }

      const group = groups.get(key) || []
      group.push(task)
      groups.set(key, group)
    })

    return Array.from(groups.entries()).sort(([a], [b]) => {
      if (view === 'completed') {
        const aDate = new Date(a).getTime()
        const bDate = new Date(b).getTime()
        return bDate - aDate
      }

      if (a === 'No date set') return 1
      if (b === 'No date set') return -1

      return a.localeCompare(b)
    })
  }, [visibleTasks, view])

  const categoryCounts = useMemo(() => {
    const openTasks = tasks.filter(isOpenTask)

    const counts: Record<ViewMode, number> = {
      all: openTasks.length,
      overdue: 0,
      today: 0,
      tomorrow: 0,
      'this-week': 0,
      later: 0,
      completed: tasks.filter(task => task.status === 'completed').length,
    }

    openTasks.forEach(task => {
      const category = getTaskCategory(task)

      if (category !== 'unscheduled') {
        counts[category] += 1
      }
    })

    return counts
  }, [tasks, getTaskCategory, isOpenTask])

  // --------------------------------------------------
  // TASK CARD
  // --------------------------------------------------

  const renderTaskCard = (task: Task) => {
    const completedSteps = task.steps.filter(step => step.is_completed).length
    const totalSteps = task.steps.length
    const progress = totalSteps
      ? Math.round((completedSteps / totalSteps) * 100)
      : 0

    const isOwner = task.user_id === currentProfileId

    return (
      <article
        key={task.id}
        className={`w-full border bg-white px-3 py-3 transition-colors hover:bg-slate-50 sm:px-4 ${
          task.milestone
            ? 'border-violet-400 ring-1 ring-inset ring-violet-100'
            : 'border-line'
        }`}
      >
        <div className="flex min-w-0 flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <h3
                  className={`truncate text-sm font-semibold text-ink ${
                    task.status === 'completed' ? 'line-through opacity-60' : ''
                  }`}
                >
                  {task.title}
                </h3>

                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_STYLE[task.priority]}`}
                >
                  {task.priority.toUpperCase()}
                </span>

                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${STATUS_STYLE[task.status]}`}
                >
                  {task.status.toUpperCase()}
                </span>

                {task.milestone && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                    <Trophy size={11} /> Milestone
                  </span>
                )}
              </div>

              {task.description && (
                <p
                  className="mt-1 truncate text-xs text-muted"
                  title={task.description}
                >
                  {task.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted lg:min-w-[150px]">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <CalendarDays size={13} />
              {view === 'completed'
                ? `Completed ${formatDate((task.completed_at || task.updated_at || '').slice(0, 10) || null)}`
                : formatDate(task.due_date)}
            </span>

            {totalSteps > 0 && (
              <span
                className="whitespace-nowrap"
                title={`${completedSteps} of ${totalSteps} steps complete`}
              >
                <ListChecks size={13} className="mr-1 inline" />
                {completedSteps}/{totalSteps} steps · {progress}%
              </span>
            )}
          </div>

          {isOwner && (
            <div className="flex shrink-0 items-center gap-1 border-t border-line pt-2 lg:border-l lg:border-t-0 lg:pl-3 lg:pt-0">
              <label className="sr-only" htmlFor={`status-${task.id}`}>
                Status
              </label>

              <select
                id={`status-${task.id}`}
                value={task.status}
                onChange={event =>
                  changeStatus(task, event.target.value as TaskStatus)
                }
                className="max-w-[105px] rounded-lg border border-line bg-white px-2 py-1.5 text-xs"
              >
                {STATUS_OPTIONS.map(status => (
                  <option key={status} value={status}>
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </option>
                ))}
              </select>

              <label className="sr-only" htmlFor={`priority-${task.id}`}>
                Priority
              </label>

              <select
                id={`priority-${task.id}`}
                value={task.priority}
                onChange={event =>
                  changePriority(task, event.target.value as Priority)
                }
                className={`max-w-[95px] rounded-lg border px-2 py-1.5 text-xs font-semibold ${PRIORITY_STYLE[task.priority]}`}
              >
                {PRIORITY_OPTIONS.map(priority => (
                  <option key={priority} value={priority}>
                    {priority.charAt(0).toUpperCase() + priority.slice(1)}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => openEditTask(task)}
                title="Edit task"
                className="rounded-lg p-2 text-muted hover:bg-slate-200 hover:text-ink"
              >
                <Pencil size={15} />
              </button>

              <button
                type="button"
                onClick={() => deleteTask(task)}
                title="Delete task"
                className="rounded-lg p-2 text-muted hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 size={15} />
              </button>
            </div>
          )}
        </div>

        {totalSteps > 0 && isOwner && (
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-2">
            {task.steps.map(step => (
              <button
                key={step.id}
                type="button"
                onClick={() => toggleStep(task, step)}
                className="inline-flex items-center gap-1.5 text-left text-xs text-muted hover:text-ink"
              >
                {step.is_completed ? (
                  <Check size={13} className="text-emerald-600" />
                ) : (
                  <Circle size={13} className="text-slate-400" />
                )}

                <span className={step.is_completed ? 'line-through opacity-60' : ''}>
                  {step.title}
                </span>
              </button>
            ))}
          </div>
        )}
      </article>
    )
  }

  // --------------------------------------------------
  // PAGE
  // --------------------------------------------------

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 pb-12 pt-20 sm:px-6 sm:pt-24 lg:px-8 lg:pt-28">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
            Execution management
          </p>

          <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
            My Tasks
          </h1>

          <p className="mt-1 text-sm text-muted">
            Organise your work, track progress and manage your priorities.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openNewTask()}
          className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-90"
        >
          <Plus size={17} />
          Add a task
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError('')}
            className="ml-auto"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          <Check size={17} />
          {success}

          <button
            type="button"
            onClick={() => setSuccess('')}
            className="ml-auto"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* HAMBURGER TASK NAVIGATION */}

      <div className="relative w-full">
        <button
          type="button"
          onClick={() => setNavigationOpen(previous => !previous)}
          aria-expanded={navigationOpen}
          aria-controls="task-navigation-list"
          className={`flex w-full items-center justify-between rounded-xl border px-4 py-3.5 transition-colors ${
            navigationOpen
              ? 'border-slate-300 bg-slate-50'
              : 'border-line bg-white hover:bg-slate-50'
          }`}
        >
          <span className="flex items-center gap-3">
            <Menu size={21} className="text-ink" />

            <span className="text-sm font-semibold text-ink">
              {categoryLabels[view]}
            </span>

            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs tabular-nums text-muted">
              {categoryCounts[view]}
            </span>
          </span>

          <ChevronDown
            size={18}
            className={`text-muted transition-transform ${
              navigationOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {navigationOpen && (
          <div
            id="task-navigation-list"
            className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-line bg-white shadow-xl"
          >
            {navigationOrder.map((mode, index) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setView(mode)
                  setNavigationOpen(false)
                }}
                className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm transition-colors ${
                  view === mode
                    ? 'bg-slate-100 font-semibold text-ink'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-ink'
                } ${
                  index !== navigationOrder.length - 1
                    ? 'border-b border-slate-100'
                    : ''
                }`}
              >
                <span className="flex items-center gap-3">
                  {view === mode ? (
                    <Check size={15} className="text-ink" />
                  ) : (
                    <span className="w-[15px]" />
                  )}

                  {categoryLabels[mode]}
                </span>

                <span className="text-xs tabular-nums text-muted">
                  {categoryCounts[mode]}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-3 h-px w-full bg-line" />
      </div>

      {view === 'completed' && (
        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="completed-month-filter"
            className="text-sm font-medium text-muted"
          >
            Filter by month
          </label>

          <select
            id="completed-month-filter"
            value={selectedCompletedMonth}
            onChange={event => setSelectedCompletedMonth(event.target.value)}
            className="min-w-48 rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-violet-400"
          >
            <option value="all">All months</option>

            {completedMonthOptions.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
          <LoaderCircle size={18} className="animate-spin" />
          Loading tasks...
        </div>
      ) : visibleTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white px-6 py-14 text-center">
          <ListChecks size={30} className="mx-auto text-muted" />

          <h3 className="mt-3 font-semibold text-ink">
            No tasks in this view
          </h3>

          <p className="mx-auto mt-1 max-w-md text-sm text-muted">
            {view === 'all'
              ? 'You have not added any planned tasks yet.'
              : view === 'completed'
                ? 'No completed tasks found for this month.'
                : `There are no tasks in ${categoryLabels[view].toLowerCase()}.`}
          </p>

          <button
            type="button"
            onClick={() => openNewTask()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white"
          >
            <Plus size={16} />
            Add a task
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedTasks.map(([date, dateTasks]) => (
            <section key={date} className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-ink">
                  {view === 'completed' ||
                  date === 'No date set' ||
                  date === 'Completion date unavailable'
                    ? date
                    : formatShortDate(date)}
                </h2>

                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-muted">
                  {dateTasks.length}
                </span>

                <div className="h-px flex-1 bg-line" />
              </div>

              <div className="flex flex-col">
                {dateTasks.map(renderTaskCard)}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* CENTRED TASK MODAL */}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-6"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !saving) {
              setModalOpen(false)
            }
          }}
        >
          <div className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  {editingTask ? 'Edit task' : 'Add a task'}
                </h2>

                <p className="mt-0.5 text-xs text-muted">
                  Define the work, due date, priority and steps.
                </p>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-2 text-muted hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <div className="max-h-[75vh] space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
              {error && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-ink">
                  Task title *
                </label>

                <input
                  autoFocus
                  value={form.title}
                  onChange={event =>
                    setForm(previous => ({
                      ...previous,
                      title: event.target.value,
                    }))
                  }
                  placeholder="What needs to be done?"
                  className="w-full rounded-xl border border-line px-3 py-3 text-sm outline-none focus:border-slate-400"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-ink">
                  Description / Notes
                </label>

                <textarea
                  rows={3}
                  value={form.description}
                  onChange={event =>
                    setForm(previous => ({
                      ...previous,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Add context, instructions or notes..."
                  className="w-full resize-y rounded-xl border border-line px-3 py-3 text-sm outline-none focus:border-slate-400"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-ink">
                    When should this be done?
                  </label>

                  <input
                    type="date"
                    value={form.due_date}
                    onChange={event => {
                      const selectedDate = event.target.value

                      if (
                        selectedDate &&
                        new Date(`${selectedDate}T00:00:00`).getDay() === 0
                      ) {
                        setPendingSundayDate(selectedDate)
                        setSundayPopupOpen(true)
                        return
                      }

                      setForm(previous => ({
                        ...previous,
                        due_date: selectedDate,
                      }))
                    }}
                    className="w-full rounded-xl border border-line px-3 py-2.5 text-sm"
                  />

                  <p className="mt-2 text-xs text-muted">
                    {form.due_date
                      ? `Automatically added to: ${
                          form.due_date < today
                            ? 'Overdue'
                            : form.due_date === today
                              ? 'Today'
                              : (() => {
                                  const d = new Date(`${today}T00:00:00`)
                                  d.setDate(d.getDate() + 1)

                                  const tomorrow = dateOnly(d)
                                  const end = dateOnly(
                                    getWeekEnd(new Date(`${today}T00:00:00`)),
                                  )

                                  return form.due_date === tomorrow
                                    ? 'Tomorrow'
                                    : form.due_date <= end
                                      ? 'This Week'
                                      : 'Later'
                                })()
                        }`
                      : 'No date selected · task will appear under All Planned'}
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-ink">
                    Priority
                  </label>

                  <select
                    value={form.priority}
                    onChange={event =>
                      setForm(previous => ({
                        ...previous,
                        priority: event.target.value as Priority,
                      }))
                    }
                    className={`w-full rounded-xl border px-3 py-2.5 text-sm font-semibold ${PRIORITY_STYLE[form.priority]}`}
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-ink">
                    Status
                  </label>

                  <select
                    value={form.status}
                    onChange={event =>
                      setForm(previous => ({
                        ...previous,
                        status: event.target.value as TaskStatus,
                      }))
                    }
                    className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm"
                  >
                    {STATUS_OPTIONS.map(status => (
                      <option key={status} value={status}>
                        {status.charAt(0).toUpperCase() + status.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">
                      Task steps
                    </h3>

                    <p className="text-xs text-muted">
                      Break this task into smaller actions.
                    </p>
                  </div>

                  <span className="text-xs text-muted">
                    {form.steps.filter(step => step.is_completed).length}/
                    {form.steps.length} complete
                  </span>
                </div>

                {form.steps.length > 0 && (
                  <div className="mb-3 space-y-2">
                    {form.steps.map(step => (
                      <div
                        key={step.id}
                        className="flex items-center gap-2 rounded-xl border border-line p-2"
                      >
                        <input
                          type="checkbox"
                          checked={step.is_completed}
                          onChange={event =>
                            setForm(previous => ({
                              ...previous,
                              steps: previous.steps.map(item =>
                                item.id === step.id
                                  ? {
                                      ...item,
                                      is_completed: event.target.checked,
                                      completed_at: event.target.checked
                                        ? new Date().toISOString()
                                        : null,
                                    }
                                  : item,
                              ),
                            }))
                          }
                          className="shrink-0 rounded"
                        />

                        <input
                          value={step.title}
                          onChange={event =>
                            updateStepTitle(step.id, event.target.value)
                          }
                          className={`min-w-0 flex-1 bg-transparent px-1 py-1 text-sm outline-none ${
                            step.is_completed
                              ? 'text-muted line-through'
                              : 'text-ink'
                          }`}
                        />

                        <button
                          type="button"
                          onClick={() => removeStepFromForm(step.id)}
                          className="rounded-lg p-2 text-muted hover:bg-red-50 hover:text-red-600"
                          title="Delete step"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    value={stepDraft}
                    onChange={event => setStepDraft(event.target.value)}
                    onKeyDown={event => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        addStep()
                      }
                    }}
                    placeholder="Add a step..."
                    className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2.5 text-sm"
                  />

                  <button
                    type="button"
                    onClick={addStep}
                    className="inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-sm font-semibold text-ink hover:bg-slate-50"
                  >
                    <Plus size={15} />
                    Add
                  </button>
                </div>

                {form.status === 'completed' && (
                  <p className="mt-2 text-xs text-amber-700">
                    All steps must be completed before this task can be saved with this status.
                  </p>
                )}
              </div>

              {/* MILESTONE OPTION RETAINED */}

              <label
                className={`flex items-center gap-3 rounded-xl border p-4 ${
                  form.status === 'completed'
                    ? 'cursor-pointer border-violet-200 bg-violet-50'
                    : 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60'
                }`}
              >
                <input
                  type="checkbox"
                  checked={
                    form.status === 'completed' && form.mark_as_milestone
                  }
                  disabled={form.status !== 'completed'}
                  onChange={event =>
                    setForm(previous => ({
                      ...previous,
                      mark_as_milestone:
                        previous.status === 'completed' && event.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded accent-violet-600"
                />

                <span
                  className={`flex items-center gap-2 text-sm font-semibold ${
                    form.status === 'completed'
                      ? 'text-violet-900'
                      : 'text-slate-500'
                  }`}
                >
                  <Trophy size={16} />
                  Add to Milestones
                </span>

                <span
                  className={`ml-auto text-xs ${
                    form.status === 'completed'
                      ? 'text-violet-700'
                      : 'text-slate-500'
                  }`}
                >
                  {form.status === 'completed'
                    ? 'Tick to share · untick to remove'
                    : 'Complete the task to enable'}
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-slate-50 px-5 py-4 sm:px-6">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveTask()}
                  className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {saving ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <Save size={16} />
                  )}

                  {saving ? 'Saving...' : 'Save task'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUNDAY REST REMINDER */}

      {sundayPopupOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/40 px-4 py-6 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sunday-rest-title"
            className="w-full max-w-sm rounded-3xl border border-amber-100 bg-[#fffdf7] p-5 text-center shadow-2xl sm:p-6"
          >
            <button
              type="button"
              onClick={() => {
                setSundayPopupOpen(false)
                setPendingSundayDate('')
              }}
              className="ml-auto flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close Sunday reminder"
            >
              <X size={18} />
            </button>

            <div
              className="mx-auto mb-3 flex h-24 w-32 items-center justify-center rounded-2xl bg-amber-50 text-6xl"
              aria-hidden="true"
            >
              🐕💤
            </div>

            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-700">
              A little reminder
            </p>

            <h2
              id="sunday-rest-title"
              className="mt-1 text-xl font-semibold text-slate-900"
            >
              Sunday is for recharging.
            </h2>

            <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-slate-600">
              Even the goodest team member knows when to rest. Are you sure you want to schedule work for Sunday?
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSundayPopupOpen(false)
                  setPendingSundayDate('')
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Keep resting
              </button>

              <button
                type="button"
                onClick={() => {
                  setForm(previous => ({
                    ...previous,
                    due_date: pendingSundayDate,
                  }))
                  setSundayPopupOpen(false)
                  setPendingSundayDate('')
                }}
                className="rounded-xl bg-slate-900 px-3 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
              >
                Schedule anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default TasksPage
