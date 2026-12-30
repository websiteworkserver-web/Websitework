// Staff mark a chat unread, so it stands out in the inbox until someone opens it again.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  const { changes } = useDb().prepare('UPDATE users SET marked_unread = 1 WHERE id = ?').run(id)
  if (!changes) throw createError({ statusCode: 404, statusMessage: 'This person no longer exists' })
  return { ok: true }
})
