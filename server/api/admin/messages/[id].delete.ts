// The admin deletes a message: ?for=everyone unsends their own message, otherwise it's hidden just for them.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  await deleteMessage(id, 'admin', null, getQuery(event).for === 'everyone')
  return { ok: true }
})
