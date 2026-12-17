// Visitor login with username + password.
export default defineEventHandler(async (event) => {
  const body = await readBody<{ username?: string, password?: string }>(event)
  const username = (body?.username ?? '').trim().toLowerCase()

  const limits = loginLimits(event, `user:${username}`)
  checkLoginLimit(limits)

  const row = useDb()
    .prepare('SELECT id, name, password_hash FROM users WHERE username = ? AND is_guest = 0')
    .get(username) as { id: number, name: string, password_hash: string } | undefined

  if (!row || !(await verifyPassword(row.password_hash, body?.password ?? ''))) {
    recordLoginFailure(limits)
    throw createError({ statusCode: 401, statusMessage: 'Wrong username or password' })
  }

  clearLoginFailures(limits)
  await setUserSession(event, { user: { id: row.id, name: row.name, role: 'user' } })
  return { ok: true }
})
