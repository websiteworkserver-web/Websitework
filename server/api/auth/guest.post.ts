// "Continue as guest": name is optional.
export default defineEventHandler(async (event) => {
  const body = await readBody<{ name?: string }>(event)
  const typed = (body?.name ?? '').trim().slice(0, 40)

  const db = useDb()
  const { id } = db
    .prepare('INSERT INTO users (name, is_guest, created_at) VALUES (?, 1, ?) RETURNING id')
    .get(typed || 'Guest', Date.now()) as { id: number }

  const name = typed || `Guest ${id}`
  if (!typed) db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, id)

  await setUserSession(event, { user: { id, name, role: 'user', guest: true } })
  return { ok: true }
})
