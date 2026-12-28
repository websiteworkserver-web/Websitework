// Create a visitor account (name, email, phone, username, password).
// From a friend's invite link, the code says who invited them.
export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const account = checkNewAccount(body)

  let invitedBy: number | null = null
  const code = String(body?.invite ?? '').trim().toLowerCase()
  if (code) {
    const inviter = useDb().prepare('SELECT id FROM users WHERE invite_code = ? AND is_guest = 0').get(code) as { id: number } | undefined
    invitedBy = inviter?.id ?? null
  }

  // A script can't make hundreds of accounts: at most 10 new accounts an hour from one phone or network.
  speedLimit(`signup:${deviceOf(event)}`, 10, HOUR, 'Too many new accounts from this phone. Please try again in an hour.')

  const id = await createAccount(event, account, invitedBy, 'Signed up')
  await setUserSession(event, { user: { id, name: account.name, role: 'user', v: 0 } })
  return { ok: true }
})
