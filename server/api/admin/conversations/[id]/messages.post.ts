// The admin replies to one visitor.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const userId = Number(getRouterParam(event, 'id'))
  if (!useDb().prepare('SELECT 1 FROM users WHERE id = ?').get(userId)) {
    throw createError({ statusCode: 404, statusMessage: 'No such conversation' })
  }
  return saveMessageFromForm(event, userId, 'admin')
})
