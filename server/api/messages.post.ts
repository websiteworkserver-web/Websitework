// A visitor sends a message (text and/or picture) to the admin.
export default defineEventHandler(async (event) => {
  const user = await requireChatUser(event)
  return saveMessageFromForm(event, user.id, 'user')
})
