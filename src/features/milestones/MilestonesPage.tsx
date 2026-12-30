
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  ChevronDown,
  Filter,
  LoaderCircle,
  RefreshCw,
  X,
  Smile,
} from 'lucide-react'

import { supabase } from '@/services/supabase/client'

type Profile = {
  id: string
  full_name: string | null
}

type Task = {
  id: string
  title: string | null
}

type ReactionType = 'clap' | 'party' | 'heart'

type Reaction = {
  id: string
  milestone_id: string
  user_id: string
  reaction: ReactionType
}

type Milestone = {
  id: string
  user_id: string
  title: string | null
  description: string | null
  task_id: string | null
  milestone_notes: string | null
  achieved_at: string
}

type MilestoneWithDetails = Milestone & {
  user_name: string
  task_title: string
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const REACTION_OPTIONS: {
  value: ReactionType
  emoji: string
  label: string
}[] = [
  { value: 'clap', emoji: '👏', label: 'Clap' },
  { value: 'party', emoji: '🥳', label: 'Celebrate' },
  { value: 'heart', emoji: '💜', label: 'Heart' },
]

function formatDate(dateString: string) {
  const date = new Date(dateString)

  if (Number.isNaN(date.getTime())) return ''

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function getYear(dateString: string) {
  return new Date(dateString).getFullYear()
}

function getMonth(dateString: string) {
  return new Date(dateString).getMonth()
}

function formatReactionNames(names: string[]) {
  if (names.length === 0) return ''
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} and ${names[1]}`

  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export default function MilestonesPage() {
  const [milestones, setMilestones] = useState<MilestoneWithDetails[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [reactions, setReactions] = useState<Reaction[]>([])
  const [currentProfileId, setCurrentProfileId] = useState<string | null>(null)

  const [selectedUsers, setSelectedUsers] = useState<string[]>([])
  const [selectedYears, setSelectedYears] = useState<number[]>([])
  const [selectedMonths, setSelectedMonths] = useState<number[]>([])

  const [openReactionFor, setOpenReactionFor] = useState<string | null>(null)

  const [loading, setLoading] = useState(true)
  const [reactionLoading, setReactionLoading] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [reactionError, setReactionError] = useState('')

  const loadMilestones = useCallback(async () => {
    setLoading(true)
    setError('')
    setReactionError('')

    try {
      const [
        profileResult,
        taskResult,
        milestoneResult,
        currentProfileResult,
      ] = await Promise.all([
        supabase
          .from('founder_profiles')
          .select('id, full_name')
          .eq('is_active', true),

        supabase
          .from('founder_tasks')
          .select('id, title'),

        supabase
          .from('founder_milestones')
          .select(
            'id, user_id, title, description, task_id, milestone_notes, achieved_at'
          )
          .order('achieved_at', { ascending: false }),

        supabase.rpc('founder_current_profile_id'),
      ])

      if (profileResult.error) throw profileResult.error
      if (taskResult.error) throw taskResult.error
      if (milestoneResult.error) throw milestoneResult.error

      const profileRows = (profileResult.data ?? []) as Profile[]
      const taskRows = (taskResult.data ?? []) as Task[]
      const milestoneRows = (milestoneResult.data ?? []) as Milestone[]

      setProfiles(profileRows)

      const profileMap = new Map(
        profileRows.map((profile) => [
          profile.id,
          profile.full_name || 'Team member',
        ])
      )

      const taskMap = new Map(
        taskRows.map((task) => [
          task.id,
          task.title || 'Untitled task',
        ])
      )

      const enrichedMilestones: MilestoneWithDetails[] =
        milestoneRows.map((milestone) => {
          const linkedTaskTitle = milestone.task_id
            ? taskMap.get(milestone.task_id)
            : undefined

          const savedTitle = milestone.title?.trim()

          const resolvedTitle =
            linkedTaskTitle ||
            (savedTitle && !taskMap.has(savedTitle) ? savedTitle : null) ||
            (savedTitle ? taskMap.get(savedTitle) : null) ||
            'Completed task'

          return {
            ...milestone,
            user_name:
              profileMap.get(milestone.user_id) || 'Team member',
            task_title: resolvedTitle,
          }
        })

      setMilestones(enrichedMilestones)

      if (!currentProfileResult.error && currentProfileResult.data) {
        setCurrentProfileId(String(currentProfileResult.data))
      } else {
        setCurrentProfileId(null)
      }

      const reactionResult = await supabase
        .from('founder_milestone_reactions')
        .select('id, milestone_id, user_id, reaction')

      if (reactionResult.error) {
        setReactions([])
        setReactionError(reactionResult.error.message)
      } else {
        setReactions((reactionResult.data ?? []) as Reaction[])
      }
    } catch (err: any) {
      console.error('Unable to load milestones:', err)
      setError(err?.message || 'Unable to load milestones.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadMilestones()
  }, [loadMilestones])

  useEffect(() => {
    const channel = supabase
      .channel('milestones-page-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'founder_milestones',
        },
        () => loadMilestones()
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'founder_milestone_reactions',
        },
        () => loadMilestones()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [loadMilestones])

  const availableYears = useMemo(() => {
    const years = new Set<number>()

    milestones.forEach((milestone) => {
      const year = getYear(milestone.achieved_at)

      if (!Number.isNaN(year)) years.add(year)
    })

    return Array.from(years).sort((a, b) => b - a)
  }, [milestones])

  const filteredMilestones = useMemo(() => {
    return milestones.filter((milestone) => {
      const year = getYear(milestone.achieved_at)
      const month = getMonth(milestone.achieved_at)

      const matchesUser =
        selectedUsers.length === 0 ||
        selectedUsers.includes(milestone.user_id)

      const matchesYear =
        selectedYears.length === 0 ||
        selectedYears.includes(year)

      const matchesMonth =
        selectedMonths.length === 0 ||
        selectedMonths.includes(month)

      return matchesUser && matchesYear && matchesMonth
    })
  }, [
    milestones,
    selectedUsers,
    selectedYears,
    selectedMonths,
  ])

  const activeFilterCount =
    selectedUsers.length +
    selectedYears.length +
    selectedMonths.length

  const clearAllFilters = () => {
    setSelectedUsers([])
    setSelectedYears([])
    setSelectedMonths([])
  }

  const toggleSelection = <T,>(
    value: T,
    selected: T[],
    setter: (value: T[]) => void
  ) => {
    setter(
      selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value]
    )
  }

  const getReactionUsers = (
    milestoneId: string,
    reaction: ReactionType
  ) => {
    const userIds = reactions
      .filter(
        (item) =>
          item.milestone_id === milestoneId &&
          item.reaction === reaction
      )
      .map((item) => item.user_id)

    return userIds.map((userId) => {
      return (
        profiles.find((profile) => profile.id === userId)?.full_name ||
        'Team member'
      )
    })
  }

  const hasReacted = (
    milestoneId: string,
    reaction: ReactionType
  ) => {
    return reactions.some(
      (item) =>
        item.milestone_id === milestoneId &&
        item.user_id === currentProfileId &&
        item.reaction === reaction
    )
  }

  const toggleReaction = async (
    milestoneId: string,
    reaction: ReactionType
  ) => {
    if (!currentProfileId) {
      setReactionError(
        'Your profile could not be identified. Please sign in again.'
      )
      return
    }

    if (reactionLoading) return

    setReactionLoading(milestoneId)
    setReactionError('')

    try {
      const existingReaction = reactions.find(
        (item) =>
          item.milestone_id === milestoneId &&
          item.user_id === currentProfileId &&
          item.reaction === reaction
      )

      if (existingReaction) {
        const { error: deleteError } = await supabase
          .from('founder_milestone_reactions')
          .delete()
          .eq('id', existingReaction.id)

        if (deleteError) throw deleteError

        setReactions((current) =>
          current.filter((item) => item.id !== existingReaction.id)
        )
      } else {
        const { data, error: insertError } = await supabase
          .from('founder_milestone_reactions')
          .insert({
            milestone_id: milestoneId,
            user_id: currentProfileId,
            reaction,
          })
          .select('id, milestone_id, user_id, reaction')
          .single()

        if (insertError) throw insertError

        setReactions((current) => [
          ...current,
          data as Reaction,
        ])
      }
    } catch (err: any) {
      console.error('Reaction error:', err)
      setReactionError(
        err?.message || 'Unable to update reaction.'
      )
    } finally {
      setReactionLoading(null)
    }
  }

  const selectedUserProfiles = profiles.filter((profile) =>
    selectedUsers.includes(profile.id)
  )

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 pb-12 pt-20 sm:px-6 sm:pt-24 lg:px-8 lg:pt-28">

      {/* PAGE HEADER */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">
            Milestones
          </h1>

          <p className="mt-1 text-sm text-muted">
            Celebrate the achievements of the entire team.
          </p>
        </div>

        <button
          type="button"
          onClick={loadMilestones}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </div>

      {/* FILTERS */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
            <Filter size={16} />
            Filters
          </div>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-sm font-medium text-red-600 hover:text-red-700"
            >
              Clear all
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-3">

          {/* TEAM MEMBERS */}
          <details className="group relative">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
              Team members

              {selectedUsers.length > 0 && (
                <span className="rounded-full bg-gray-900 px-2 py-0.5 text-xs text-white">
                  {selectedUsers.length}
                </span>
              )}

              <ChevronDown size={14} />
            </summary>

            <div className="absolute left-0 z-30 mt-2 max-h-64 w-64 overflow-y-auto rounded-xl border border-gray-200 bg-white p-3 shadow-xl">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                Select team members
              </p>

              {profiles.map((profile) => (
                <label
                  key={profile.id}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={selectedUsers.includes(profile.id)}
                    onChange={() =>
                      toggleSelection(
                        profile.id,
                        selectedUsers,
                        setSelectedUsers
                      )
                    }
                    className="rounded border-gray-300 text-red-600 focus:ring-red-500"
                  />

                  {profile.full_name || 'Team member'}
                </label>
              ))}
            </div>
          </details>

          {/* YEAR */}
          <details className="group relative">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <CalendarDays size={14} />
              Year

              {selectedYears.length > 0 && (
                <span className="rounded-full bg-gray-900 px-2 py-0.5 text-xs text-white">
                  {selectedYears.length}
                </span>
              )}

              <ChevronDown size={14} />
            </summary>

            <div className="absolute left-0 z-30 mt-2 max-h-64 w-48 overflow-y-auto rounded-xl border border-gray-200 bg-white p-3 shadow-xl">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                Select years
              </p>

              {availableYears.map((year) => (
                <label
                  key={year}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={selectedYears.includes(year)}
                    onChange={() =>
                      toggleSelection(
                        year,
                        selectedYears,
                        setSelectedYears
                      )
                    }
                    className="rounded border-gray-300 text-red-600 focus:ring-red-500"
                  />

                  {year}
                </label>
              ))}
            </div>
          </details>

          {/* MONTH */}
          <details className="group relative">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <CalendarDays size={14} />
              Month

              {selectedMonths.length > 0 && (
                <span className="rounded-full bg-gray-900 px-2 py-0.5 text-xs text-white">
                  {selectedMonths.length}
                </span>
              )}

              <ChevronDown size={14} />
            </summary>

            <div className="absolute left-0 z-30 mt-2 max-h-72 w-48 overflow-y-auto rounded-xl border border-gray-200 bg-white p-3 shadow-xl">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                Select months
              </p>

              {MONTHS.map((month, index) => (
                <label
                  key={month}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={selectedMonths.includes(index)}
                    onChange={() =>
                      toggleSelection(
                        index,
                        selectedMonths,
                        setSelectedMonths
                      )
                    }
                    className="rounded border-gray-300 text-red-600 focus:ring-red-500"
                  />

                  {month}
                </label>
              ))}
            </div>
          </details>
        </div>

        {/* ACTIVE FILTER CHIPS */}
        {activeFilterCount > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">

            {selectedUserProfiles.map((profile) => (
              <span
                key={profile.id}
                className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700"
              >
                {profile.full_name || 'Team member'}

                <button
                  type="button"
                  onClick={() =>
                    setSelectedUsers((current) =>
                      current.filter((id) => id !== profile.id)
                    )
                  }
                  aria-label="Remove team member filter"
                >
                  <X size={12} />
                </button>
              </span>
            ))}

            {selectedYears.map((year) => (
              <span
                key={year}
                className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700"
              >
                {year}

                <button
                  type="button"
                  onClick={() =>
                    setSelectedYears((current) =>
                      current.filter((item) => item !== year)
                    )
                  }
                  aria-label={`Remove ${year} filter`}
                >
                  <X size={12} />
                </button>
              </span>
            ))}

            {selectedMonths.map((month) => (
              <span
                key={month}
                className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700"
              >
                {MONTHS[month]}

                <button
                  type="button"
                  onClick={() =>
                    setSelectedMonths((current) =>
                      current.filter((item) => item !== month)
                    )
                  }
                  aria-label={`Remove ${MONTHS[month]} filter`}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* ERRORS */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-semibold">
            Unable to load milestones.
          </p>

          <p className="mt-1 break-words">{error}</p>

          <button
            type="button"
            onClick={loadMilestones}
            className="mt-2 font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      {reactionError && !error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Reaction issue: {reactionError}
        </div>
      )}

      {/* MILESTONE FEED */}
      <div className="space-y-3">

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white p-10 text-sm text-gray-500">
            <LoaderCircle size={18} className="animate-spin" />
            Loading milestones...
          </div>
        ) : !error && filteredMilestones.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
            <p className="font-medium text-gray-700">
              No milestones found.
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Try changing or clearing your filters.
            </p>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-3 text-sm font-semibold text-red-600 hover:text-red-700"
              >
                Clear all filters
              </button>
            )}
          </div>
        ) : (
          filteredMilestones.map((milestone) => {
            const milestoneReactions = REACTION_OPTIONS
              .map((option) => ({
                ...option,
                users: getReactionUsers(
                  milestone.id,
                  option.value
                ),
                active: hasReacted(
                  milestone.id,
                  option.value
                ),
              }))
              .filter((option) => option.users.length > 0)

            return (
              <div
                key={milestone.id}
                className="rounded-xl border border-gray-200 bg-white px-4 py-4 shadow-sm transition hover:border-gray-300 hover:shadow-md"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

                  {/* MILESTONE INFORMATION */}
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm leading-6 text-gray-800">
                      <span className="font-semibold text-gray-900">
                        {milestone.user_name}
                      </span>{' '}
                      achieved the milestone in{' '}
                      <span className="font-semibold text-gray-900">
                        {milestone.task_title}
                      </span>

                      <span className="ml-2 whitespace-nowrap text-xs text-gray-400">
                        {formatDate(milestone.achieved_at)}
                      </span>
                    </p>

                    {milestone.milestone_notes?.trim() && (
                      <p className="mt-1 truncate text-xs text-gray-500">
                        {milestone.milestone_notes}
                      </p>
                    )}
                  </div>

                  {/* REACT BUTTON */}
                  <div className="relative flex shrink-0 items-center justify-end">
                    <button
                      type="button"
                      disabled={!currentProfileId}
                      onClick={() =>
                        setOpenReactionFor((current) =>
                          current === milestone.id
                            ? null
                            : milestone.id
                        )
                      }
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition disabled:opacity-50 ${
                        openReactionFor === milestone.id
                          ? 'border-gray-400 bg-gray-100 text-gray-900'
                          : 'border-gray-200 bg-white text-gray-600 hover:border-gray-400 hover:bg-gray-50'
                      }`}
                    >
                      <Smile size={17} />
                      React
                      <ChevronDown size={14} />
                    </button>

                    {openReactionFor === milestone.id && (
                      <div className="absolute right-0 top-full z-30 mt-2 flex items-center gap-1 rounded-xl border border-gray-200 bg-white p-2 shadow-xl">
                        {REACTION_OPTIONS.map((option) => {
                          const active = hasReacted(
                            milestone.id,
                            option.value
                          )

                          return (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() =>
                                toggleReaction(
                                  milestone.id,
                                  option.value
                                )
                              }
                              disabled={
                                reactionLoading === milestone.id
                              }
                              title={option.label}
                              aria-label={option.label}
                              className={`flex h-10 w-10 items-center justify-center rounded-lg border text-xl transition hover:scale-110 disabled:opacity-50 ${
                                active
                                  ? 'border-gray-500 bg-gray-100'
                                  : 'border-transparent bg-white hover:border-gray-200 hover:bg-gray-50'
                              }`}
                            >
                              {option.emoji}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* COMPACT REACTION COUNTS */}
                {milestoneReactions.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {milestoneReactions.map((item) => (
                      <div
                        key={item.value}
                        className="group/reaction relative"
                      >
                        <span
                          className={`inline-flex cursor-default items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition ${
                            item.active
                              ? 'border-gray-400 bg-gray-100'
                              : 'border-gray-200 bg-gray-50 hover:bg-gray-100'
                          }`}
                        >
                          <span>{item.emoji}</span>
                          <span className="font-medium text-gray-700">
                            {item.users.length}
                          </span>
                        </span>

                        {/* ALL REACTORS IN ONE SENTENCE */}
                        <div className="pointer-events-none invisible absolute bottom-full left-1/2 z-40 mb-2 w-max max-w-80 -translate-x-1/2 rounded-lg bg-gray-900 px-3 py-2 text-xs leading-5 text-white opacity-0 shadow-lg transition-all duration-150 group-hover/reaction:visible group-hover/reaction:opacity-100">
                          <p>
                            <span className="mr-1">
                              {item.emoji}
                            </span>
                            <span className="font-semibold">
                              {formatReactionNames(item.users)}
                            </span>
                            {' reacted to this milestone.'}
                          </p>

                          <div className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-gray-900" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {!loading && !error && filteredMilestones.length > 0 && (
        <p className="text-right text-xs text-gray-400">
          Showing {filteredMilestones.length} of {milestones.length} milestones
        </p>
      )}
    </div>
  )
}
