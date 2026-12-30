// A visitor changes the words of their own message (for 15 minutes after sending).
export default defineEventHandler(async (event) => {
  const user = await requireChatUser(event)
  const id = Number(getRouterParam(event, 'id'))
  const { text = '' } = await readBody<{ text?: string }>(event) ?? {}
  return editMessage(id, 'user', user.id, text)
})
