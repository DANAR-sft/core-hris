import { TZDate } from '@date-fns/tz'
import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { id } from 'date-fns/locale'

export type CalendarViewMode = 'week' | 'month'

export function getZoneShortLabel(timeZoneId: string): string {
  switch (timeZoneId) {
    case 'Asia/Jakarta':
      return 'WIB'
    case 'Asia/Makassar':
      return 'WITA'
    case 'Asia/Jayapura':
      return 'WIT'
    default:
      return timeZoneId
  }
}

export function getTodayInZone(timeZoneId: string, nowMs = Date.now()): string {
  return format(new TZDate(nowMs, timeZoneId), 'yyyy-MM-dd')
}

export function formatClockInZone(nowMs: number, timeZoneId: string): string {
  return format(new TZDate(nowMs, timeZoneId), 'HH:mm:ss')
}

export function formatFullDateInZone(nowMs: number, timeZoneId: string): string {
  return format(new TZDate(nowMs, timeZoneId), 'EEEE, dd MMM yyyy', { locale: id })
}

export function formatTimeInZone(isoUtc: string, timeZoneId: string): string {
  return format(new TZDate(isoUtc, timeZoneId), 'HH:mm')
}

export function formatDateTimeInZone(isoUtc: string, timeZoneId: string): string {
  return format(new TZDate(isoUtc, timeZoneId), 'dd MMM yyyy, HH:mm', { locale: id })
}

export function formatUtcTime(isoUtc: string): string {
  return format(new TZDate(isoUtc, 'UTC'), 'HH:mm')
}

export function formatTimeOnly(timeStr: string): string {
  return timeStr.slice(0, 5)
}

export function normalizeTimeForApi(timeStr: string): string {
  return timeStr.length === 5 ? `${timeStr}:00` : timeStr
}

export function getCalendarDays(anchorDate: string, viewMode: CalendarViewMode): Date[] {
  const anchor = parseISO(anchorDate)

  if (viewMode === 'week') {
    return eachDayOfInterval({
      start: startOfWeek(anchor, { weekStartsOn: 1 }),
      end: endOfWeek(anchor, { weekStartsOn: 1 }),
    })
  }

  return eachDayOfInterval({
    start: startOfWeek(startOfMonth(anchor), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(anchor), { weekStartsOn: 1 }),
  })
}

export function getCalendarRange(anchorDate: string, viewMode: CalendarViewMode): {
  from: string
  to: string
  days: Date[]
} {
  const days = getCalendarDays(anchorDate, viewMode)
  return {
    from: format(days[0], 'yyyy-MM-dd'),
    to: format(days[days.length - 1], 'yyyy-MM-dd'),
    days,
  }
}

export function getCalendarTitle(anchorDate: string, viewMode: CalendarViewMode): string {
  const anchor = parseISO(anchorDate)

  if (viewMode === 'week') {
    const start = startOfWeek(anchor, { weekStartsOn: 1 })
    const end = endOfWeek(anchor, { weekStartsOn: 1 })
    if (start.getMonth() === end.getMonth()) {
      return `${format(start, 'dd')} – ${format(end, 'dd MMM yyyy', { locale: id })}`
    }
    return `${format(start, 'dd MMM', { locale: id })} – ${format(end, 'dd MMM yyyy', { locale: id })}`
  }

  return format(anchor, 'MMMM yyyy', { locale: id })
}

export function getRelativeDateKey(dateKey: string, offsetDays: number): string {
  return format(addDays(parseISO(dateKey), offsetDays), 'yyyy-MM-dd')
}

export function formatMinutesAsHours(totalMinutes: number): string {
  if (totalMinutes < 60) return `${totalMinutes} mnt`
  const hours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  return mins > 0 ? `${hours}j ${mins}m` : `${hours}j`
}
