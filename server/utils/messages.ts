import { randomUUID } from 'node:crypto'
import { copyFile, rm, statfs, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { H3Event } from 'h3'
import { REACTIONS, type ChatMessage, type ReplyPreview } from '#shared/types/chat'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB
const MAX_AUDIO_BYTES = 5 * 1024 * 1024 // 5 MB; two minutes of voice is usually under 1 MB
export const MAX_VOICE_MS = 2 * 60 * 1000 // voice messages stop at 2 minutes
// Phones record in different formats: Android and computers mostly WebM, iPhones MP4.
const AUDIO_TYPES: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/mpeg': 'mp3'
}
const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp'
}

interface MessageRow {
  id: number
  sender: 'user' | 'admin'
  body: string
  image: string | null
  audio: string | null
  audio_ms: number | null
  audio_wave: string | null
  video: string | null
  video_poster: string | null
  video_ms: number | null
  video_ratio: number | null
  keep: number
  unsent: number
  hidden: number // deleted by the person reading, for themselves only
  reply_to: number | null
  react_user: string | null
  react_admin: string | null
  forwarded: number
  edited_at: number | null
  created_at: number
}

const COLUMNS = 'id, sender, body, image, audio, audio_ms, audio_wave, video, video_poster, video_ms, video_ratio, keep, unsent, reply_to, react_user, react_admin, forwarded, edited_at, created_at'

// Looks up the messages that these rows reply to, in one go.
function replyPreviews(rows: MessageRow[]) {
  const ids = [...new Set(rows.flatMap(r => r.reply_to ? [r.reply_to] : []))]
  const map = new Map<number, ReplyPreview>()
  if (!ids.length) return map
  const found = useDb().prepare(`SELECT id, sender, body, image, audio, video, video_poster, unsent FROM messages WHERE id IN (${ids.map(() => '?').join(',')})`)
    .all(...ids) as unknown as { id: number, sender: 'user' | 'admin', body: string, image: string | null, audio: string | null, video: string | null, video_poster: string | null, unsent: number }[]
  for (const r of found) {
    map.set(r.id, {
      id: r.id,
      sender: r.sender,
      text: r.body.slice(0, 200),
      image: r.image ? `/api/uploads/${r.image}` : r.video_poster ? `/api/uploads/${r.video_poster}` : null,
      audio: !!r.audio,
      ...(r.video && { video: true }),
      unsent: r.unsent === 1
    })
  }
  return map
}

function toChatMessages(rows: MessageRow[], forAdmin: boolean): ChatMessage[] {
  const replies = replyPreviews(rows.filter(r => !r.hidden))
  return rows.map(row => toChatMessage(row, forAdmin, replies))
}

function toChatMessage(row: MessageRow, forAdmin: boolean, replies: Map<number, ReplyPreview>): ChatMessage {
  if (row.hidden) return { id: row.id, sender: row.sender, text: '', image: null, createdAt: row.created_at, removed: true }
  const reply = row.reply_to && !row.unsent ? replies.get(row.reply_to) : undefined
  const reactions = !row.unsent && (row.react_user || row.react_admin)
    ? { ...(row.react_user && { user: row.react_user }), ...(row.react_admin && { admin: row.react_admin }) }
    : undefined
  return {
    id: row.id,
    sender: row.sender,
    text: row.body,
    image: row.image ? `/api/uploads/${row.image}` : null,
    ...(row.audio && {
      audio: `/api/uploads/${row.audio}`,
      audioMs: row.audio_ms ?? 0,
      wave: [...(row.audio_wave ?? '')].map(Number)
    }),
    ...(row.video && {
      video: `/api/uploads/${row.video}`,
      videoPoster: row.video_poster ? `/api/uploads/${row.video_poster}` : null,
      videoMs: row.video_ms ?? 0,
      videoRatio: row.video_ratio ?? 0
    }),
    createdAt: row.created_at,
    ...(row.unsent === 1 && { unsent: true }),
    ...(forAdmin && { kept: row.keep === 1 }),
    ...(reply && { replyTo: reply }),
    ...(reactions && { reactions }),
    ...(row.forwarded === 1 && !row.unsent && { forwarded: true }),
    ...(row.edited_at && !row.unsent && { edited: true })
  }
}

// Messages in one conversation, for the visitor or the admin.
// `after` lets the page ask only for new ones. `changedSince` also sends back older messages that
// were unsent or deleted since the page last asked, so an open chat updates without reloading.
// The time to ask with next is sent in the x-now header.
export function listMessages(event: H3Event, userId: number, after = 0, forAdmin = false): ChatMessage[] {
  const hidden = forAdmin ? 'hidden_admin' : 'hidden_user'
  const changedSince = Number(getQuery(event).changed) || 0
  setResponseHeader(event, 'x-now', String(Date.now()))
  const rows = useDb().prepare(`
    SELECT ${COLUMNS}, ${hidden} AS hidden FROM messages
    WHERE user_id = ? AND ((id > ? AND ${hidden} = 0) OR (id <= ? AND ? > 0 AND changed_at >= ?))
    ORDER BY id
  `).all(userId, after, after, changedSince, changedSince) as unknown as MessageRow[]
  return toChatMessages(rows, forAdmin)
}

// One emoji per side on a message, like Messenger. Choosing the same one again takes it off.
// changed_at makes the other side's open chat pick it up on its next check.
export function reactToMessage(id: number, by: 'user' | 'admin', userId: number | null, emoji: string | null) {
  if (emoji !== null && !(REACTIONS as readonly string[]).includes(emoji)) {
    throw createError({ statusCode: 400, statusMessage: 'Pick one of the reactions' })
  }
  const db = useDb()
  const row = db.prepare('SELECT user_id, unsent FROM messages WHERE id = ?').get(id) as { user_id: number, unsent: number } | undefined
  if (!row || row.unsent || (userId !== null && row.user_id !== userId)) {
    throw createError({ statusCode: 404, statusMessage: 'This message is gone' })
  }
  db.prepare(`UPDATE messages SET ${by === 'admin' ? 'react_admin' : 'react_user'} = ?, changed_at = ? WHERE id = ?`).run(emoji, Date.now(), id)
  return { emoji }
}

// Like Messenger: the sender can change the words of their own text message for 15 minutes.
// The first version is kept out of sight (original_body), so chat text is never lost.
export const EDIT_MINUTES = 15
export function editMessage(id: number, by: 'user' | 'admin', userId: number | null, text: string) {
  const words = String(text ?? '').trim().slice(0, 4000)
  if (!words) throw createError({ statusCode: 400, statusMessage: 'Type something, or delete the message instead' })
  const db = useDb()
  const row = db.prepare('SELECT user_id, sender, body, image, audio, video, unsent, created_at FROM messages WHERE id = ?').get(id) as
    { user_id: number, sender: string, body: string, image: string | null, audio: string | null, video: string | null, unsent: number, created_at: number } | undefined
  if (!row || row.unsent || (userId !== null && row.user_id !== userId)) throw createError({ statusCode: 404, statusMessage: 'This message is gone' })
  if (row.sender !== by) throw createError({ statusCode: 403, statusMessage: 'You can only edit your own messages' })
  if (row.audio || ((row.image || row.video) && !row.body)) throw createError({ statusCode: 400, statusMessage: 'Only text can be edited' })
  if (Date.now() - row.created_at > EDIT_MINUTES * 60_000) {
    throw createError({ statusCode: 400, statusMessage: `Messages can only be edited for ${EDIT_MINUTES} minutes after sending` })
  }
  if (words === row.body) return { text: words }
  const now = Date.now()
  db.prepare('UPDATE messages SET original_body = COALESCE(original_body, body), body = ?, edited_at = ?, changed_at = ? WHERE id = ?').run(words, now, now, id)
  return { text: words }
}

// "Delete for me" hides a message from the person deleting it; the other side still sees it.
// "Delete for everyone" (Messenger's Unsend) works only on your own messages. It erases the text and
// picture for good and leaves a small "unsent a message" note in its place for both sides.
export async function deleteMessage(id: number, by: 'user' | 'admin', userId: number | null, forEveryone: boolean) {
  const db = useDb()
  const row = db.prepare('SELECT user_id, sender, image, audio, video, video_poster, unsent FROM messages WHERE id = ?').get(id) as
    { user_id: number, sender: string, image: string | null, audio: string | null, video: string | null, video_poster: string | null, unsent: number } | undefined
  // A visitor can only touch messages in their own chat.
  if (!row || (userId !== null && row.user_id !== userId)) throw createError({ statusCode: 404, statusMessage: 'This message is already gone' })

  if (!forEveryone) {
    db.prepare(`UPDATE messages SET ${by === 'admin' ? 'hidden_admin' : 'hidden_user'} = 1, changed_at = ? WHERE id = ?`).run(Date.now(), id)
    return
  }
  if (row.sender !== by) throw createError({ statusCode: 403, statusMessage: 'You can only delete your own messages for everyone' })
  if (row.unsent) return
  db.prepare(`UPDATE messages SET unsent = 1, body = '', image = NULL, audio = NULL, audio_ms = NULL, audio_wave = NULL, video = NULL, video_poster = NULL, video_ms = NULL, video_ratio = NULL, keep = 0, react_user = NULL, react_admin = NULL, changed_at = ? WHERE id = ?`).run(Date.now(), id)
  for (const file of [row.image, row.audio, row.video, row.video_poster]) {
    if (file) await rm(join(uploadsDir, file), { force: true })
  }
}

// Marks messages written by `from` as opened by the other side.
export function markSeen(userId: number, from: 'user' | 'admin') {
  useDb().prepare('UPDATE messages SET seen = 1 WHERE user_id = ? AND sender = ? AND seen = 0').run(userId, from)
}

// Stops one visitor from filling the server's disk.
function checkDailyPictures(event: H3Event, userId: number) {
  const max = Number(useRuntimeConfig(event).dailyPictures)
  if (!(max > 0)) return
  const { sent } = useDb()
    .prepare(`SELECT COUNT(*) AS sent FROM messages WHERE user_id = ? AND sender = 'user' AND image IS NOT NULL AND created_at > ?`)
    .get(userId, Date.now() - 24 * 60 * 60 * 1000) as { sent: number }
  if (sent >= max) {
    throw createError({ statusCode: 429, statusMessage: `You can send ${max} pictures a day. Please try again later.` })
  }
}

// Marks messages written by `from` (up to `upTo`, or all) as having reached the other side's phone.
export function markDelivered(userId: number, from: 'user' | 'admin', upTo = Number.MAX_SAFE_INTEGER) {
  useDb().prepare('UPDATE messages SET delivered = 1 WHERE user_id = ? AND sender = ? AND id <= ? AND delivered = 0').run(userId, from, upTo)
}

// How far the other side has got with messages from `from`: delivered to their phone, and opened.
// Sent to the page in headers, so it can show "Delivered" or "Seen" under the last message.
export function seenUpTo(event: H3Event, userId: number, from: 'user' | 'admin') {
  const row = useDb().prepare(`
    SELECT COALESCE(MAX(CASE WHEN seen = 1 THEN id END), 0) AS seen,
           COALESCE(MAX(CASE WHEN seen = 1 OR delivered = 1 THEN id END), 0) AS delivered
    FROM messages WHERE user_id = ? AND sender = ?
  `).get(userId, from) as { seen: number, delivered: number }
  setResponseHeader(event, 'x-seen-up-to', String(row.seen))
  setResponseHeader(event, 'x-delivered-up-to', String(row.delivered))
}

// Pictures, videos and voice messages stop before the disk is full, so the chat itself (text) always keeps working.
// Keeps at least 50 MB, or 5% of the disk, free.
export async function checkDiskSpace(bytes: number) {
  let free: number, keep: number
  try {
    const disk = await statfs(dataDir)
    free = disk.bavail * disk.bsize
    keep = Math.max(50 * 1024 * 1024, disk.blocks * disk.bsize * 0.05)
  } catch {
    return // can't tell on this computer: carry on
  }
  if (free - bytes < keep) {
    throw createError({ statusCode: 507, statusMessage: 'The server is out of room for pictures and videos right now. Text messages still work.' })
  }
}

// Reads the form a page sends (text and/or one picture or video, or one voice message), saves it, and returns the new message.
export async function saveMessageFromForm(event: H3Event, userId: number, sender: 'user' | 'admin') {
  const parts = (await readMultipartFormData(event)) ?? []
  const text = (parts.find(p => p.name === 'text')?.data.toString('utf8') ?? '').trim().slice(0, 4000)
  const file = parts.find(p => p.name === 'image' && p.data.length > 0)

  let imageName: string | null = null
  if (file) {
    const ext = IMAGE_TYPES[file.type ?? '']
    if (!ext) throw createError({ statusCode: 400, statusMessage: 'Please send a JPG, PNG, GIF or WebP picture' })
    if (file.data.length > MAX_IMAGE_BYTES) throw createError({ statusCode: 400, statusMessage: 'Pictures must be under 5 MB' })
    if (sender === 'user') checkDailyPictures(event, userId)
    await checkDiskSpace(file.data.length)
    imageName = `${randomUUID()}.${ext}`
    await writeFile(join(uploadsDir, imageName), file.data)
  }

  // A voice message comes with how long it is and its loudness bars, measured while recording.
  const voice = parts.find(p => p.name === 'audio' && p.data.length > 0)
  let audioName: string | null = null
  let audioMs: number | null = null
  let wave: string | null = null
  if (voice) {
    const ext = AUDIO_TYPES[(voice.type ?? '').split(';')[0]!.trim().toLowerCase()]
    if (!ext) throw createError({ statusCode: 400, statusMessage: 'This phone recorded the voice message in a format we can’t play' })
    if (voice.data.length > MAX_AUDIO_BYTES) throw createError({ statusCode: 400, statusMessage: 'Voice messages must be under 5 MB' })
    const ms = Number(parts.find(p => p.name === 'duration')?.data.toString('utf8'))
    audioMs = Math.round(Math.min(Math.max(Number.isFinite(ms) ? ms : 0, 0), MAX_VOICE_MS + 5000))
    wave = (parts.find(p => p.name === 'wave')?.data.toString('utf8') ?? '').replace(/[^0-9]/g, '').slice(0, 64)
    await checkDiskSpace(voice.data.length)
    audioName = `${randomUUID()}.${ext}`
    await writeFile(join(uploadsDir, audioName), voice.data)
  }

  // A video was already uploaded by itself (see server/utils/videos.ts); the form names it and brings its still.
  const videoPart = parts.find(p => p.name === 'video')?.data.toString('utf8') ?? ''
  let videoName: string | null = null
  let posterName: string | null = null
  let videoMs: number | null = null
  let videoRatio: number | null = null
  if (videoPart) {
    if (!/^[0-9a-f-]{36}\.(mp4|mov|webm)$/.test(videoPart)) throw createError({ statusCode: 400, statusMessage: 'The video didn’t finish sending. Try again.' })
    videoName = claimVideo(videoPart, userId, sender)
    const ms = Number(parts.find(p => p.name === 'videoMs')?.data.toString('utf8'))
    videoMs = Number.isFinite(ms) && ms > 0 ? Math.round(ms) : null
    const ratio = Number(parts.find(p => p.name === 'videoRatio')?.data.toString('utf8'))
    videoRatio = Number.isFinite(ratio) && ratio > 0 ? Math.min(Math.max(ratio, 0.3), 3) : null
    const poster = parts.find(p => p.name === 'poster' && p.data.length > 0)
    if (poster && poster.type === 'image/jpeg' && poster.data.length <= MAX_IMAGE_BYTES) {
      posterName = `${randomUUID()}.jpg`
      await writeFile(join(uploadsDir, posterName), poster.data)
    }
  }

  // Only the admin can forward: a copy of a message from any chat, with its own copy of the file,
  // so deleting the first one never breaks the copy.
  const forwardId = Number(parts.find(p => p.name === 'forward')?.data.toString('utf8')) || 0
  let body = audioName ? '' : text
  let forwarded = 0
  if (forwardId) {
    if (sender !== 'admin') throw createError({ statusCode: 403, statusMessage: 'Only the admin can forward' })
    const from = useDb().prepare('SELECT body, image, audio, audio_ms, audio_wave, video, video_poster, video_ms, video_ratio, unsent FROM messages WHERE id = ?').get(forwardId) as
      { body: string, image: string | null, audio: string | null, audio_ms: number | null, audio_wave: string | null, video: string | null, video_poster: string | null, video_ms: number | null, video_ratio: number | null, unsent: number } | undefined
    if (!from || from.unsent) throw createError({ statusCode: 404, statusMessage: 'This message is gone' })
    body = from.body
    if (from.image) {
      imageName = `${randomUUID()}.${from.image.split('.').pop()}`
      await copyFile(join(uploadsDir, from.image), join(uploadsDir, imageName))
    }
    if (from.audio) {
      audioName = `${randomUUID()}.${from.audio.split('.').pop()}`
      await copyFile(join(uploadsDir, from.audio), join(uploadsDir, audioName))
      audioMs = from.audio_ms
      wave = from.audio_wave
    }
    if (from.video) {
      await checkDiskSpace(0)
      videoName = `${randomUUID()}.${from.video.split('.').pop()}`
      await copyFile(join(uploadsDir, from.video), join(uploadsDir, videoName))
      if (from.video_poster) {
        posterName = `${randomUUID()}.jpg`
        await copyFile(join(uploadsDir, from.video_poster), join(uploadsDir, posterName))
      }
      videoMs = from.video_ms
      videoRatio = from.video_ratio
    }
    forwarded = 1
  }

  if (!body && !imageName && !audioName && !videoName) throw createError({ statusCode: 400, statusMessage: 'Message is empty' })

  // A reply must answer a message in the same chat.
  let replyTo: number | null = Number(parts.find(p => p.name === 'replyTo')?.data.toString('utf8')) || null
  if (replyTo && !useDb().prepare('SELECT 1 FROM messages WHERE id = ? AND user_id = ?').get(replyTo, userId)) replyTo = null
  if (forwardId) replyTo = null

  const row = useDb()
    .prepare(`INSERT INTO messages (user_id, sender, body, image, audio, audio_ms, audio_wave, video, video_poster, video_ms, video_ratio, reply_to, forwarded, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING ${COLUMNS}, 0 AS hidden`)
    .get(userId, sender, body, imageName, audioName, audioMs, wave, videoName, posterName, videoMs, videoRatio, replyTo, forwarded, Date.now()) as unknown as MessageRow
  return toChatMessages([row], sender === 'admin')[0]!
}
