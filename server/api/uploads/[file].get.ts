// Sends back a photo that was attached to a message.
// Only the admin, or the visitor whose chat the photo is in, can open it.
import { createReadStream, existsSync } from 'node:fs'
import { join } from 'node:path'

const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp' }

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const file = getRouterParam(event, 'file') ?? ''

  // Only names we created ourselves (random id + extension), so nobody can read other files.
  const match = /^[0-9a-f-]{36}\.(jpg|png|gif|webp)$/.exec(file)
  if (!match) throw createError({ statusCode: 404 })

  const owner = useDb().prepare('SELECT user_id FROM messages WHERE image = ?').get(file) as { user_id: number } | undefined
  const allowed = owner && (user.role === 'admin' || owner.user_id === user.id)
  const path = join(uploadsDir, file)
  if (!allowed || !existsSync(path)) throw createError({ statusCode: 404 })

  setHeader(event, 'Content-Type', TYPES[match[1]!]!)
  setHeader(event, 'Cache-Control', 'private, max-age=31536000, immutable')
  return sendStream(event, createReadStream(path))
})
