// The admin makes an account for someone. If it answers a friend's request, the request is closed
// and the account remembers who invited them.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody<{ name?: string, username?: string, password?: string, email?: string, phone?: string, requestId?: number }>(event)

  const db = useDb()
  let invitedBy: number | null = null
  const requestId = Number(body?.requestId) || 0
  let fromRequest: { email: string | null, contact: string } | undefined
  if (requestId) {
    const request = db.prepare(`SELECT invited_by, email, contact FROM account_requests WHERE id = ? AND status = 'open'`)
      .get(requestId) as { invited_by: number | null, email: string | null, contact: string } | undefined
    if (!request) throw createError({ statusCode: 404, statusMessage: 'That request was already answered' })
    invitedBy = request.invited_by
    fromRequest = request
  }
  // Staff don't see a friend's email, so it comes from their request.
  const account = checkNewAccount({
    ...body,
    email: body?.email || fromRequest?.email || '',
    phone: body?.phone || fromRequest?.contact || ''
  })

  const id = await createAccount(event, account, invitedBy)
  if (requestId) db.prepare(`UPDATE account_requests SET status = 'made' WHERE id = ?`).run(requestId)
  return { id, name: account.name, username: account.username }
})
