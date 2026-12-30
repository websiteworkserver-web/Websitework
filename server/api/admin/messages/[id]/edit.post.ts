// Staff change the words of a message the team sent (for 15 minutes after sending).
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  const { text = '' } = await readBody<{ text?: string }>(event) ?? {}
  return editMessage(id, 'admin', null, text)
})
