import type { Conversation } from '#shared/types/chat'

// The admin's inbox: everyone who has written, newest conversation first.
export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  // The inbox is open on the admin's phone or computer, so every visitor message has reached it.
  useDb().prepare(`UPDATE messages SET delivered = 1 WHERE sender = 'user' AND delivered = 0`).run()

  const rows = useDb().prepare(`
    SELECT u.id AS userId, COALESCE(u.nickname, u.name) AS name, u.name AS realName, u.nickname, u.email, u.phone, u.photo, u.marked_unread AS markedUnread,
           last.body AS lastText, last.image AS lastImage, last.audio AS lastAudio, last.video AS lastVideo, last.sender AS lastSender, last.unsent AS lastUnsent, last.created_at AS lastAt,
           (SELECT COUNT(*) FROM messages m WHERE m.user_id = u.id AND m.sender = 'user' AND m.seen = 0 AND m.unsent = 0 AND m.hidden_admin = 0) AS unread,
           (SELECT COUNT(*) FROM users f WHERE f.invited_by = u.id) AS invited
    FROM users u
    -- Messages the admin deleted for themselves don't count as the last one.
    JOIN messages last ON last.id = (SELECT MAX(id) FROM messages WHERE user_id = u.id AND hidden_admin = 0)
    ORDER BY last.id DESC
  `).all() as unknown as (Conversation & { email: string | null, phone: string | null, photo: string | null, markedUnread: number, lastImage: string | null, lastAudio: string | null, lastVideo: string | null, lastSender: string, lastUnsent: number })[]

  const preview = (r: (typeof rows)[number]) => {
    if (r.lastUnsent) return r.lastSender === 'admin' ? 'You unsent a message' : `${r.name} unsent a message`
    return (r.lastSender === 'admin' ? 'You: ' : '') + (r.lastAudio ? '🎤 Voice message' : r.lastText || (r.lastVideo ? '🎥 Video' : r.lastImage ? '📷 Photo' : ''))
  }

  return rows.map(r => ({
    userId: r.userId,
    name: r.name,
    realName: r.realName,
    nickname: r.nickname,
    photo: photoUrl(r.photo),
    // Only the management login sees how to reach people; staff never get it.
    ...(admin.manager && { email: r.email, phone: r.phone }),
    lastText: preview(r),
    lastAt: r.lastAt,
    unread: r.unread,
    markedUnread: !!r.markedUnread && !r.unread,
    invited: r.invited,
    typing: isTyping(r.userId, 'user')
  })) satisfies Conversation[]
})
