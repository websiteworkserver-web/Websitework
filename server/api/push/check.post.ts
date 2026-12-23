// For the "Details" in notification settings: is this device saved for this person, and how many are.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const userId = user.role === 'admin' ? 0 : user.id
  const { endpoint } = await readBody<{ endpoint?: string }>(event) ?? {}
  const db = useDb()
  const saved = !!db.prepare('SELECT 1 FROM push_devices WHERE endpoint = ? AND user_id = ?').get(String(endpoint ?? ''), userId)
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM push_devices WHERE user_id = ?').get(userId) as { n: number }
  return { saved, devices: n }
})
