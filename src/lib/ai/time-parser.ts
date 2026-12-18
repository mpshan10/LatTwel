const MYANMAR_DIGITS = '၀၁၂၃၄၅၆၇၈၉'

export function normalizeDigits(text: string): string {
  return text.replace(/[၀-၉]/g, (ch) => String(MYANMAR_DIGITS.indexOf(ch)))
}

export interface ParsedClockTime {
  hour24: number
  minute: number
  second?: number
  delaySeconds?: number
  label: string
}

export interface MyanmarNow {
  hour: number
  minute: number
  second: number
  hhmm: string
  hhmmss: string
  dateKey: string
}

export function getMyanmarNow(date = new Date()): MyanmarNow {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Yangon',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date)

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00'
  const hour = Number(get('hour')) % 24
  const minute = Number(get('minute'))
  const second = Number(get('second')) % 60
  const hhmm = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  const hhmmss = `${hhmm}:${String(second).padStart(2, '0')}`
  const dateKey = `${get('year')}-${get('month')}-${get('day')}`
  return { hour, minute, second, hhmm, hhmmss, dateKey }
}

/**
 * Parses relative seconds like "in 5 sec", "after 5 seconds", "in 10s",
 * "5 seconds later", "၅ စက္ကန့်ကြာရင်", "၅ စက္ကန့်နေရင်".
 */
export function parseRelativeSeconds(raw: string): number | null {
  const normalized = normalizeDigits(raw)
  const relEn = normalized.match(
    /\b(?:in|after)\s+(\d{1,4})\s*(?:sec(?:ond)?s?|s)\b/i
  )
  const relEnLater = normalized.match(
    /\b(\d{1,4})\s*(?:sec(?:ond)?s?)\s*(?:later|from\s*now)\b/i
  )
  const relMy = normalized.match(/(\d{1,4})\s*စက္ကန့်\s*(?:ကြာ|နေ|အတွင်း)?/)
  const relMyanglish = normalized.match(
    /\b(\d{1,4})\s*(?:sakkan|sakkant)\b/i
  )
  const val = relEn
    ? Number(relEn[1])
    : relEnLater
      ? Number(relEnLater[1])
      : relMy
        ? Number(relMy[1])
        : relMyanglish
          ? Number(relMyanglish[1])
          : null

  if (val !== null && val >= 1 && val <= 3600) {
    return val
  }
  return null
}

function applyPeriodAdjustment(
  hour: number,
  meridiem: string | undefined,
  normalizedText: string
): number {
  let h = hour
  if (meridiem === 'pm' && h < 12) h += 12
  if (meridiem === 'am' && h === 12) h = 0

  if (!meridiem && h >= 1 && h <= 11) {
    const lower = normalizedText.toLowerCase()
    if (
      lower.includes('ညနေ') ||
      lower.includes('နေ့လယ်') ||
      lower.includes('ည') ||
      lower.includes('afternoon') ||
      lower.includes('evening') ||
      lower.includes('night') ||
      /\b(?:nyanay|nya\s*nay|nay\s*lae|nya)\b/i.test(lower)
    ) {
      h += 12
    }
  }
  return h % 24
}

/**
 * Parses clock times and relative offsets:
 * - "in 5 sec", "after 5 seconds", "၅ စက္ကန့်ကြာရင်"
 * - "05:08:31", "2:40", "14:40", "2:40 PM", "5:02am", "5:02မှာ"
 * - "5am", "5 am", "7 pm"
 * - "မနက် ၅ နာရီ", "၅ နာရီ ၁၀ မိနစ်", "ညနေ ၅ နာရီခွဲ"
 * - "in 1 min", "in 5 minutes", "after 2 mins", "၁ မိနစ်ကြာရင်", "၂ မိနစ်နေရင်"
 */
export function parseClockTime(
  raw: string,
  nowOverride?: { hour: number; minute: number; second?: number }
): ParsedClockTime | null {
  const normalized = normalizeDigits(raw)

  // 1. Relative seconds ("in 5 sec", "after 5 seconds", "၅ စက္ကန့်ကြာရင်")
  const relSecs = parseRelativeSeconds(normalized)
  if (relSecs !== null) {
    const base = nowOverride ?? getMyanmarNow()
    const baseSecs = base.hour * 3600 + base.minute * 60 + (base.second ?? 0)
    const total = (baseSecs + relSecs) % 86400
    const hour24 = Math.floor(total / 3600)
    const minute = Math.floor((total % 3600) / 60)
    const second = total % 60
    return {
      hour24,
      minute,
      second,
      delaySeconds: relSecs,
      label: `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`,
    }
  }

  // 2. Relative minute offsets ("in 1 min", "after 2 minutes", "၁ မိနစ်ကြာရင်", "၂ မိနစ်နေရင်")
  const relEn = normalized.match(/\b(?:in|after)\s+(\d{1,3})\s*(?:min(?:ute)?s?|m)\b/i)
  const relMy = normalized.match(/(\d{1,3})\s*မိနစ်\s*(?:ကြာ|နေ|အတွင်း)/)
  const relMinutes = relEn ? Number(relEn[1]) : relMy ? Number(relMy[1]) : null
  if (relMinutes !== null && relMinutes >= 1 && relMinutes <= 720) {
    const base = nowOverride ?? getMyanmarNow()
    const total = (base.hour * 60 + base.minute + relMinutes) % 1440
    const hour24 = Math.floor(total / 60)
    const minute = total % 60
    return {
      hour24,
      minute,
      label: `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    }
  }

  // 3. Explicit HH:MM:SS (e.g., "05:08:31")
  const hmsMatch = normalized.match(/(?:^|[^\d])(\d{1,2}):(\d{2}):(\d{2})(?:\s*(am|pm))?/i)
  if (hmsMatch) {
    const rawHour = Number(hmsMatch[1])
    const minute = Number(hmsMatch[2])
    const second = Number(hmsMatch[3])
    const meridiem = hmsMatch[4]?.toLowerCase()
    if (
      minute >= 0 &&
      minute <= 59 &&
      second >= 0 &&
      second <= 59 &&
      rawHour >= 0 &&
      rawHour <= 23
    ) {
      const hour24 = applyPeriodAdjustment(rawHour, meridiem, normalized)
      return {
        hour24,
        minute,
        second,
        label: `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`,
      }
    }
  }

  // 4. HH:MM (optional am/pm, works even when Burmese suffix follows like "5:02မှာ")
  const colonMatch = normalized.match(/(?:^|[^\d])(\d{1,2}):(\d{2})(?:\s*(am|pm))?/i)
  if (colonMatch) {
    const rawHour = Number(colonMatch[1])
    const minute = Number(colonMatch[2])
    const meridiem = colonMatch[3]?.toLowerCase()
    if (minute >= 0 && minute <= 59 && rawHour >= 0 && rawHour <= 23) {
      const hour24 = applyPeriodAdjustment(rawHour, meridiem, normalized)
      return {
        hour24,
        minute,
        label: `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      }
    }
  }

  // 5. Hour with am/pm without colon ("5am", "5 am", "7pm")
  const ampmMatch = normalized.match(/(?:^|[^\d])(\d{1,2})\s*(am|pm)/i)
  if (ampmMatch) {
    const rawHour = Number(ampmMatch[1])
    const meridiem = ampmMatch[2].toLowerCase()
    if (rawHour >= 1 && rawHour <= 12) {
      const hour24 = applyPeriodAdjustment(rawHour, meridiem, normalized)
      return {
        hour24,
        minute: 0,
        label: `${String(hour24).padStart(2, '0')}:00`,
      }
    }
  }

  // 6. Burmese "X နာရီ [Y မိနစ် | ခွဲ]" or Myanglish "X naryi [Y minit | khwae]"
  const myHourMatch =
    normalized.match(/(\d{1,2})\s*နာရီ(?:\s*(\d{1,2})\s*မိနစ်|(\s*ခွဲ))?/) ??
    normalized.match(
      /\b(\d{1,2})\s*(?:nar\s*yi|naryi|nayi)(?:\s*(\d{1,2})\s*(?:minit|min)|(\s*(?:khwae|kwae)))?/i
    )
  if (myHourMatch) {
    const rawHour = Number(myHourMatch[1])
    const minute = myHourMatch[2]
      ? Number(myHourMatch[2])
      : myHourMatch[3]
        ? 30
        : 0
    if (rawHour >= 0 && rawHour <= 23 && minute >= 0 && minute <= 59) {
      const hour24 = applyPeriodAdjustment(rawHour, undefined, normalized)
      return {
        hour24,
        minute,
        label: `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      }
    }
  }

  return null
}

export function isAlarmRequest(text: string): boolean {
  return /\b(alarm|remind(?:er)?|wake\s*me|alert\s*me|hnoe|thati\s*pay|thatipay)\b|နှိုးစက်|နှိုးပေး|သတိပေး/i.test(
    text
  )
}

/**
 * Returns true when `target` is due right now or within the last `windowMinutes`
 * (catch-up window protects against browser tab throttling), handling midnight wrap.
 */
export function isDueWithinWindow(
  target: ParsedClockTime,
  currentHour: number,
  currentMinute: number,
  windowMinutes = 2
): boolean {
  const targetTotal = target.hour24 * 60 + target.minute
  const currentTotal = currentHour * 60 + currentMinute
  let diff = currentTotal - targetTotal
  if (diff < -720) diff += 1440
  if (diff > 720) diff -= 1440
  return diff >= 0 && diff <= windowMinutes
}
