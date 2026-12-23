// The admin marks a message to keep (never erased), or lets it go again.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  const { kept } = await readBody<{ kept?: boolean }>(event) ?? {}
  if (typeof kept !== 'boolean') throw createError({ statusCode: 400, statusMessage: 'Say whether to keep it' })
  const result = useDb().prepare('UPDATE messages SET keep = ? WHERE id = ? AND unsent = 0').run(kept ? 1 : 0, id)
  if (!result.changes) throw createError({ statusCode: 404, statusMessage: 'This message was already erased' })
  return { kept }
})
