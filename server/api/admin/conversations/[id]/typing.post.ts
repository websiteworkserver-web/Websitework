// The admin is typing a reply (or stopped). The visitor sees "typing…".
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const userId = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(userId) || userId <= 0) throw createError({ statusCode: 400, statusMessage: 'No such conversation' })
  const { typing } = (await readBody<{ typing?: boolean }>(event)) ?? {}
  setTyping(userId, 'admin', typing !== false)
  return { ok: true }
})
