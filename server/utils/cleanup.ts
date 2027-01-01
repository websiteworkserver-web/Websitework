// Erases old pictures, videos, voice messages and messages so the server's disk stays small.
// Voice messages follow the same days as pictures (7). Videos are big, so they go sooner (2 days).
// Messages the admin marked "Keep" are never erased. Chat text stays unless NUXT_MESSAGE_DAYS is set.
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
  const videoCutoff = cutoff(config.videoDays)
  const messageCutoff = cutoff(config.messageDays)
  const remove = (file: string | null) => { if (file) rmSync(join(uploadsDir, file), { force: true }) }

  // Files go first: if something fails halfway, the next run finds the same rows and tries again.
  const old = db
    .prepare('SELECT image, audio FROM messages WHERE keep = 0 AND (image IS NOT NULL OR audio IS NOT NULL) AND (created_at < ? OR created_at < ?)')
    .all(pictureCutoff, messageCutoff) as unknown as { image: string | null, audio: string | null }[]
  for (const { image, audio } of old) [image, audio].forEach(remove)

  const oldVideos = db
    .prepare('SELECT video, video_poster FROM messages WHERE keep = 0 AND video IS NOT NULL AND (created_at < ? OR created_at < ?)')
    .all(videoCutoff, messageCutoff) as unknown as { video: string | null, video_poster: string | null }[]
  for (const { video, video_poster } of oldVideos) [video, video_poster].forEach(remove)

  // A picture or video with no text has nothing left to show, so the whole message goes. Otherwise the text stays.
  db.prepare(`DELETE FROM messages WHERE keep = 0 AND (image IS NOT NULL OR audio IS NOT NULL) AND body = '' AND created_at < ?`).run(pictureCutoff)
  db.prepare('UPDATE messages SET image = NULL WHERE keep = 0 AND image IS NOT NULL AND created_at < ?').run(pictureCutoff)
  db.prepare(`DELETE FROM messages WHERE keep = 0 AND video IS NOT NULL AND body = '' AND created_at < ?`).run(videoCutoff)
  db.prepare('UPDATE messages SET video = NULL, video_poster = NULL WHERE keep = 0 AND video IS NOT NULL AND created_at < ?').run(videoCutoff)
  db.prepare('DELETE FROM messages WHERE keep = 0 AND created_at < ?').run(messageCutoff)
}
