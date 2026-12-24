// Takes one picture out of Materials. Pictures already sent in chats stay, as they are their own copies.
import { rm } from 'node:fs/promises'
import { join } from 'node:path'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  const db = useDb()
  const row = db.prepare('SELECT file FROM materials WHERE id = ?').get(id) as { file: string } | undefined
  if (row) {
    db.prepare('DELETE FROM materials WHERE id = ?').run(id)
    await rm(join(materialsDir, row.file), { force: true })
  }
  return { items: listMaterials(), max: MAX_MATERIALS }
})
