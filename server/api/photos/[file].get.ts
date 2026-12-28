// Sends back a profile photo. Kylie's photo is for everyone (the welcome page shows it).
// A player's photo is only for them and Kylie's team.
import { createReadStream, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

export default defineEventHandler(async (event) => {
  const file = getRouterParam(event, 'file') ?? ''
  const match = PHOTO_FILE.exec(file)
  if (!match) throw createError({ statusCode: 404 })
  const isKylie = !!match[1]
  if (!isKylie) {
    const user = await requireLogin(event)
    const allowed = user.role === 'admin' || useDb().prepare('SELECT 1 FROM users WHERE id = ? AND photo = ?').get(user.id, file)
    if (!allowed) throw createError({ statusCode: 404 })
  }
  const path = join(photosDir, file)
  if (!existsSync(path)) throw createError({ statusCode: 404 })
  setHeader(event, 'Content-Type', TYPES[match[2]!]!)
  setHeader(event, 'Content-Length', statSync(path).size)
  // Each new photo gets a new name, so a saved copy never goes out of date.
  setHeader(event, 'Cache-Control', `${isKylie ? 'public' : 'private'}, max-age=31536000, immutable`)
  return sendStream(event, createReadStream(path))
})
