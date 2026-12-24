// Sends back one saved picture. Only the admin can see Materials.
import { createReadStream, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp' }

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const file = getRouterParam(event, 'file') ?? ''
  // Only names we made ourselves (random id + extension), so nobody can read other files.
  const match = /^[0-9a-f-]{36}\.(jpg|png|gif|webp)$/.exec(file)
  const path = join(materialsDir, file)
  if (!match || !existsSync(path)) throw createError({ statusCode: 404 })
  setHeader(event, 'Content-Type', TYPES[match[1]!]!)
  setHeader(event, 'Content-Length', statSync(path).size)
  setHeader(event, 'Cache-Control', 'private, max-age=31536000, immutable')
  return sendStream(event, createReadStream(path))
})
