import type { H3Event } from 'h3'

// Stops people guessing passwords: too many wrong tries means a 15-minute wait.
//
// Wrong tries are counted per "key". Each login checks several keys at once:
//   - this device + this account   (5 tries)  normal typos stay fine
//   - this account from anywhere   (20 tries) stops guessing from many devices
//   - this device on any account   (20 tries) stops trying many usernames
// Counts are kept in memory, so restarting the server clears them.

const WINDOW_MS = 15 * 60 * 1000

interface Limit { key: string, max: number }
interface Tries { count: number, firstAt: number }

const tries = new Map<string, Tries>()

function current(key: string, now: number) {
  const entry = tries.get(key)
  if (entry && now - entry.firstAt >= WINDOW_MS) {
    tries.delete(key)
    return undefined
  }
  return entry
}

// Builds the keys for one login attempt.
export function loginLimits(event: H3Event, account: string): Limit[] {
  // Hosts like Railway sit behind a proxy, which passes the visitor's address along.
  const device = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  return [
    { key: `device+account:${device}:${account}`, max: 5 },
    { key: `account:${account}`, max: 20 },
    { key: `device:${device}`, max: 20 }
  ]
}

// Call before checking the password. Stops the request if any limit is used up.
export function checkLoginLimit(limits: Limit[]) {
  const now = Date.now()
  let waitMs = 0
  let onlyThisPhone = true
  for (const { key, max } of limits) {
    const entry = current(key, now)
    if (entry && entry.count >= max) {
      waitMs = Math.max(waitMs, entry.firstAt + WINDOW_MS - now)
      if (key.startsWith('account:')) onlyThisPhone = false
    }
  }
  if (waitMs > 0) {
    const minutes = Math.ceil(waitMs / 60000)
    throw createError({
      statusCode: 429,
      statusMessage: `Too many wrong tries${onlyThisPhone ? ' on this phone' : ''}. Please wait ${minutes} minute${minutes === 1 ? '' : 's'} and try again.`
    })
  }
}

// Call when the password was wrong.
export function recordLoginFailure(limits: Limit[]) {
  const now = Date.now()
  for (const { key } of limits) {
    const entry = current(key, now)
    if (entry) entry.count++
    else tries.set(key, { count: 1, firstAt: now })
  }
  // Keep memory small: now and then, drop counts that have run out.
  if (tries.size > 10_000) {
    for (const [key, entry] of tries) if (now - entry.firstAt >= WINDOW_MS) tries.delete(key)
  }
}

// Call after a correct password, so earlier typos on this device don't count any more.
export function clearLoginFailures(limits: Limit[]) {
  tries.delete(limits[0]!.key)
}
