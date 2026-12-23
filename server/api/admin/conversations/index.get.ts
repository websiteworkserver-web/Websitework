import type { Conversation } from '#shared/types/chat'

// The admin's inbox: everyone who has written, newest conversation first.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  // The inbox is open on the admin's phone or computer, so every visitor message has reached it.
  useDb().prepare(`UPDATE messages SET delivered = 1 WHERE sender = 'user' AND delivered = 0`).run()

  const rows = useDb().prepare(`
    SELECT u.id AS userId, u.name,
           last.body AS lastText, last.image AS lastImage, last.sender AS lastSender, last.created_at AS lastAt,
           (SELECT COUNT(*) FROM messages m WHERE m.user_id = u.id AND m.sender = 'user' AND m.seen = 0) AS unread
    FROM users u
    JOIN messages last ON last.id = (SELECT MAX(id) FROM messages WHERE user_id = u.id)
    ORDER BY last.id DESC
  `).all() as unknown as (Conversation & { lastImage: string | null, lastSender: string })[]

  return rows.map(r => ({
    userId: r.userId,
    name: r.name,
    lastText: (r.lastSender === 'admin' ? 'You: ' : '') + (r.lastText || (r.lastImage ? '📷 Photo' : '')),
    lastAt: r.lastAt,
    unread: r.unread,
    typing: isTyping(r.userId, 'user')
  })) satisfies Conversation[]
})
