// Turn notifications on for this device, for whoever is logged in.
export default defineEventHandler(async (event) => {
  const user = await requireLogin(event)
  const body = await readBody<{ endpoint?: string, keys?: { p256dh?: string, auth?: string } }>(event)
  const { endpoint, keys } = body ?? {}
  if (typeof endpoint !== 'string' || endpoint.length > 2000 || !isPushAddress(endpoint)
    || typeof keys?.p256dh !== 'string' || keys.p256dh.length > 200
    || typeof keys.auth !== 'string' || keys.auth.length > 100) {
    throw createError({ statusCode: 400, statusMessage: 'This browser can’t get notifications' })
  }

  const db = useDb()
  db.prepare(`
    INSERT INTO push_devices (endpoint, user_id, p256dh, auth, created_at, login_tag) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (endpoint, user_id) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, login_tag = excluded.login_tag
  `).run(endpoint, user.id, keys.p256dh, keys.auth, Date.now(), loginTag(user))
  // Ten devices per person is plenty; the oldest ones go.
  db.prepare(`
    DELETE FROM push_devices WHERE user_id = ? AND endpoint NOT IN
      (SELECT endpoint FROM push_devices WHERE user_id = ? ORDER BY created_at DESC LIMIT 10)
  `).run(user.id, user.id)
  return { ok: true }
})
