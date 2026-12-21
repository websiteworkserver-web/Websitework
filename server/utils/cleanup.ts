// Erases old pictures and messages so the server's disk stays small.
// Messages the admin marked "Keep" are never erased.
import { rmSync } from 'node:fs'
import { join } from 'node:path'

const DAY = 24 * 60 * 60 * 1000

// 0 (or anything that isn't a positive number) means "never erase".
function cutoff(days: unknown) {
  const n = Number(days)
  return n > 0 ? Date.now() - n * DAY : 0
}

export function eraseOldMessages() {
  const config = useRuntimeConfig()
  const db = useDb()
  const pictureCutoff = cutoff(config.pictureDays)
  const messageCutoff = cutoff(config.messageDays)

  // Files go first: if something fails halfway, the next run finds the same rows and tries again.
  const old = db
    .prepare('SELECT image FROM messages WHERE keep = 0 AND image IS NOT NULL AND (created_at < ? OR created_at < ?)')
    .all(pictureCutoff, messageCutoff) as unknown as { image: string }[]
  for (const { image } of old) rmSync(join(uploadsDir, image), { force: true })

  // A picture with no text has nothing left to show, so the whole message goes. Otherwise the text stays.
  db.prepare(`DELETE FROM messages WHERE keep = 0 AND image IS NOT NULL AND body = '' AND created_at < ?`).run(pictureCutoff)
  db.prepare('UPDATE messages SET image = NULL WHERE keep = 0 AND image IS NOT NULL AND created_at < ?').run(pictureCutoff)
  db.prepare('DELETE FROM messages WHERE keep = 0 AND created_at < ?').run(messageCutoff)
}
