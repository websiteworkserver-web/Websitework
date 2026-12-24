// A visitor leaves an emoji on a message in their chat, or takes it off (emoji: null).
export default defineEventHandler(async (event) => {
  const user = await requireChatUser(event)
  const id = Number(getRouterParam(event, 'id'))
  const { emoji = null } = await readBody<{ emoji?: string | null }>(event) ?? {}
  return reactToMessage(id, 'user', user.id, emoji)
})
