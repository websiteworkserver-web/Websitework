// Saves one picture to Materials. There is room for 10.
import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const MAX_BYTES = 5 * 1024 * 1024 // 5 MB, the same as pictures in chats

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const parts = (await readMultipartFormData(event)) ?? []
  const file = parts.find(p => p.name === 'image' && p.data.length > 0)
  if (!file) throw createError({ statusCode: 400, statusMessage: 'Pick a picture' })
  const ext = MATERIAL_TYPES[file.type ?? '']
  if (!ext) throw createError({ statusCode: 400, statusMessage: 'Please use a JPG, PNG, GIF or WebP picture' })
  if (file.data.length > MAX_BYTES) throw createError({ statusCode: 400, statusMessage: 'Pictures must be under 5 MB' })

  const db = useDb()
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM materials').get() as { count: number }
  if (count >= MAX_MATERIALS) {
    throw createError({ statusCode: 400, statusMessage: `Materials is full (${MAX_MATERIALS} pictures). Delete one to add another.` })
  }

  await checkDiskSpace(file.data.length)
  const name = `${randomUUID()}.${ext}`
  await writeFile(join(materialsDir, name), file.data)
  db.prepare('INSERT INTO materials (file, created_at) VALUES (?, ?)').run(name, Date.now())
  return { items: listMaterials(), max: MAX_MATERIALS }
})
