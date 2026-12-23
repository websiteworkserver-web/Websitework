// "Send me a test notification": goes to every device where this person turned notifications on.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const isAdmin = user.role === 'admin'
  const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  return sendToDevices(event, isAdmin ? 0 : user.id, {
    title: isAdmin ? 'Kylie Admin' : 'Kylie Chat',
    body: `Test notification (${time}). Notifications work!`,
    url: isAdmin ? '/admin' : '/chat',
    test: true
  })
})
