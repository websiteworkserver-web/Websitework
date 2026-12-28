// A player removes their profile photo.
export default defineEventHandler(async (event) => {
  const user = await requireChatUser(event)
  const db = useDb()
  const old = (db.prepare('SELECT photo FROM users WHERE id = ?').get(user.id) as { photo: string | null }).photo
  db.prepare('UPDATE users SET photo = NULL WHERE id = ?').run(user.id)
  await removePhotoFile(old)
  return { photo: null }
})
