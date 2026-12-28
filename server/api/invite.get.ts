// A visitor's own invite link code, and how many friends joined with it.
import { randomInt } from 'node:crypto'

const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789' // no 0/o or 1/i/l, which look alike

export default defineEventHandler(async (event) => {
  const user = await requireChatUser(event)
  const db = useDb()
  let row = db.prepare('SELECT invite_code AS code FROM users WHERE id = ?').get(user.id) as { code: string | null } | undefined
  if (!row) throw createError({ statusCode: 404, statusMessage: 'No such person' })

  // Made the first time they open Invite. A random code, so the link never shows their username.
  while (!row.code) {
    const code = Array.from({ length: 7 }, () => LETTERS[randomInt(LETTERS.length)]).join('')
    try {
      db.prepare('UPDATE users SET invite_code = ? WHERE id = ? AND invite_code IS NULL').run(code, user.id)
    } catch {
      continue // that code belongs to someone else already: pick another
    }
    row = db.prepare('SELECT invite_code AS code FROM users WHERE id = ?').get(user.id) as { code: string | null }
  }

  // Friends who joined with the link: first names only, newest first.
  const friends = (db.prepare('SELECT name, created_at FROM users WHERE invited_by = ? ORDER BY created_at DESC LIMIT 100').all(user.id) as unknown as { name: string, created_at: number }[])
    .map(f => ({ name: f.name.trim().split(/\s+/)[0] ?? '', joinedAt: f.created_at }))
  const { joined } = db.prepare('SELECT COUNT(*) AS joined FROM users WHERE invited_by = ?').get(user.id) as { joined: number }
  return { code: row.code, joined, friends }
})
