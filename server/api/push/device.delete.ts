// Turn notifications off for this device (used when logging out).
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const body = await readBody<{ endpoint?: string }>(event)
  useDb().prepare('DELETE FROM push_devices WHERE endpoint = ? AND user_id = ?').run(String(body?.endpoint ?? ''), user.id)
  return { ok: true }
})
