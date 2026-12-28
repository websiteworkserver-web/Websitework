// A logged-in player changes their password. Their other phones are logged out; this one stays in.
export default defineEventHandler(async (event) => {
  const user = await requireChatUser(event)
  const body = await readBody<{ current?: string, password?: string }>(event)
  const current = String(body?.current ?? '')
  const password = String(body?.password ?? '')
  if (password.length < 6) throw createError({ statusCode: 400, statusMessage: 'New password must be at least 6 characters' })

  const limits = loginLimits(event, `change:${user.id}`)
  checkLoginLimit(limits)
  const db = useDb()
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as { password_hash: string }
  if (!(await verifyPassword(row.password_hash, current))) {
    recordLoginFailure(limits)
    throw createError({ statusCode: 401, statusMessage: 'Your current password isn’t right. Try again.' })
  }
  clearLoginFailures(limits)

  const { login_version: v } = db
    .prepare('UPDATE users SET password_hash = ?, login_version = login_version + 1 WHERE id = ? RETURNING login_version')
    .get(await hashPassword(password), user.id) as { login_version: number }
  await setUserSession(event, { user: { id: user.id, name: user.name, role: 'user', v } })
  return { ok: true }
})
