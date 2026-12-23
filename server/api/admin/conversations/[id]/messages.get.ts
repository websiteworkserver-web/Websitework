// The admin opens one conversation. ?after=<id> returns only newer messages.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const userId = Number(getRouterParam(event, 'id'))
  const after = Number(getQuery(event).after) || 0
  markSeen(userId, 'user')
  seenUpTo(event, userId, 'admin')
  sendTypingHeader(event, userId, 'user')
  return listMessages(event, userId, after, true)
})
