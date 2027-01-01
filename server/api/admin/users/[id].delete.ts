// Management only: delete a player's account for good, with their whole chat, pictures and voice messages.
// Meant for test accounts and people who are gone. Staff can't do this.
import { rm } from 'node:fs/promises'
import { join } from 'node:path'

export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  if (!admin.manager) throw createError({ statusCode: 403, statusMessage: 'Only the management login can delete accounts' })

  const id = Number(getRouterParam(event, 'id'))
  const db = useDb()
  const person = db.prepare('SELECT id, photo FROM users WHERE id = ?').get(id) as { id: number, photo: string | null } | undefined
  if (!id || !person) throw createError({ statusCode: 404, statusMessage: 'This person no longer exists' })

  const files = db.prepare('SELECT image, audio, video, video_poster FROM messages WHERE user_id = ?').all(id) as { image: string | null, audio: string | null, video: string | null, video_poster: string | null }[]

  db.exec('BEGIN')
  try {
    db.prepare('DELETE FROM messages WHERE user_id = ?').run(id)
    db.prepare('DELETE FROM push_devices WHERE user_id = ?').run(id)
    // Friends they invited keep their accounts; they just no longer show who invited them.
    db.prepare('UPDATE users SET invited_by = NULL WHERE invited_by = ?').run(id)
    db.prepare('UPDATE account_requests SET invited_by = NULL WHERE invited_by = ?').run(id)
    db.prepare('DELETE FROM users WHERE id = ?').run(id)
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  await removePhotoFile(person.photo)
  for (const { image, audio, video, video_poster } of files) {
    for (const file of [image, audio, video, video_poster]) if (file) await rm(join(uploadsDir, file), { force: true })
  }
  return { ok: true }
})
