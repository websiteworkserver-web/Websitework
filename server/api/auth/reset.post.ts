// Forgot password: the player proves it's them with the username, email and phone they signed up with,
// then chooses a new password straight away. No code and no staff step.
export default defineEventHandler(async (event) => {
  const body = await readBody<{ username?: string, email?: string, phone?: string, password?: string }>(event)
  const username = cleanUsername(body?.username)
  const email = String(body?.email ?? '').trim().toLowerCase()
  const phoneDigits = String(body?.phone ?? '').replace(/\D/g, '')
  const password = String(body?.password ?? '')
  if (!username || !email || !phoneDigits) throw createError({ statusCode: 400, statusMessage: 'Please fill in your username, email and phone number' })
  if (password.length < 6) throw createError({ statusCode: 400, statusMessage: 'Password must be at least 6 characters' })

  const limits = loginLimits(event, `reset:${username}`)
  checkLoginLimit(limits)

  const db = useDb()
  const row = db
    .prepare('SELECT id, name, email, phone FROM users WHERE username = ? AND is_guest = 0')
    .get(username) as { id: number, name: string, email: string | null, phone: string | null } | undefined

  // All three must match. The message never says which part was wrong, so nobody can guess piece by piece.
  const matches = row && row.email && row.phone
    && row.email.trim().toLowerCase() === email
    && row.phone.replace(/\D/g, '') === phoneDigits
  if (!matches) {
    recordLoginFailure(limits)
    throw createError({ statusCode: 401, statusMessage: 'Those details don’t match our records. Check your username, email and phone number.' })
  }

  // The new password logs out every other phone, in case someone else had their login.
  const { login_version: v } = db
    .prepare('UPDATE users SET password_hash = ?, login_version = login_version + 1, reset_code_hash = NULL, reset_expires_at = NULL, reset_asked_at = NULL WHERE id = ? RETURNING login_version')
    .get(await hashPassword(password), row.id) as { login_version: number }

  clearLoginFailures(limits)
  await setUserSession(event, { user: { id: row.id, name: row.name, role: 'user', v } })
  notify(event, 0, { title: adminNameFor(row.id, row.name), body: 'Reset their password', url: '/admin' })
  return { ok: true }
})
