import type { H3Event } from 'h3'

// Speed limits, like "at most 30 messages a minute". They stop floods from scripts
// without getting in the way of normal people. Kept in memory, so restarting the server resets them.

export const MINUTE = 60 * 1000
export const HOUR = 60 * MINUTE

const hits = new Map<string, number[]>()

// The phone or network a request came from. Railway passes on the visitor's real address.
export function deviceOf(event: H3Event) {
  return getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
}

// Counts one more for `key`, or stops the request when the limit for that stretch of time is used up.
export function speedLimit(key: string, max: number, windowMs: number, message: string) {
  const now = Date.now()
  const recent = (hits.get(key) ?? []).filter(at => now - at < windowMs)
  if (recent.length >= max) {
    hits.set(key, recent)
    throw createError({ statusCode: 429, statusMessage: message })
  }
  recent.push(now)
  hits.set(key, recent)

  // Keep memory small: now and then, forget keys with nothing in the last day.
  if (hits.size > 20_000) {
    for (const [k, times] of hits) if (now - times[times.length - 1]! > 24 * HOUR) hits.delete(k)
  }
}
