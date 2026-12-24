// Someone forgot their password: put a request in the admin's inbox.
// The answer is always the same, so nobody can use this to find out which usernames exist.
export default defineEventHandler(async (event) => {
  const body = await readBody<{ username?: string }>(event)
  const username = String(body?.username ?? '').trim().toLowerCase()
  if (!username) throw createError({ statusCode: 400, statusMessage: 'Please enter your username' })

  // Every request counts, so nobody can flood the admin.
  const limits = loginLimits(event, `forgot:${username}`)
  checkLoginLimit(limits)
  recordLoginFailure(limits)

  const user = useDb()
    .prepare('UPDATE users SET reset_asked_at = ? WHERE username = ? AND is_guest = 0 RETURNING COALESCE(nickname, name) AS name')
    .get(Date.now(), username) as { name: string } | undefined
  if (user) notify(event, 0, { title: user.name, body: 'Forgot their password', url: '/admin' })
  return { ok: true }
})
