// The player's own details, for the Me tab.
export default defineEventHandler(async (event) => {
  const user = await requireChatUser(event)
  const row = useDb().prepare('SELECT name, username, photo, created_at FROM users WHERE id = ?').get(user.id) as
    { name: string, username: string, photo: string | null, created_at: number }
  return { name: row.name, username: row.username, photo: photoUrl(row.photo), createdAt: row.created_at }
})
