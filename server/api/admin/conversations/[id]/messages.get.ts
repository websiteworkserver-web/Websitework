// The admin opens one conversation. ?after=<id> returns only newer messages.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const userId = Number(getRouterParam(event, 'id'))
  const after = Number(getQuery(event).after) || 0
  markSeen(userId, 'user')
  // Opening the chat reads it, so "Mark unread" is over.
  useDb().prepare('UPDATE users SET marked_unread = 0 WHERE id = ? AND marked_unread = 1').run(userId)
  seenUpTo(event, userId, 'admin')
  sendTypingHeader(event, userId, 'user')
  return listMessages(event, userId, after, true)
})
