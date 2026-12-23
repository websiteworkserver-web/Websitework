// A friend asks for an account through an invite link. It waits in the admin's inbox.
export default defineEventHandler(async (event) => {
  const code = String(getRouterParam(event, 'code') ?? '').toLowerCase()
  const body = await readBody<{ name?: string, contact?: string }>(event)
  const name = String(body?.name ?? '').trim().slice(0, 40)
  const contact = String(body?.contact ?? '').trim().slice(0, 60)

  if (!name) throw createError({ statusCode: 400, statusMessage: 'Please enter your name' })
  if (contact.replace(/\D/g, '').length < 7) {
    throw createError({ statusCode: 400, statusMessage: 'Please enter a phone or WhatsApp number' })
  }

  const db = useDb()
  const inviter = db.prepare('SELECT id, name FROM users WHERE invite_code = ? AND is_guest = 0').get(code) as { id: number, name: string } | undefined
  if (!inviter) throw createError({ statusCode: 404, statusMessage: 'This invite link doesn’t work any more' })

  // Every request counts, so nobody can flood the admin.
  const limits = loginLimits(event, `invite:${code}`)
  checkLoginLimit(limits)
  recordLoginFailure(limits)

  db.prepare('INSERT INTO account_requests (name, contact, invited_by, created_at) VALUES (?, ?, ?, ?)')
    .run(name, contact, inviter.id, Date.now())
  notify(event, 0, { title: name, body: `Wants an account (invited by ${inviter.name})`, url: '/admin' })
  return { ok: true }
})
