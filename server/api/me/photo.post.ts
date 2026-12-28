// A player adds or changes their profile photo. Only they and Kylie's team see it.
export default defineEventHandler(async (event) => {
  const user = await requireChatUser(event)
  const db = useDb()
  const old = (db.prepare('SELECT photo FROM users WHERE id = ?').get(user.id) as { photo: string | null }).photo
  const name = await savePhotoFromForm(event)
  db.prepare('UPDATE users SET photo = ? WHERE id = ?').run(name, user.id)
  await removePhotoFile(old)
  return { photo: photoUrl(name) }
})
