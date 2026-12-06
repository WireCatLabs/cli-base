import { queryError, type Span } from "./types.js"

export const timezoneOf = (given?: string): string => {
  const zone = given ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC"
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone }).format(0)
  } catch {
    queryError("query.invalid-timezone", { start: 0, end: 0 }, "use an IANA timezone such as Europe/Madrid")
  }
  return zone
}
// Building a formatter costs about 0.4 ms and a CLI's start reads every date in its query examples: one per zone.
const formatters = new Map<string, Intl.DateTimeFormat>()
const formatterFor = (kind: "day" | "wall" | "today", zone: string, options: Intl.DateTimeFormatOptions) => {
  const key = `${kind} ${zone}`
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", { ...options, timeZone: zone })
    formatters.set(key, formatter)
  }
  return formatter
}
const calendar = (value: string, span: Span) => {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) queryError("query.invalid-date", span, "use an ISO date such as 2026-10-01")
  const year = Number(value.slice(0, 4)),
    month = Number(value.slice(5, 7)),
    day = Number(value.slice(8, 10))
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  date.setUTCHours(0, 0, 0, 0)
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
    queryError("query.invalid-date", span)
  return date
}
export const dayBoundary = (value: string, zone: string, next: boolean, span: Span): number => {
  const date = calendar(value, span)
  if (next) date.setUTCDate(date.getUTCDate() + 1)
  const wanted = date.getUTCFullYear() * 10000 + (date.getUTCMonth() + 1) * 100 + date.getUTCDate()
  const formatter = formatterFor("day", zone, { year: "numeric", month: "2-digit", day: "2-digit", era: "short" })
  const dayAt = (time: number) => {
    const parts = formatter.formatToParts(time)
    const value = (name: string) => Number(parts.find((p) => p.type === name)?.value)
    const year = parts.find((p) => p.type === "era")?.value === "BC" ? 1 - value("year") : value("year")
    return year * 10000 + value("month") * 100 + value("day")
  }
  let lo = date.getTime() - 2 * 86_400_000,
    hi = date.getTime() + 2 * 86_400_000
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (dayAt(mid) < wanted) lo = mid + 1
    else hi = mid
  }
  if (dayAt(lo) !== wanted)
    queryError("query.invalid-date", span, "this calendar day does not exist in the selected timezone")
  return lo
}
const WALL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/u
/**
 * A time with no zone, read in `zone`. A local time that daylight saving skips or repeats is refused.
 *
 * @experimental
 */
export const wallTime = (value: string, zone: string, span: Span): number => {
  const [, year, month, day, hour, minute, second = "0", fraction = "0"] = WALL.exec(value) ?? []
  if (year === undefined) queryError("query.invalid-date", span, "use YYYY-MM-DDTHH:mm, with optional seconds")
  const wanted = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
    Number(fraction.padEnd(3, "0")),
  )
  const check = new Date(wanted)
  if (
    check.getUTCDate() !== Number(day) ||
    check.getUTCHours() !== Number(hour) ||
    check.getUTCMinutes() !== Number(minute) ||
    check.getUTCSeconds() !== Number(second)
  )
    queryError("query.invalid-date", span)
  const formatter = formatterFor("wall", zone, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  })
  const shown = (instant: number) => {
    const parts = Object.fromEntries(formatter.formatToParts(instant).map((part) => [part.type, Number(part.value)]))
    return (
      Date.UTC(parts.year ?? 0, (parts.month ?? 1) - 1, parts.day, parts.hour, parts.minute, parts.second) +
      (((instant % 1000) + 1000) % 1000)
    )
  }
  const found = new Set<number>()
  for (const probe of [wanted - 86_400_000, wanted, wanted + 86_400_000]) {
    const candidate = wanted - (shown(probe) - probe)
    if (shown(candidate) === wanted) found.add(candidate)
  }
  if (found.size !== 1)
    queryError("query.invalid-date", span, "this local time is skipped or repeated by daylight saving; add an offset")
  return [...found][0] as number
}
const ZONED = /(?:Z|[+-]\d{2}:?\d{2})$/iu
/**
 * A typed date or time as epoch ms. A zone the value names wins; else it is read in `zone`. A date alone is the
 * start of that local day, or with `end` its last millisecond, so an inclusive `<=` keeps the whole day.
 */
export const zonedMoment = (value: string, zone: string, span: Span, { end = false } = {}): number => {
  if (/^\d{4}-\d{2}-\d{2}$/u.test(value)) return dayBoundary(value, zone, end, span) - (end ? 1 : 0)
  if (!ZONED.test(value)) return wallTime(value, zone, span)
  const time = Date.parse(value)
  if (!/^\d{4}-\d{2}-\d{2}T/u.test(value) || !Number.isFinite(time)) queryError("query.invalid-date", span)
  calendar(value.slice(0, 10), span)
  return time
}
const AGO = /^(\d+)(m|h|d)$/u
const MOMENT = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/u
const AGO_MS: Record<string, number> = { m: 60_000, h: 3_600_000, d: 86_400_000 }
const dayOf = (word: string, zone: string, now: number, span: Span): string => {
  const today = formatterFor("today", zone, { year: "numeric", month: "2-digit", day: "2-digit" }).format(now)
  if (word === "today") return today
  const date = calendar(today, span)
  date.setUTCDate(date.getUTCDate() - 1)
  return date.toISOString().slice(0, 10)
}
export interface DateRange {
  lower?: number
  upper?: number
  lower_inclusive: boolean
  upper_inclusive: boolean
}
/** @experimental */
export const dateEndpoint = (
  value: string,
  zone: string,
  side: "lower" | "upper",
  inclusive: boolean,
  span: Span,
  now = Date.now(),
): { time?: number; inclusive: boolean } => {
  if (value === "*") return { inclusive }
  const word = value.toLowerCase()
  if (word === "today" || word === "yesterday")
    return dateEndpoint(dayOf(word, zone, now, span), zone, side, inclusive, span)
  const [, amount, unit] = AGO.exec(word) ?? []
  if (amount && unit) return { time: now - Number(amount) * (AGO_MS[unit] ?? 0), inclusive }
  if (/^\d{4}-\d{2}-\d{2}$/u.test(value))
    return {
      time: dayBoundary(value, zone, side === "lower" ? !inclusive : inclusive, span),
      inclusive: side === "lower",
    }
  const [, day, hour, minute, second = "0", offset] = MOMENT.exec(value) ?? []
  if (day === undefined)
    queryError(
      "query.invalid-date",
      span,
      "use an ISO date, a date and time such as 2026-10-01T09:00 (optional seconds and offset), today, yesterday or " +
        "30m/2h/7d ago",
    )
  const moment = value.replace(" ", "T")
  if (offset === undefined) return { time: wallTime(moment, zone, span), inclusive }
  calendar(day, span)
  const time = Date.parse(moment)
  if (!Number.isFinite(time) || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59)
    queryError("query.invalid-date", span)
  return { time, inclusive }
}
export const dateRange = (
  lower: string,
  upper: string,
  lowerInclusive: boolean,
  upperInclusive: boolean,
  zone: string,
  span: Span,
  now = Date.now(),
): DateRange => {
  const since = lower === upper && AGO.test(lower.toLowerCase())
  const lo = dateEndpoint(lower, zone, "lower", lowerInclusive, span, now)
  const hi = dateEndpoint(since ? "*" : upper, zone, "upper", upperInclusive, span, now)
  return {
    ...(lo.time === undefined ? {} : { lower: lo.time }),
    ...(hi.time === undefined ? {} : { upper: hi.time }),
    lower_inclusive: lo.inclusive,
    upper_inclusive: hi.inclusive,
  }
}
