import type { H3Event } from 'h3'
import type { User } from '#auth-utils'
import { createHash, randomBytes } from 'node:crypto'

// How long the staff and management logins last.
export const ADMIN_LOGIN_SECONDS = 7 * 24 * 60 * 60

// A secret made once and kept in the database, mixed into the staff and management login keys below.
let salt = ''
function loginSalt() {
  if (salt) return salt
  const db = useDb()
  const saved = db.prepare(`SELECT value FROM settings WHERE name = 'login_salt'`).get() as { value: string } | undefined
  salt = saved?.value ?? randomBytes(32).toString('hex')
  if (!saved) db.prepare(`INSERT INTO settings (name, value) VALUES ('login_salt', ?)`).run(salt)
  return salt
}

// Every staff or management login carries a key made from that login's current password.
// Change the password on Railway and the key changes, so every phone still logged in with the old one is logged out.
export function staffKey(event: H3Event, manager: boolean) {
  const { adminPassword, managerPassword } = useRuntimeConfig(event)
  const password = String((manager ? managerPassword : adminPassword) ?? '')
  return createHash('sha256').update(`${loginSalt()}:${manager ? 'management' : 'staff'}:${password}`).digest('base64url').slice(0, 24)
}

// The keys that still work right now, for staff notifications.
export function workingStaffKeys(event: H3Event) {
  const keys = [staffKey(event, false)]
  if (useRuntimeConfig(event).managerPassword) keys.push(staffKey(event, true))
  return keys
}

// Why a login has stopped working, or null if it's still fine.
// A player's login stops when their account is deleted, or when their password changes (that logs out their other phones).
// A staff or management login stops after a week, or when its password is changed on Railway.
export function loginProblem(event: H3Event, user: User | undefined): string | null {
  if (!user) return 'Please log in'
  if (user.role === 'user') {
    const row = useDb().prepare('SELECT login_version FROM users WHERE id = ?').get(user.id) as { login_version: number } | undefined
    if (!row) return 'This account no longer exists'
    if (row.login_version !== (user.v ?? 0)) return 'Your password was changed. Please log in again.'
    return null
  }
  if (user.role === 'admin') {
    if (!user.loggedInAt || Date.now() - user.loggedInAt > ADMIN_LOGIN_SECONDS * 1000) return 'Please log in again'
    if (user.key !== staffKey(event, !!user.manager)) return 'Please log in again'
    return null
  }
  return 'Please log in again'
}

// Stops the request unless someone with a working login sent it. A login that stopped working is cleared.
export async function requireLogin(event: H3Event) {
  const { user } = await requireUserSession(event)
  const problem = loginProblem(event, user)
  if (problem) {
    await clearUserSession(event)
    throw createError({ statusCode: 401, statusMessage: problem })
  }
  return user
}

// Stops the request unless a signed-in visitor sent it.
export async function requireChatUser(event: H3Event) {
  const user = await requireLogin(event)
  if (user.role !== 'user') {
    throw createError({ statusCode: 403, statusMessage: 'Only visitors can use this' })
  }
  return user
}

// Stops the request unless staff or management sent it.
export async function requireAdmin(event: H3Event) {
  const user = await requireLogin(event)
  if (user.role !== 'admin') {
    throw createError({ statusCode: 403, statusMessage: 'Admins only' })
  }
  return user
}
