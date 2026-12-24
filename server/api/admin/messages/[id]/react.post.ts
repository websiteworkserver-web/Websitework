// The admin leaves an emoji on a message, or takes it off (emoji: null).
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  const { emoji = null } = await readBody<{ emoji?: string | null }>(event) ?? {}
  return reactToMessage(id, 'admin', null, emoji)
})
