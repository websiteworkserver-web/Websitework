// Admin login. The username and password come from .env (NUXT_ADMIN_USERNAME / NUXT_ADMIN_PASSWORD).
import { timingSafeEqual } from 'node:crypto'

function same(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export default defineEventHandler(async (event) => {
  const { adminUsername, adminPassword } = useRuntimeConfig(event)
  if (!adminPassword) {
    throw createError({ statusCode: 500, statusMessage: 'Set NUXT_ADMIN_PASSWORD in .env first' })
  }

  const limits = loginLimits(event, 'admin')
  checkLoginLimit(limits)

  const body = await readBody<{ username?: string, password?: string }>(event)
  if (!same(body?.username ?? '', adminUsername) || !same(body?.password ?? '', adminPassword)) {
    recordLoginFailure(limits)
    throw createError({ statusCode: 401, statusMessage: 'Wrong admin username or password' })
  }

  clearLoginFailures(limits)

  await setUserSession(event, { user: { id: 0, name: 'Admin', role: 'admin' } })
  return { ok: true }
})
