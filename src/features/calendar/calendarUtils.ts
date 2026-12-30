
export function addDays(date: Date, amount: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + amount)
  return result
}

export function addMonths(date: Date, amount: number): Date {
  const result = new Date(date)
  const originalDay = result.getDate()

  result.setDate(1)
  result.setMonth(result.getMonth() + amount)

  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0,
  ).getDate()

  result.setDate(Math.min(originalDay, lastDay))
  return result
}

export function addYears(date: Date, amount: number): Date {
  const result = new Date(date)
  const month = result.getMonth()
  const day = result.getDate()

  result.setDate(1)
  result.setFullYear(result.getFullYear() + amount)
  result.setMonth(month)

  const lastDay = new Date(
    result.getFullYear(),
    month + 1,
    0,
  ).getDate()

  result.setDate(Math.min(day, lastDay))
  return result
}

export function startOfDay(date: Date): Date {
  const result = new Date(date)
  result.setHours(0, 0, 0, 0)
  return result
}

export function endOfDay(date: Date): Date {
  const result = new Date(date)
  result.setHours(23, 59, 59, 999)
  return result
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

export function endOfMonth(date: Date): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth() + 1,
    0,
    23,
    59,
    59,
    999,
  )
}

export function startOfWeek(date: Date, weekStartsOn = 0): Date {
  const result = startOfDay(date)
  const difference = (result.getDay() - weekStartsOn + 7) % 7
  result.setDate(result.getDate() - difference)
  return result
}

export function endOfWeek(date: Date, weekStartsOn = 0): Date {
  const result = startOfWeek(date, weekStartsOn)
  result.setDate(result.getDate() + 6)
  return endOfDay(result)
}

export function eachDay(start: Date, end: Date): Date[] {
  const days: Date[] = []
  const cursor = startOfDay(start)
  const last = startOfDay(end)

  while (cursor <= last) {
    days.push(new Date(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }

  return days
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function sameMonth(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth()
  )
}

export function isToday(date: Date): boolean {
  return sameDay(date, new Date())
}

export function parseISO(value: string): Date {
  return new Date(value)
}

export function format(date: Date, pattern: string): string {
  const months = [
    'January', 'February', 'March', 'April',
    'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December',
  ]

  const weekdays = [
    'Sunday', 'Monday', 'Tuesday', 'Wednesday',
    'Thursday', 'Friday', 'Saturday',
  ]

  const hour = date.getHours()

  const replacements: Record<string, string> = {
    yyyy: String(date.getFullYear()),
    MMMM: months[date.getMonth()],
    MMM: months[date.getMonth()].slice(0, 3),
    MM: String(date.getMonth() + 1).padStart(2, '0'),
    dd: String(date.getDate()).padStart(2, '0'),
    d: String(date.getDate()),
    EEEE: weekdays[date.getDay()],
    EEE: weekdays[date.getDay()].slice(0, 3),
    HH: String(hour).padStart(2, '0'),
    h: String(hour % 12 || 12),
    mm: String(date.getMinutes()).padStart(2, '0'),
    a: hour >= 12 ? 'PM' : 'AM',
  }

  return pattern.replace(
    /yyyy|MMMM|MMM|MM|dd|d|EEEE|EEE|HH|h|mm|a/g,
    token => replacements[token],
  )
}
