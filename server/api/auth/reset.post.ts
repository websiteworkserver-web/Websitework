// Set a new password with the one-time code the admin gave out.
export default defineEventHandler(async (event) => {
  const body = await readBody<{ username?: string, code?: string, password?: string }>(event)
  const username = String(body?.username ?? '').trim().toLowerCase()
  const code = String(body?.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  const password = String(body?.password ?? '')
  if (password.length < 6) throw createError({ statusCode: 400, statusMessage: 'Password must be at least 6 characters' })

  const limits = loginLimits(event, `reset:${username}`)
  checkLoginLimit(limits)

  const db = useDb()
  const row = db
    .prepare('SELECT id, name, reset_code_hash FROM users WHERE username = ? AND is_guest = 0 AND reset_expires_at > ?')
    .get(username, Date.now()) as { id: number, name: string, reset_code_hash: string | null } | undefined

  if (!row?.reset_code_hash || !(await verifyPassword(row.reset_code_hash, code))) {
    recordLoginFailure(limits)
    throw createError({ statusCode: 401, statusMessage: 'Wrong or expired code' })
  }

  // The old code is part of the check, so one code can never be used twice.
  const saved = db.prepare(`
    UPDATE users SET password_hash = ?, reset_code_hash = NULL, reset_expires_at = NULL, reset_asked_at = NULL
    WHERE id = ? AND reset_code_hash = ?
  `).run(await hashPassword(password), row.id, row.reset_code_hash)
  if (!saved.changes) throw createError({ statusCode: 401, statusMessage: 'Wrong or expired code' })

  clearLoginFailures(limits)
  await setUserSession(event, { user: { id: row.id, name: row.name, role: 'user' } })
  return { ok: true }
})
