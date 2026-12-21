// The admin makes a one-time code (works for 24 hours) for someone who forgot their password.
// Only a scrambled copy is saved, so the code is shown once.
import { randomInt } from 'node:crypto'

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // no 0/O or 1/I/L, which look alike

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  const code = Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join('')
  const result = useDb()
    .prepare('UPDATE users SET reset_code_hash = ?, reset_expires_at = ?, reset_asked_at = NULL WHERE id = ? AND is_guest = 0')
    .run(await hashPassword(code), Date.now() + 24 * 60 * 60 * 1000, id)
  if (!result.changes) throw createError({ statusCode: 404, statusMessage: 'No such person' })
  return { code: `${code.slice(0, 4)}-${code.slice(4)}` }
})
