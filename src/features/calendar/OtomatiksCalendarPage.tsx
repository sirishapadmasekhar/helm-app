
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Clock3,
  MapPin,
  Pencil,
  Trash2,
  RefreshCw,
  LoaderCircle,
  Users,
  Search,
  Video,
} from 'lucide-react'

import { supabase } from '@/services/supabase/client'
import { useAuth } from '@/features/auth/AuthProvider'

type EventType =
  | 'meeting'
  | 'company'
  | 'event'
  | 'client'
  | 'festive_celebration'
  | 'follow_up_meeting'

type MeetingType =
  | 'stall'
  | 'oac_event'
  | 'school_project_day_club'
  | 'parents_students_meet'
  | 'company_strategic_meet'

type CalendarEvent = {
  id: string
  title: string
  description: string | null
  event_type: EventType
  meeting_type: MeetingType
  start_at: string
  end_at: string
  all_day: boolean
  location: string | null
  meeting_link: string | null
  department_id: string | null
  created_by: string
  category_id: string | null
  color_hex: string | null
  status: string
}

type Holiday = {
  id: string
  holiday_name: string
  holiday_date: string
  year?: number
  region: string
  holiday_type: string
  description: string | null
}

type TeamMember = {
  id: string
  full_name: string
  email: string
  role: string
  calendar_color_hex: string | null
}

type Attendee = {
  event_id: string
  profile_id: string | null
  response_status: string
  is_organizer: boolean
}

type EventForm = {
  title: string
  event_type: EventType
  meeting_type: MeetingType
  date: string
  start_time: string
  end_time: string
  all_day: boolean
  recurring_meeting: boolean
  location: string
  meeting_link: string
  description: string
  guest_ids: string[]
}

type HolidayForm = {
  holiday_name: string
  holiday_date: string
  region: 'india' | 'tamil_nadu' | 'international'
  holiday_type:
    | 'national'
    | 'public'
    | 'regional'
    | 'festival'
    | 'international_observance'
    | 'optional'
  description: string
}

const TIME_ZONE = 'Asia/Kolkata'
const COMPANY_EVENT_COLOR = '#2563EB'
const DEFAULT_EVENT_COLOR = '#64748B'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const EVENT_TYPES: { value: EventType; label: string }[] = [
  { value: 'meeting', label: 'Meeting' },
  { value: 'company', label: 'Company' },
  { value: 'event', label: 'Event' },
  { value: 'client', label: 'Client' },
  { value: 'festive_celebration', label: 'Festive Celebration' },
  { value: 'follow_up_meeting', label: 'Follow Up Meeting' },
]

const MEETING_TYPES: { value: MeetingType; label: string }[] = [
  { value: 'stall', label: 'Stall' },
  { value: 'oac_event', label: 'OAC Event' },
  {
    value: 'school_project_day_club',
    label: 'School Project Day / Club',
  },
  {
    value: 'parents_students_meet',
    label: 'Parents / Students Meet',
  },
  {
    value: 'company_strategic_meet',
    label: 'Company Strategic Meet',
  },
]

const HOLIDAY_TYPES = [
  { value: 'national', label: 'National' },
  { value: 'public', label: 'Public Holiday' },
  { value: 'regional', label: 'Regional' },
  { value: 'festival', label: 'Festival' },
  {
    value: 'international_observance',
    label: 'International Observance',
  },
  { value: 'optional', label: 'Optional Holiday' },
] as const

const REGIONS = [
  { value: 'india', label: 'India' },
  { value: 'tamil_nadu', label: 'Tamil Nadu' },
  { value: 'international', label: 'International' },
] as const

const EMPTY_FORM: EventForm = {
  title: '',
  event_type: 'meeting',
  meeting_type: 'company_strategic_meet',
  date: '',
  start_time: '10:00',
  end_time: '11:00',
  all_day: false,
  recurring_meeting: false,
  location: '',
  meeting_link: '',
  description: '',
  guest_ids: [],
}

const EMPTY_HOLIDAY_FORM: HolidayForm = {
  holiday_name: '',
  holiday_date: '',
  region: 'india',
  holiday_type: 'festival',
  description: '',
}

function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function dateFromKey(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function getTodayKey() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
  }).format(new Date())
}

function getEventDate(value: string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
  }).format(new Date(value))
}

function makeDateTime(date: string, time: string) {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)

  // India Standard Time: UTC +05:30
  return new Date(
    Date.UTC(year, month - 1, day, hour - 5, minute - 30)
  ).toISOString()
}

function getTime(value: string) {
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: TIME_ZONE,
  }).format(new Date(value))
}

function getMonthTitle(date: Date) {
  return date.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  })
}

function getErrorMessage(error: unknown) {
  if (!error || typeof error !== 'object') {
    return 'An unexpected error occurred.'
  }

  const e = error as {
    message?: string
    details?: string
    hint?: string
    code?: string
  }

  return [
    e.message || 'Unknown database error',
    e.details ? `Details: ${e.details}` : '',
    e.hint ? `Hint: ${e.hint}` : '',
    e.code ? `Code: ${e.code}` : '',
  ].filter(Boolean).join(' — ')
}

function getEventTypeLabel(value: string) {
  return EVENT_TYPES.find(item => item.value === value)?.label || value
}

function getMeetingTypeLabel(value: string) {
  return MEETING_TYPES.find(item => item.value === value)?.label || value
}

function getRegionLabel(value: string) {
  return REGIONS.find(item => item.value === value)?.label || value
}

function getHolidayTypeLabel(value: string) {
  return HOLIDAY_TYPES.find(item => item.value === value)?.label || value
}

function formatDateLong(date: string) {
  return dateFromKey(date).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

// Returns the selected date and every following same weekday
// until the end of the selected calendar quarter.
function getWeeklyDatesUntilQuarterEnd(startDate: string) {
  const start = dateFromKey(startDate)
  const year = start.getFullYear()
  const month = start.getMonth()

  const quarterEndMonth = Math.floor(month / 3) * 3 + 2
  const quarterEnd = new Date(year, quarterEndMonth + 1, 0)

  const dates: string[] = []
  const current = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate()
  )

  while (current <= quarterEnd) {
    dates.push(dateKey(current))
    current.setDate(current.getDate() + 7)
  }

  return dates
}

export function OtomatiksCalendarPage() {
  const { profile } = useAuth()

  const [currentDate, setCurrentDate] = useState(() => new Date())
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [holidays, setHolidays] = useState<Holiday[]>([])
  const [team, setTeam] = useState<TeamMember[]>([])
  const [attendees, setAttendees] = useState<Attendee[]>([])
  const [profileNames, setProfileNames] = useState<Record<string, string>>({})
  const [profileColors, setProfileColors] = useState<Record<string, string>>({})

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savingHoliday, setSavingHoliday] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)

  const [holidayFormOpen, setHolidayFormOpen] = useState(false)
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null)
  const [selectedHoliday, setSelectedHoliday] = useState<Holiday | null>(null)
  const [holidayForm, setHolidayForm] = useState<HolidayForm>(
    EMPTY_HOLIDAY_FORM
  )

  const [selectedDate, setSelectedDate] = useState(getTodayKey())
  const [form, setForm] = useState<EventForm>(EMPTY_FORM)
  const [search, setSearch] = useState('')

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()

  const monthStart = useMemo(
    () => new Date(year, month, 1),
    [year, month]
  )

  const monthEnd = useMemo(
    () => new Date(year, month + 1, 0),
    [year, month]
  )

  // Only dates from the selected month are displayed.
  const monthDays = useMemo(
    () =>
      Array.from(
        { length: monthEnd.getDate() },
        (_, index) => new Date(year, month, index + 1)
      ),
    [year, month, monthEnd]
  )

  const leadingBlanks = monthStart.getDay()
  const trailingBlanks =
    (7 - ((leadingBlanks + monthDays.length) % 7)) % 7

  const loadCalendar = useCallback(async () => {
    setLoading(true)
    setErrorMessage('')

    try {
      const fromISO = makeDateTime(dateKey(monthStart), '00:00')
      const untilISO = makeDateTime(
        dateKey(new Date(year, month + 1, 1)),
        '00:00'
      )

      const [eventResult, holidayResult, teamResult] = await Promise.all([
        supabase
          .from('founder_calendar_events')
          .select('*')
          .lt('start_at', untilISO)
          .gte('end_at', fromISO)
          .neq('status', 'cancelled')
          .order('start_at'),

        supabase
          .from('founder_calendar_holidays')
          .select(
            'id,holiday_name,holiday_date,year,region,holiday_type,description'
          )
          .eq('is_active', true)
          .gte('holiday_date', dateKey(monthStart))
          .lte('holiday_date', dateKey(monthEnd))
          .order('holiday_date'),

        supabase
          .from('founder_profiles')
          .select('id,full_name,email,role,calendar_color_hex')
          .eq('is_active', true)
          .order('full_name'),
      ])

      if (eventResult.error) {
        throw new Error(
          `Events could not be loaded: ${getErrorMessage(eventResult.error)}`
        )
      }

      if (holidayResult.error) {
        throw new Error(
          `Holidays could not be loaded: ${getErrorMessage(holidayResult.error)}`
        )
      }

      if (teamResult.error) {
        throw new Error(
          `Team members could not be loaded: ${getErrorMessage(teamResult.error)}`
        )
      }

      const loadedEvents = (eventResult.data || []) as CalendarEvent[]
      const loadedTeam = (teamResult.data || []) as TeamMember[]
      const loadedHolidays = (holidayResult.data || []) as Holiday[]

      setEvents(loadedEvents)
      setHolidays(loadedHolidays)
      setTeam(loadedTeam)

      const names: Record<string, string> = {}
      const colors: Record<string, string> = {}

      loadedTeam.forEach(member => {
        names[member.id] = member.full_name

        if (member.calendar_color_hex) {
          colors[member.id] = member.calendar_color_hex
        }
      })

      const eventIds = loadedEvents.map(event => event.id)
      let loadedAttendees: Attendee[] = []

      if (eventIds.length) {
        const attendeeResult = await supabase
          .from('founder_calendar_attendees')
          .select('event_id,profile_id,response_status,is_organizer')
          .in('event_id', eventIds)

        if (attendeeResult.error) {
          throw new Error(
            `Meeting members could not be loaded: ${getErrorMessage(attendeeResult.error)}`
          )
        }

        loadedAttendees = (attendeeResult.data || []) as Attendee[]
      }

      setAttendees(loadedAttendees)

      const profileIds = Array.from(new Set([
        ...loadedAttendees.map(item => item.profile_id).filter(Boolean),
        ...loadedEvents.map(event => event.created_by),
      ])) as string[]

      const missingProfileIds = profileIds.filter(id => !names[id])

      if (missingProfileIds.length) {
        const namesResult = await supabase
          .from('founder_profiles')
          .select('id,full_name,calendar_color_hex')
          .in('id', missingProfileIds)

        if (namesResult.error) {
          throw new Error(
            `Member names could not be loaded: ${getErrorMessage(namesResult.error)}`
          )
        }

        ;(namesResult.data || []).forEach(item => {
          names[item.id] = item.full_name

          if (item.calendar_color_hex) {
            colors[item.id] = item.calendar_color_hex
          }
        })
      }

      setProfileNames(names)
      setProfileColors(colors)
    } catch (error) {
      console.error('Calendar load error:', error)
      setErrorMessage(getErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [year, month, monthStart, monthEnd])

  useEffect(() => {
    void loadCalendar()
  }, [loadCalendar])

  const eventsByDate = useMemo(() => {
    const result: Record<string, CalendarEvent[]> = {}

    events.forEach(event => {
      const key = getEventDate(event.start_at)

      if (!result[key]) result[key] = []
      result[key].push(event)
    })

    return result
  }, [events])

  const holidaysByDate = useMemo(() => {
    const result: Record<string, Holiday[]> = {}

    holidays.forEach(holiday => {
      const key = holiday.holiday_date

      if (!result[key]) result[key] = []
      result[key].push(holiday)
    })

    return result
  }, [holidays])

  const visibleEvents = useMemo(() => {
    if (!search.trim()) return eventsByDate

    const query = search.toLowerCase()
    const result: Record<string, CalendarEvent[]> = {}

    Object.entries(eventsByDate).forEach(([key, items]) => {
      const matches = items.filter(item =>
        item.title.toLowerCase().includes(query) ||
        getEventTypeLabel(item.event_type).toLowerCase().includes(query) ||
        getMeetingTypeLabel(item.meeting_type).toLowerCase().includes(query)
      )

      if (matches.length) result[key] = matches
    })

    return result
  }, [eventsByDate, search])

  const openCreate = (date: string) => {
    setEditingEvent(null)
    setSelectedEvent(null)
    setSelectedHoliday(null)
    setSelectedDate(date)
    setForm({ ...EMPTY_FORM, date })
    setErrorMessage('')
    setSuccessMessage('')
    setFormOpen(true)
  }

  const openEdit = (event: CalendarEvent) => {
    const date = getEventDate(event.start_at)

    const guestIds = attendees
      .filter(item => item.event_id === event.id && item.profile_id)
      .filter(item => !item.is_organizer)
      .map(item => item.profile_id as string)

    setEditingEvent(event)
    setSelectedEvent(null)
    setSelectedDate(date)

    setForm({
      title: event.title,
      event_type: event.event_type,
      meeting_type: event.meeting_type,
      date,
      start_time: new Date(event.start_at).toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: TIME_ZONE,
      }),
      end_time: new Date(event.end_at).toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: TIME_ZONE,
      }),
      all_day: event.all_day,
      recurring_meeting: false,
      location: event.location || '',
      meeting_link: event.meeting_link || '',
      description: event.description || '',
      guest_ids: guestIds,
    })

    setErrorMessage('')
    setSuccessMessage('')
    setFormOpen(true)
  }

  const toggleGuest = (id: string) => {
    setForm(previous => ({
      ...previous,
      guest_ids: previous.guest_ids.includes(id)
        ? previous.guest_ids.filter(item => item !== id)
        : [...previous.guest_ids, id],
    }))
  }

  const saveEvent = async () => {
    if (!profile?.id) {
      setErrorMessage(
        'Your HELM profile was not found. Please sign in again.'
      )
      return
    }

    if (!form.title.trim()) {
      setErrorMessage('Please enter an event title.')
      return
    }

    if (!form.date) {
      setErrorMessage('Please select a date.')
      return
    }

    if (!form.all_day && form.end_time <= form.start_time) {
      setErrorMessage('End time must be later than start time.')
      return
    }

    setSaving(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      const payloadBase = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        event_type: form.event_type,
        meeting_type: form.meeting_type,
        all_day: form.all_day,
        location: form.location.trim() || null,
        meeting_link: form.meeting_link.trim() || null,
        category_id: null,
        color_hex: null,
        created_by: editingEvent?.created_by || profile.id,
        updated_by: profile.id,
        visibility: 'team',
        status: 'scheduled',
        availability: 'busy',
        time_zone: TIME_ZONE,
        guests_can_modify: false,
        guests_can_invite_others: false,
        guests_can_see_guest_list: true,
      }

      const selectedIds = Array.from(new Set([
        profile.id,
        ...form.guest_ids,
      ]))

      const makeAttendeeRows = (eventIds: string[]) =>
        eventIds.flatMap(eventId =>
          selectedIds.map(id => ({
            event_id: eventId,
            profile_id: id,
            response_status: id === profile.id ? 'accepted' : 'needs_action',
            is_organizer: id === profile.id,
            can_modify: false,
            can_invite_others: false,
            can_see_guest_list: true,
          }))
        )

      if (editingEvent) {
        // Editing changes only this event occurrence.
        const payload = {
          ...payloadBase,
          start_at: form.all_day
            ? makeDateTime(form.date, '00:00')
            : makeDateTime(form.date, form.start_time),
          end_at: form.all_day
            ? makeDateTime(form.date, '23:59')
            : makeDateTime(form.date, form.end_time),
        }

        const updateResult = await supabase
          .from('founder_calendar_events')
          .update(payload)
          .eq('id', editingEvent.id)
          .select('id')
          .single()

        if (updateResult.error) {
          throw new Error(
            `Event update failed: ${getErrorMessage(updateResult.error)}`
          )
        }

        const deleteResult = await supabase
          .from('founder_calendar_attendees')
          .delete()
          .eq('event_id', editingEvent.id)

        if (deleteResult.error) {
          throw new Error(
            `Event updated, but existing meeting members could not be replaced: ${getErrorMessage(deleteResult.error)}`
          )
        }

        const attendeeResult = await supabase
          .from('founder_calendar_attendees')
          .insert(makeAttendeeRows([editingEvent.id]))

        if (attendeeResult.error) {
          throw new Error(
            `Event updated, but meeting members could not be saved: ${getErrorMessage(attendeeResult.error)}`
          )
        }

        setSuccessMessage('Event updated successfully.')
      } else {
        // Creating either one event or weekly events through quarter end.
        const dates = form.recurring_meeting
          ? getWeeklyDatesUntilQuarterEnd(form.date)
          : [form.date]

        const eventRows = dates.map(date => ({
          ...payloadBase,
          start_at: form.all_day
            ? makeDateTime(date, '00:00')
            : makeDateTime(date, form.start_time),
          end_at: form.all_day
            ? makeDateTime(date, '23:59')
            : makeDateTime(date, form.end_time),
        }))

        const insertResult = await supabase
          .from('founder_calendar_events')
          .insert(eventRows)
          .select('id')

        if (insertResult.error) {
          throw new Error(
            `Event creation failed: ${getErrorMessage(insertResult.error)}`
          )
        }

        const createdIds = (insertResult.data || []).map(event => event.id)

        if (createdIds.length) {
          const attendeeResult = await supabase
            .from('founder_calendar_attendees')
            .insert(makeAttendeeRows(createdIds))

          if (attendeeResult.error) {
            throw new Error(
              `Meetings were created, but meeting members could not be saved: ${getErrorMessage(attendeeResult.error)}`
            )
          }
        }

        setSuccessMessage(
          form.recurring_meeting
            ? `${createdIds.length} weekly meetings scheduled successfully.`
            : 'Event created successfully.'
        )
      }

      setFormOpen(false)
      setEditingEvent(null)

      await loadCalendar()
    } catch (error) {
      console.error('Calendar save error:', error)
      setErrorMessage(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const deleteEvent = async (event: CalendarEvent) => {
    if (!window.confirm(`Delete "${event.title}"?`)) return

    setErrorMessage('')
    setSuccessMessage('')

    const { error } = await supabase
      .from('founder_calendar_events')
      .delete()
      .eq('id', event.id)

    if (error) {
      setErrorMessage(
        `Event deletion failed: ${getErrorMessage(error)}`
      )
      return
    }

    setSelectedEvent(null)
    setSuccessMessage('Event deleted.')

    await loadCalendar()
  }

  // HOLIDAY FORM

  const openHolidayForm = (holiday?: Holiday) => {
    setEditingHoliday(holiday || null)

    setHolidayForm({
      holiday_name: holiday?.holiday_name || '',
      holiday_date: holiday?.holiday_date || selectedDate || getTodayKey(),
      region: (holiday?.region as HolidayForm['region']) || 'india',
      holiday_type:
        (holiday?.holiday_type as HolidayForm['holiday_type']) || 'festival',
      description: holiday?.description || '',
    })

    setSelectedHoliday(null)
    setErrorMessage('')
    setSuccessMessage('')
    setHolidayFormOpen(true)
  }

  const saveHoliday = async () => {
    if (!holidayForm.holiday_name.trim()) {
      setErrorMessage('Please enter a holiday or festival name.')
      return
    }

    if (!holidayForm.holiday_date) {
      setErrorMessage('Please select the holiday date.')
      return
    }

    setSavingHoliday(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      const holidayYear = Number(holidayForm.holiday_date.split('-')[0])

      const payload = {
        holiday_name: holidayForm.holiday_name.trim(),
        holiday_date: holidayForm.holiday_date,
        year: holidayYear,
        region: holidayForm.region,
        holiday_type: holidayForm.holiday_type,
        description: holidayForm.description.trim() || null,
        is_active: true,
      }

      const result = editingHoliday
        ? await supabase
            .from('founder_calendar_holidays')
            .update(payload)
            .eq('id', editingHoliday.id)
        : await supabase
            .from('founder_calendar_holidays')
            .insert(payload)

      if (result.error) {
        throw new Error(getErrorMessage(result.error))
      }

      const wasEditing = Boolean(editingHoliday)

      setHolidayFormOpen(false)
      setEditingHoliday(null)
      setSelectedHoliday(null)

      setSuccessMessage(
        wasEditing
          ? 'Holiday / festival updated successfully.'
          : 'Holiday / festival added successfully.'
      )

      const newDate = dateFromKey(holidayForm.holiday_date)

      setCurrentDate(
        new Date(newDate.getFullYear(), newDate.getMonth(), 1)
      )
      setSelectedDate(holidayForm.holiday_date)

      await loadCalendar()
    } catch (error) {
      console.error('Holiday save error:', error)
      setErrorMessage(
        `Holiday could not be saved: ${getErrorMessage(error)}`
      )
    } finally {
      setSavingHoliday(false)
    }
  }

  const deleteHoliday = async (holiday: Holiday) => {
    const confirmed = window.confirm(
      `Delete "${holiday.holiday_name}" from the calendar?`
    )

    if (!confirmed) return

    setErrorMessage('')
    setSuccessMessage('')

    const { error } = await supabase
      .from('founder_calendar_holidays')
      .delete()
      .eq('id', holiday.id)

    if (error) {
      setErrorMessage(
        `Holiday deletion failed: ${getErrorMessage(error)}`
      )
      return
    }

    setSelectedHoliday(null)
    setSuccessMessage('Holiday / festival deleted successfully.')

    await loadCalendar()
  }

  const goMonth = (amount: number) => {
    setCurrentDate(new Date(year, month + amount, 1))
  }

  const goToday = () => {
    const today = new Date()
    setCurrentDate(today)
    setSelectedDate(getTodayKey())
  }

  const eventMembers = (event: CalendarEvent) =>
    attendees.filter(item => item.event_id === event.id)

  const getMemberName = (id: string | null) => {
    if (!id) return 'Unknown team member'

    return profileNames[id] ||
      team.find(member => member.id === id)?.full_name ||
      'Team member'
  }

  const creatorName = (event: CalendarEvent) =>
    getMemberName(event.created_by)

  const getEventColor = (event: CalendarEvent) => {
    if (event.event_type === 'company') {
      return COMPANY_EVENT_COLOR
    }

    return (
      event.color_hex ||
      profileColors[event.created_by] ||
      DEFAULT_EVENT_COLOR
    )
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-6">

      {/* PAGE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-muted">
            <CalendarDays size={16} />
            HELM / Calendar
          </div>

          <h1 className="mt-1 text-2xl font-semibold text-ink">
            Otomatiks Calendar
          </h1>

          <p className="mt-1 text-sm text-muted">
                Add Meetings, Events, and Holidays that is Company wide and involves all team members.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openHolidayForm()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-300 bg-gray-100 px-3 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-200"
          >
            <Plus size={16} />
            Add Holiday
          </button>

          <button
            type="button"
            onClick={() => openCreate(selectedDate || getTodayKey())}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white hover:opacity-90"
          >
            <Plus size={17} />
            Create event
          </button>
        </div>
      </div>

      {/* MESSAGES */}
      {errorMessage && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <p className="break-words">{errorMessage}</p>

          <button
            type="button"
            onClick={() => setErrorMessage('')}
            aria-label="Dismiss error"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {successMessage && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {successMessage}

          <button
            type="button"
            onClick={() => setSuccessMessage('')}
            aria-label="Dismiss message"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* MONTH TOOLBAR */}
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={goToday}
            className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink hover:bg-paper"
          >
            Today
          </button>

          <button
            type="button"
            onClick={() => goMonth(-1)}
            aria-label="Previous month"
            className="rounded-lg p-2 text-ink hover:bg-paper"
          >
            <ChevronLeft size={20} />
          </button>

          <button
            type="button"
            onClick={() => goMonth(1)}
            aria-label="Next month"
            className="rounded-lg p-2 text-ink hover:bg-paper"
          >
            <ChevronRight size={20} />
          </button>

          <h2 className="ml-2 text-lg font-semibold text-ink">
            {getMonthTitle(currentDate)}
          </h2>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />

            <input
              type="search"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search events"
              className="w-full rounded-lg border border-line py-2 pl-9 pr-3 text-sm outline-none focus:border-ink sm:w-52"
            />
          </div>

          <button
            type="button"
            onClick={() => void loadCalendar()}
            className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm text-ink hover:bg-paper"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
      </div>

      {/* CALENDAR GRID */}
      <div className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="grid grid-cols-7 border-b border-line bg-paper">
          {WEEKDAYS.map(day => (
            <div
              key={day}
              className="px-1 py-3 text-center text-xs font-semibold uppercase tracking-wide text-muted sm:px-3"
            >
              {day}
            </div>
          ))}
        </div>

        {loading ? (
          <div className="flex min-h-[350px] items-center justify-center gap-3 text-sm text-muted">
            <LoaderCircle size={20} className="animate-spin" />
            Loading calendar...
          </div>
        ) : (
          <div className="grid grid-cols-7">
            {Array.from({ length: leadingBlanks }, (_, index) => (
              <div
                key={`before-${index}`}
                className="min-h-[112px] border-b border-r border-line bg-paper/40 sm:min-h-[150px]"
              />
            ))}

            {monthDays.map(day => {
              const key = dateKey(day)
              const dayEvents = visibleEvents[key] || []
              const dayHolidays = holidaysByDate[key] || []
              const today = key === getTodayKey()

              return (
                <div
                  key={key}
                  role="button"
                  tabIndex={0}
                  onClick={() => openCreate(key)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      openCreate(key)
                    }
                  }}
                  className="group min-h-[112px] cursor-pointer border-b border-r border-line p-1.5 text-left transition hover:bg-paper/70 sm:min-h-[150px] sm:p-2"
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium ${
                        today ? 'bg-ink text-white' : 'text-ink'
                      }`}
                    >
                      {day.getDate()}
                    </span>

                    <button
                      type="button"
                      aria-label={`Add event on ${key}`}
                      onClick={event => {
                        event.stopPropagation()
                        openCreate(key)
                      }}
                      className="hidden rounded-md p-1 text-muted hover:bg-white hover:text-ink group-hover:block"
                    >
                      <Plus size={15} />
                    </button>
                  </div>

                  <div className="space-y-1">
                    {dayHolidays.map(holiday => (
                      <button
                        key={holiday.id}
                        type="button"
                        onClick={event => {
                          event.stopPropagation()
                          setSelectedHoliday(holiday)
                        }}
                        title={`${holiday.holiday_name} · All day`}
                        className="block w-full truncate rounded-md border-l-[3px] border-gray-400 bg-gray-100 px-1.5 py-1 text-left text-[10px] font-semibold leading-tight text-gray-600 hover:bg-gray-200 sm:text-xs"
                      >
                        <span className="mr-1 text-[9px] font-normal">
                          All day
                        </span>
                        {holiday.holiday_name}
                      </button>
                    ))}

                    {dayEvents.slice(0, 3).map(event => {
                      const color = getEventColor(event)

                      return (
                        <button
                          key={event.id}
                          type="button"
                          onClick={clickEvent => {
                            clickEvent.stopPropagation()
                            setSelectedEvent(event)
                          }}
                          title={event.title}
                          style={{
                            backgroundColor: color,
                            borderLeftColor: color,
                            color: '#FFFFFF',
                          }}
                          className="block w-full truncate rounded-md border-l-[3px] px-1.5 py-1 text-left text-[10px] font-semibold leading-tight sm:text-xs"
                        >
                          {!event.all_day && (
                            <span className="mr-1 font-normal text-white/80">
                              {getTime(event.start_at)}
                            </span>
                          )}

                          {event.all_day && (
                            <span className="mr-1 font-normal text-white/80">
                              All day
                            </span>
                          )}

                          {event.title}
                        </button>
                      )
                    })}

                    {dayEvents.length > 3 && (
                      <p className="px-1 text-[10px] text-muted">
                        +{dayEvents.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              )
            })}

            {Array.from({ length: trailingBlanks }, (_, index) => (
              <div
                key={`after-${index}`}
                className="min-h-[112px] border-b border-r border-line bg-paper/40 sm:min-h-[150px]"
              />
            ))}
          </div>
        )}
      </div>

      {/* HOLIDAY DETAILS POPUP */}
      {selectedHoliday && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/40 p-3"
          onClick={() => setSelectedHoliday(null)}
        >
          <div
            className="my-auto w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl"
            onClick={event => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Holiday / Festival
                </p>

                <h3 className="mt-1 break-words text-xl font-semibold text-ink">
                  {selectedHoliday.holiday_name}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedHoliday(null)}
                className="rounded-lg p-2 text-muted hover:bg-paper"
                aria-label="Close holiday details"
              >
                <X size={19} />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm text-ink">
              <div className="flex items-center gap-2">
                <CalendarDays size={17} className="text-muted" />
                {formatDateLong(selectedHoliday.holiday_date)}
              </div>

              <div className="grid gap-3 rounded-xl bg-paper p-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted">Region</p>
                  <p className="mt-1 font-medium">
                    {getRegionLabel(selectedHoliday.region)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted">Holiday type</p>
                  <p className="mt-1 font-medium">
                    {getHolidayTypeLabel(selectedHoliday.holiday_type)}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs text-muted">Duration</p>
                <p className="mt-1 font-medium">All day</p>
              </div>

              <div>
                <p className="text-xs text-muted">Description</p>
                <p className="mt-1 whitespace-pre-wrap text-ink">
                  {selectedHoliday.description || 'No description added.'}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => void deleteHoliday(selectedHoliday)}
                className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
              >
                <Trash2 size={15} />
                Delete
              </button>

              <button
                type="button"
                onClick={() => openHolidayForm(selectedHoliday)}
                className="inline-flex items-center gap-2 rounded-lg bg-ink px-3 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                <Pencil size={15} />
                Edit
              </button>

              <button
                type="button"
                onClick={() => setSelectedHoliday(null)}
                className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink hover:bg-paper"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT HOLIDAY FORM */}
      {holidayFormOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3 sm:items-center sm:p-5">
          <div className="my-4 w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h3 className="text-lg font-semibold text-ink">
                  {editingHoliday ? 'Edit Holiday / Festival' : 'Add Holiday / Festival'}
                </h3>

                <p className="mt-0.5 text-xs text-muted">
                  Add a calendar holiday or observance.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setHolidayFormOpen(false)
                  setEditingHoliday(null)
                }}
                className="rounded-lg p-2 text-muted hover:bg-paper"
                aria-label="Close holiday form"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  Holiday / Festival name *
                </label>

                <input
                  autoFocus
                  value={holidayForm.holiday_name}
                  onChange={event => setHolidayForm({
                    ...holidayForm,
                    holiday_name: event.target.value,
                  })}
                  placeholder="Enter holiday or festival name"
                  className="w-full rounded-lg border border-line px-3 py-2.5 text-sm outline-none focus:border-ink"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  Date *
                </label>

                <input
                  type="date"
                  value={holidayForm.holiday_date}
                  onChange={event => setHolidayForm({
                    ...holidayForm,
                    holiday_date: event.target.value,
                  })}
                  className="w-full rounded-lg border border-line px-3 py-2.5 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">
                    Region
                  </label>

                  <select
                    value={holidayForm.region}
                    onChange={event => setHolidayForm({
                      ...holidayForm,
                      region: event.target.value as HolidayForm['region'],
                    })}
                    className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm"
                  >
                    {REGIONS.map(item => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">
                    Holiday type
                  </label>

                  <select
                    value={holidayForm.holiday_type}
                    onChange={event => setHolidayForm({
                      ...holidayForm,
                      holiday_type: event.target.value as HolidayForm['holiday_type'],
                    })}
                    className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm"
                  >
                    {HOLIDAY_TYPES.map(item => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  Duration
                </label>

                <div className="rounded-lg border border-line bg-paper px-3 py-2.5 text-sm text-ink">
                  All day
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  Description
                </label>

                <textarea
                  rows={3}
                  value={holidayForm.description}
                  onChange={event => setHolidayForm({
                    ...holidayForm,
                    description: event.target.value,
                  })}
                  placeholder="Add holiday details..."
                  className="w-full resize-y rounded-lg border border-line px-3 py-2.5 text-sm outline-none focus:border-ink"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-line px-5 py-4">
              <button
                type="button"
                onClick={() => {
                  setHolidayFormOpen(false)
                  setEditingHoliday(null)
                }}
                className="rounded-lg border border-line px-4 py-2.5 text-sm font-medium text-ink hover:bg-paper"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={savingHoliday}
                onClick={() => void saveHoliday()}
                className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {savingHoliday && (
                  <LoaderCircle size={16} className="animate-spin" />
                )}

                {editingHoliday ? 'Save changes' : 'Add holiday'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EVENT DETAILS */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/40 p-3"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="my-auto w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl"
            onClick={event => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Calendar event
                </p>

                <h3 className="mt-1 break-words text-xl font-semibold text-ink">
                  {selectedEvent.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="rounded-lg p-2 text-muted hover:bg-paper"
              >
                <X size={19} />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm text-ink">
              <div className="flex items-center gap-2">
                <CalendarDays size={16} className="text-muted" />

                {new Date(selectedEvent.start_at).toLocaleDateString('en-IN', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  timeZone: TIME_ZONE,
                })}
              </div>

              <div className="rounded-lg bg-paper p-3">
                <p className="text-xs text-muted">Event type</p>
                <p className="mt-1 font-medium">
                  {getEventTypeLabel(selectedEvent.event_type)}
                </p>

                <p className="mt-3 text-xs text-muted">Meeting type</p>
                <p className="mt-1 font-medium">
                  {getMeetingTypeLabel(selectedEvent.meeting_type)}
                </p>
              </div>

              {!selectedEvent.all_day && (
                <div className="flex items-center gap-2">
                  <Clock3 size={16} className="text-muted" />
                  {getTime(selectedEvent.start_at)} – {getTime(selectedEvent.end_at)}
                </div>
              )}

              {selectedEvent.all_day && (
                <div className="flex items-center gap-2">
                  <Clock3 size={16} className="text-muted" />
                  All day
                </div>
              )}

              {selectedEvent.location && (
                <div className="flex items-center gap-2">
                  <MapPin size={16} className="text-muted" />
                  {selectedEvent.location}
                </div>
              )}

              {selectedEvent.meeting_link && (
                <div className="flex items-center gap-2">
                  <Video size={16} className="text-muted" />

                  <a
                    href={selectedEvent.meeting_link}
                    target="_blank"
                    rel="noreferrer"
                    className="break-all text-blue-600 underline"
                    onClick={event => event.stopPropagation()}
                  >
                    Join meeting
                  </a>
                </div>
              )}

              {selectedEvent.description && (
                <p className="whitespace-pre-wrap text-muted">
                  {selectedEvent.description}
                </p>
              )}

              <div className="border-t border-line pt-4">
                <div className="mb-3 flex items-center gap-2 font-semibold text-ink">
                  <Users size={17} />
                  Meeting members

                  <span className="text-xs font-normal text-muted">
                    ({eventMembers(selectedEvent).length})
                  </span>
                </div>

                <div className="space-y-2">
                  {eventMembers(selectedEvent).map((member, index) => (
                    <div
                      key={`${member.event_id}-${member.profile_id || index}`}
                      className="flex items-center justify-between gap-3 rounded-lg bg-paper px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-ink">
                          {getMemberName(member.profile_id)
                            .split(' ')
                            .map(part => part[0])
                            .slice(0, 2)
                            .join('')
                            .toUpperCase()}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">
                            {getMemberName(member.profile_id)}
                          </p>

                          <p className="text-xs capitalize text-muted">
                            {member.is_organizer
                              ? 'Organiser'
                              : member.response_status.replace('_', ' ')}
                          </p>
                        </div>
                      </div>

                      {member.is_organizer && (
                        <span className="shrink-0 rounded-full bg-paper px-2 py-1 text-[10px] font-semibold text-ink">
                          Organiser
                        </span>
                      )}
                    </div>
                  ))}

                  {eventMembers(selectedEvent).length === 0 && (
                    <p className="text-sm text-muted">
                      No meeting members have been added to this event.
                    </p>
                  )}
                </div>
              </div>

              <div className="border-t border-line pt-3 text-xs text-muted">
                Scheduled by: {creatorName(selectedEvent)}
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => void deleteEvent(selectedEvent)}
                className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
              >
                <Trash2 size={15} />
                Delete
              </button>

              <button
                type="button"
                onClick={() => openEdit(selectedEvent)}
                className="inline-flex items-center gap-2 rounded-lg bg-ink px-3 py-2 text-sm font-medium text-white"
              >
                <Pencil size={15} />
                Edit event
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT EVENT FORM */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3 sm:items-center sm:p-5">
          <div className="my-4 w-full max-w-2xl rounded-2xl bg-white shadow-2xl">

            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h3 className="text-lg font-semibold text-ink">
                  {editingEvent ? 'Edit event' : 'Create event'}
                </h3>

                <p className="mt-0.5 text-xs text-muted">
                  {form.date ? formatDateLong(form.date) : 'New calendar event'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-2 text-muted hover:bg-paper"
              >
                <X size={19} />
              </button>
            </div>

            <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5">

              {/* EVENT TITLE */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  Event title *
                </label>

                <input
                  autoFocus
                  value={form.title}
                  onChange={event => setForm({
                    ...form,
                    title: event.target.value,
                  })}
                  placeholder="Enter event or meeting title"
                  className="w-full rounded-lg border border-line px-3 py-2.5 text-sm outline-none focus:border-ink"
                />
              </div>

              {/* EVENT TYPE AND MEETING TYPE */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">
                    Event type *
                  </label>

                  <select
                    value={form.event_type}
                    onChange={event => setForm({
                      ...form,
                      event_type: event.target.value as EventType,
                    })}
                    className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm"
                  >
                    {EVENT_TYPES.map(item => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">
                    Meeting type *
                  </label>

                  <select
                    value={form.meeting_type}
                    onChange={event => setForm({
                      ...form,
                      meeting_type: event.target.value as MeetingType,
                    })}
                    className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm"
                  >
                    {MEETING_TYPES.map(item => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* DATE */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  Date *
                </label>

                <input
                  type="date"
                  value={form.date}
                  onChange={event => setForm({
                    ...form,
                    date: event.target.value,
                  })}
                  className="w-full rounded-lg border border-line px-3 py-2.5 text-sm"
                />
              </div>

              {/* ALL DAY */}
              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={form.all_day}
                  onChange={event => setForm({
                    ...form,
                    all_day: event.target.checked,
                  })}
                  className="h-4 w-4 rounded"
                />
                All-day event
              </label>

              {/* RECURRING MEETING */}
              {!editingEvent && (
                <div className="rounded-xl border border-line bg-paper p-3">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={form.recurring_meeting}
                      onChange={event => setForm({
                        ...form,
                        recurring_meeting: event.target.checked,
                      })}
                      className="mt-0.5 h-4 w-4 rounded"
                    />

                    <span>
                      <span className="block text-sm font-semibold text-ink">
                        Recurring meeting
                      </span>

                      <span className="mt-1 block text-xs text-muted">
                        Repeat every week on the same weekday until the end of this quarter.
                      </span>
                    </span>
                  </label>

                  {form.recurring_meeting && form.date && (
                    <div className="mt-3 border-t border-line pt-3">
                      <p className="text-xs font-medium text-ink">
                        {getWeeklyDatesUntilQuarterEnd(form.date).length} meetings will be created
                      </p>

                      <p className="mt-1 text-xs text-muted">
                        {formatDateLong(form.date)} to{' '}
                        {formatDateLong(
                          getWeeklyDatesUntilQuarterEnd(form.date).slice(-1)[0]
                        )}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* TIME */}
              {!form.all_day && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-ink">
                      Start time
                    </label>

                    <input
                      type="time"
                      value={form.start_time}
                      onChange={event => setForm({
                        ...form,
                        start_time: event.target.value,
                      })}
                      className="w-full rounded-lg border border-line px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-ink">
                      End time
                    </label>

                    <input
                      type="time"
                      value={form.end_time}
                      onChange={event => setForm({
                        ...form,
                        end_time: event.target.value,
                      })}
                      className="w-full rounded-lg border border-line px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
              )}

              {/* TEAM MEMBERS */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  Meeting members — Otomatiks team only
                </label>

                <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-line p-2">
                  {team.length === 0 ? (
                    <p className="p-2 text-sm text-muted">
                      No active team members found.
                    </p>
                  ) : (
                    team.map(member => (
                      <label
                        key={member.id}
                        className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-paper"
                      >
                        <input
                          type="checkbox"
                          checked={
                            member.id === profile?.id ||
                            form.guest_ids.includes(member.id)
                          }
                          disabled={member.id === profile?.id}
                          onChange={() => toggleGuest(member.id)}
                          className="h-4 w-4 rounded"
                        />

                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-ink">
                            {member.full_name}
                            {member.id === profile?.id ? ' (You)' : ''}
                          </span>

                          <span className="block truncate text-xs text-muted">
                            {member.email}
                          </span>
                        </span>
                      </label>
                    ))
                  )}
                </div>

                <p className="mt-1 text-xs text-muted">
                  You are automatically included as the organiser.
                </p>
              </div>

              {/* LOCATION AND MEETING LINK */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">
                    Location
                  </label>

                  <input
                    value={form.location}
                    onChange={event => setForm({
                      ...form,
                      location: event.target.value,
                    })}
                    placeholder="Office / venue"
                    className="w-full rounded-lg border border-line px-3 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">
                    Meeting link
                  </label>

                  <input
                    value={form.meeting_link}
                    onChange={event => setForm({
                      ...form,
                      meeting_link: event.target.value,
                    })}
                    placeholder="https://..."
                    className="w-full rounded-lg border border-line px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              {/* DESCRIPTION */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  Description
                </label>

                <textarea
                  rows={3}
                  value={form.description}
                  onChange={event => setForm({
                    ...form,
                    description: event.target.value,
                  })}
                  placeholder="Add agenda or other event details..."
                  className="w-full resize-y rounded-lg border border-line px-3 py-2.5 text-sm outline-none focus:border-ink"
                />
              </div>
            </div>

            {/* FORM ACTIONS */}
            <div className="flex justify-end gap-2 border-t border-line px-5 py-4">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg border border-line px-4 py-2.5 text-sm font-medium text-ink hover:bg-paper"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => void saveEvent()}
                className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving && (
                  <LoaderCircle size={16} className="animate-spin" />
                )}

                {editingEvent ? 'Save changes' : 'Create event'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
