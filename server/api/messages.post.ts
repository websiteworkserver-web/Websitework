// A visitor sends a message (text and/or picture) to the admin.
export default defineEventHandler(async (event) => {
  const user = await requireChatUser(event)
  const message = await saveMessageFromForm(event, user.id, 'user')
  notify(event, 0, { title: user.name, body: message.image ? 'Sent a picture' : 'Sent a message', url: '/admin' })
  return message
})
