// A visitor sends a message (text and/or picture) to the admin.
export default defineEventHandler(async (event) => {
  const user = await requireChatUser(event)
  const message = await saveMessageFromForm(event, user.id, 'user')
  setTyping(user.id, 'user', false)
  notify(event, 0, { title: adminNameFor(user.id, user.name), body: messagePreview(message), url: '/admin', id: message.id })
  return message
})
