// Step 1 of sending a video (admin or visitor): the file by itself, written straight to disk.
// Step 2 is the message, which names the file this returns. See server/utils/videos.ts.
export default defineEventHandler(async (event) => {
  const user = await requireLogin(event)
  speedLimit(`videos:${user.role}:${user.id}`, 20, MINUTE, 'You’re sending videos very fast. Please wait a minute and try again.')
  return receiveVideo(event, user)
})
