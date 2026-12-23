// A visitor deletes a message: ?for=everyone unsends their own message, otherwise it's hidden just for them.
export default defineEventHandler(async (event) => {
  const user = await requireChatUser(event)
  const id = Number(getRouterParam(event, 'id'))
  await deleteMessage(id, 'user', user.id, getQuery(event).for === 'everyone')
  return { ok: true }
})
