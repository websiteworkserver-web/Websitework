// "Send a test notification" for the admin: goes to every device where the admin turned notifications on.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  return sendToDevices(event, 0, { title: 'Kylie Admin', body: `Test notification (${time}). Notifications work!`, url: '/admin', test: true })
})
