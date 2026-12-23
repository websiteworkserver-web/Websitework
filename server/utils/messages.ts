import { randomUUID } from 'node:crypto'
import { rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { H3Event } from 'h3'
import type { ChatMessage } from '#shared/types/chat'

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
  keep: number
  unsent: number
  hidden: number // deleted by the person reading, for themselves only
  created_at: number
}

const COLUMNS = 'id, sender, body, image, audio, audio_ms, audio_wave, keep, unsent, created_at'

function toChatMessage(row: MessageRow, forAdmin: boolean): ChatMessage {
  if (row.hidden) return { id: row.id, sender: row.sender, text: '', image: null, createdAt: row.created_at, removed: true }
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
    createdAt: row.created_at,
    ...(row.unsent === 1 && { unsent: true }),
    ...(forAdmin && { kept: row.keep === 1 })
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
  return rows.map(row => toChatMessage(row, forAdmin))
}

// "Delete for me" hides a message from the person deleting it; the other side still sees it.
// "Delete for everyone" (Messenger's Unsend) works only on your own messages. It erases the text and
// picture for good and leaves a small "unsent a message" note in its place for both sides.
export async function deleteMessage(id: number, by: 'user' | 'admin', userId: number | null, forEveryone: boolean) {
  const db = useDb()
  const row = db.prepare('SELECT user_id, sender, image, audio, unsent FROM messages WHERE id = ?').get(id) as
    { user_id: number, sender: string, image: string | null, audio: string | null, unsent: number } | undefined
  // A visitor can only touch messages in their own chat.
  if (!row || (userId !== null && row.user_id !== userId)) throw createError({ statusCode: 404, statusMessage: 'This message is already gone' })

  if (!forEveryone) {
    db.prepare(`UPDATE messages SET ${by === 'admin' ? 'hidden_admin' : 'hidden_user'} = 1, changed_at = ? WHERE id = ?`).run(Date.now(), id)
    return
  }
  if (row.sender !== by) throw createError({ statusCode: 403, statusMessage: 'You can only delete your own messages for everyone' })
  if (row.unsent) return
  db.prepare(`UPDATE messages SET unsent = 1, body = '', image = NULL, audio = NULL, audio_ms = NULL, audio_wave = NULL, keep = 0, changed_at = ? WHERE id = ?`).run(Date.now(), id)
  for (const file of [row.image, row.audio]) {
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

// Reads the form a page sends (text and/or one picture, or one voice message), saves it, and returns the new message.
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
    audioName = `${randomUUID()}.${ext}`
    await writeFile(join(uploadsDir, audioName), voice.data)
  }

  if (!text && !imageName && !audioName) throw createError({ statusCode: 400, statusMessage: 'Message is empty' })

  const row = useDb()
    .prepare(`INSERT INTO messages (user_id, sender, body, image, audio, audio_ms, audio_wave, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING ${COLUMNS}, 0 AS hidden`)
    .get(userId, sender, audioName ? '' : text, imageName, audioName, audioMs, wave, Date.now()) as unknown as MessageRow
  return toChatMessage(row, sender === 'admin')
}
