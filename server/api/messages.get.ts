// A visitor reads their conversation with the admin. ?after=<id> returns only newer messages.
export default defineEventHandler(async (event) => {
  const user = await requireChatUser(event)
  const after = Number(getQuery(event).after) || 0
  markSeen(user.id, 'admin')
  seenUpTo(event, user.id, 'user')
  sendTypingHeader(event, user.id, 'admin')
  return listMessages(event, user.id, after)
})
