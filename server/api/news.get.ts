// The "News from Kylie" card at the top of the chat. Empty text = no card.
export default defineEventHandler(async (event) => {
  await requireLogin(event)
  return readNews()
})
