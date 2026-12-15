import type { Conversation } from '#shared/types/chat'

// The admin's inbox: everyone who has written, newest conversation first.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)

  const rows = useDb().prepare(`
    SELECT u.id AS userId, u.name, u.is_guest AS guest,
           last.body AS lastText, last.image AS lastImage, last.sender AS lastSender, last.created_at AS lastAt,
           (SELECT COUNT(*) FROM messages m WHERE m.user_id = u.id AND m.sender = 'user' AND m.seen = 0) AS unread
    FROM users u
    JOIN messages last ON last.id = (SELECT MAX(id) FROM messages WHERE user_id = u.id)
    ORDER BY last.id DESC
  `).all() as unknown as (Omit<Conversation, 'guest'> & { guest: number, lastImage: string | null, lastSender: string })[]

  return rows.map(r => ({
    userId: r.userId,
    name: r.name,
    guest: r.guest === 1,
    lastText: (r.lastSender === 'admin' ? 'You: ' : '') + (r.lastText || (r.lastImage ? '📷 Photo' : '')),
    lastAt: r.lastAt,
    unread: r.unread
  })) satisfies Conversation[]
})
