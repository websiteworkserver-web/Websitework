// The admin ignores a forgot-password request.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  useDb().prepare('UPDATE users SET reset_asked_at = NULL WHERE id = ?').run(Number(getRouterParam(event, 'id')))
  return { ok: true }
})
