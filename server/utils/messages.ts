import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { H3Event } from 'h3'
import type { ChatMessage } from '#shared/types/chat'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB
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
  keep: number
  created_at: number
}

function toChatMessage(row: MessageRow, forAdmin: boolean): ChatMessage {
  return {
    id: row.id,
    sender: row.sender,
    text: row.body,
    image: row.image ? `/api/uploads/${row.image}` : null,
    createdAt: row.created_at,
    ...(forAdmin && { kept: row.keep === 1 })
  }
}

// Messages in one conversation. `after` lets the page ask only for new ones.
export function listMessages(userId: number, after = 0, forAdmin = false): ChatMessage[] {
  const rows = useDb()
    .prepare('SELECT id, sender, body, image, keep, created_at FROM messages WHERE user_id = ? AND id > ? ORDER BY id')
    .all(userId, after) as unknown as MessageRow[]
  return rows.map(row => toChatMessage(row, forAdmin))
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

// Reads the form a page sends (text and/or one picture), saves it, and returns the new message.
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

  if (!text && !imageName) throw createError({ statusCode: 400, statusMessage: 'Message is empty' })

  const row = useDb()
    .prepare('INSERT INTO messages (user_id, sender, body, image, created_at) VALUES (?, ?, ?, ?, ?) RETURNING id, sender, body, image, keep, created_at')
    .get(userId, sender, text, imageName, Date.now()) as unknown as MessageRow
  return toChatMessage(row, sender === 'admin')
}
