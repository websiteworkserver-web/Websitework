import type { H3Event } from 'h3'
// Making visitor accounts. Used by the admin's "New account" and by public sign-up (when it is on).

export interface NewAccount { name: string, username: string, password: string, email: string, phone: string }

// Email and phone are required for every new account, so the admin can always reach people.
export function checkEmailAndPhone(body: { email?: unknown, phone?: unknown } | undefined) {
  const email = String(body?.email ?? '').trim().toLowerCase().slice(0, 100)
  const phone = String(body?.phone ?? '').trim().slice(0, 30)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw createError({ statusCode: 400, statusMessage: 'Please enter a valid email' })
  if (phone.replace(/\D/g, '').length < 7) throw createError({ statusCode: 400, statusMessage: 'Please enter a valid phone number' })
  return { email, phone }
}

// Tidies what was typed and stops the request if something is wrong.
export function checkNewAccount(body: Partial<NewAccount> | undefined): NewAccount {
  const name = String(body?.name ?? '').trim().slice(0, 40)
  const username = String(body?.username ?? '').trim().toLowerCase()
  const password = String(body?.password ?? '')

  if (!name) throw createError({ statusCode: 400, statusMessage: 'Please enter a name' })
  const { email, phone } = checkEmailAndPhone(body)
  if (!/^[a-z0-9_.]{3,30}$/.test(username)) {
    throw createError({ statusCode: 400, statusMessage: 'Username: 3–30 letters, numbers, _ or .' })
  }
  if (password.length < 6) throw createError({ statusCode: 400, statusMessage: 'Password must be at least 6 characters' })
  if (useDb().prepare('SELECT 1 FROM users WHERE username = ?').get(username)) {
    throw createError({ statusCode: 409, statusMessage: 'That username is taken' })
  }
  return { name, username, password, email, phone }
}

export async function createAccount(event: H3Event, account: NewAccount, invitedBy: number | null = null, madeBy: 'Signed up' | 'Admin' = 'Admin') {
  const { id } = useDb()
    .prepare('INSERT INTO users (name, username, password_hash, email, phone, is_guest, invited_by, created_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?) RETURNING id')
    .get(account.name, account.username, await hashPassword(account.password), account.email, account.phone, invitedBy, Date.now()) as { id: number }
  const inviter = invitedBy ? (useDb().prepare('SELECT name FROM users WHERE id = ?').get(invitedBy) as { name: string } | undefined)?.name : ''
  addToSheet(event, {
    date: new Date().toISOString(),
    name: account.name,
    email: account.email,
    phone: account.phone,
    username: account.username,
    invitedBy: inviter ?? '',
    madeBy
  })
  return id
}

// The name the admin sees for someone: their nickname if the admin gave one, otherwise their own name.
export function adminNameFor(userId: number, fallback: string) {
  const row = useDb().prepare('SELECT COALESCE(nickname, name) AS name FROM users WHERE id = ?').get(userId) as { name: string } | undefined
  return row?.name ?? fallback
}
