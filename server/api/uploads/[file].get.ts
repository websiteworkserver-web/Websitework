// Sends back a photo or voice message that was attached to a message.
// Only the admin, or the visitor whose chat it is in, can open it.
import { createReadStream, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

const TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  webm: 'audio/webm',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  mp3: 'audio/mpeg'
}

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const file = getRouterParam(event, 'file') ?? ''

  // Only names we created ourselves (random id + extension), so nobody can read other files.
  const match = /^[0-9a-f-]{36}\.(jpg|png|gif|webp|webm|ogg|m4a|aac|mp3)$/.exec(file)
  if (!match) throw createError({ statusCode: 404 })

  const owner = useDb().prepare('SELECT user_id FROM messages WHERE image = ? OR audio = ?').get(file, file) as { user_id: number } | undefined
  const allowed = owner && (user.role === 'admin' || owner.user_id === user.id)
  const path = join(uploadsDir, file)
  if (!allowed || !existsSync(path)) throw createError({ statusCode: 404 })

  const size = statSync(path).size
  setHeader(event, 'Content-Type', TYPES[match[1]!]!)
  setHeader(event, 'Cache-Control', 'private, max-age=31536000, immutable')
  setHeader(event, 'Accept-Ranges', 'bytes')

  // iPhones play voice messages only if they can ask for one piece of the file at a time.
  const range = /^bytes=(\d*)-(\d*)$/.exec(getRequestHeader(event, 'range') ?? '')
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : size - Number(range[2])
    let end = range[1] && range[2] ? Number(range[2]) : size - 1
    start = Math.max(0, start)
    end = Math.min(end, size - 1)
    if (start > end) {
      setResponseStatus(event, 416)
      setHeader(event, 'Content-Range', `bytes */${size}`)
      return ''
    }
    setResponseStatus(event, 206)
    setHeader(event, 'Content-Range', `bytes ${start}-${end}/${size}`)
    setHeader(event, 'Content-Length', end - start + 1)
    return sendStream(event, createReadStream(path, { start, end }))
  }

  setHeader(event, 'Content-Length', size)
  return sendStream(event, createReadStream(path))
})
