// Create a visitor account (name + username + password).
export default defineEventHandler(async (event) => {
  const body = await readBody<{ name?: string, username?: string, password?: string }>(event)
  const name = (body?.name ?? '').trim().slice(0, 40)
  const username = (body?.username ?? '').trim().toLowerCase()
  const password = body?.password ?? ''

  if (!name) throw createError({ statusCode: 400, statusMessage: 'Please enter your name' })
  if (!/^[a-z0-9_.]{3,30}$/.test(username)) {
    throw createError({ statusCode: 400, statusMessage: 'Username: 3–30 letters, numbers, _ or .' })
  }
  if (password.length < 6) throw createError({ statusCode: 400, statusMessage: 'Password must be at least 6 characters' })

  const db = useDb()
  if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) {
    throw createError({ statusCode: 409, statusMessage: 'That username is taken' })
  }

  const { id } = db
    .prepare('INSERT INTO users (name, username, password_hash, is_guest, created_at) VALUES (?, ?, ?, 0, ?) RETURNING id')
    .get(name, username, await hashPassword(password), Date.now()) as { id: number }

  await setUserSession(event, { user: { id, name, role: 'user', guest: false } })
  return { ok: true }
})
