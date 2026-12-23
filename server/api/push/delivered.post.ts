// The background script on a phone says a notification arrived, so the sender can see "Delivered".
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const id = Number((await readBody<{ id?: number }>(event))?.id)
  if (!Number.isInteger(id) || id <= 0) return { ok: false }
  if (user.role === 'admin') {
    // A visitor's message reached the admin's phone.
    const row = useDb().prepare(`SELECT user_id AS userId FROM messages WHERE id = ? AND sender = 'user'`).get(id) as { userId: number } | undefined
    if (row) markDelivered(row.userId, 'user', id)
  } else {
    // The admin's reply reached this visitor's phone.
    markDelivered(user.id, 'admin', id)
  }
  return { ok: true }
})
