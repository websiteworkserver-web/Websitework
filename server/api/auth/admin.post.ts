// Admin login. The username and password come from .env (NUXT_ADMIN_USERNAME / NUXT_ADMIN_PASSWORD).
// The management login (NUXT_MANAGER_USERNAME / NUXT_MANAGER_PASSWORD) opens the same inbox and also shows players' email and phone.
import { timingSafeEqual } from 'node:crypto'

function same(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export default defineEventHandler(async (event) => {
  const { adminUsername, adminPassword, managerUsername, managerPassword } = useRuntimeConfig(event)
  if (!adminPassword) {
    throw createError({ statusCode: 500, statusMessage: 'Set NUXT_ADMIN_PASSWORD in .env first' })
  }

  // Only the phone that keeps typing wrong passwords is blocked, so a stranger can't lock out staff or management.
  const limits = loginLimits(event, 'admin').filter(l => !l.key.startsWith('account:'))
  checkLoginLimit(limits)

  const body = await readBody<{ username?: string, password?: string }>(event)
  const username = body?.username ?? ''
  const password = body?.password ?? ''
  const manager = !!managerPassword && same(username, managerUsername) && same(password, managerPassword)
  if (!manager && (!same(username, adminUsername) || !same(password, adminPassword))) {
    recordLoginFailure(limits)
    throw createError({ statusCode: 401, statusMessage: 'Wrong admin username or password' })
  }

  clearLoginFailures(limits)

  // Staff and management stay logged in for 1 week (players get 30 days).
  // The key comes from the password: change the password on Railway and every phone logged in with the old one is logged out.
  await setUserSession(event, { user: { id: 0, name: manager ? 'Management' : 'Admin', role: 'admin', manager, loggedInAt: Date.now(), key: staffKey(event, manager) } }, { maxAge: ADMIN_LOGIN_SECONDS })
  return { ok: true }
})
