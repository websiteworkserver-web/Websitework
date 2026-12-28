// A visitor sends a message (text and/or picture) to the admin.
export default defineEventHandler(async (event) => {
  const user = await requireChatUser(event)
  // Normal chatting never gets near this; a script flooding the team's phones does.
  speedLimit(`messages:${user.id}`, 30, MINUTE, 'You’re sending messages very fast. Please wait a minute and try again.')
  const message = await saveMessageFromForm(event, user.id, 'user')
  setTyping(user.id, 'user', false)
  notify(event, 0, { title: adminNameFor(user.id, user.name), body: messagePreview(message), url: '/admin', id: message.id })
  return message
})
