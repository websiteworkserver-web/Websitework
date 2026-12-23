// A visitor is typing (or stopped). The admin sees "typing…".
export default defineEventHandler(async (event) => {
  const user = await requireChatUser(event)
  const { typing } = (await readBody<{ typing?: boolean }>(event)) ?? {}
  setTyping(user.id, 'user', typing !== false)
  return { ok: true }
})
