// Staff remove a player's profile photo, for example if it's rude.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  const db = useDb()
  const row = db.prepare('SELECT photo FROM users WHERE id = ?').get(id) as { photo: string | null } | undefined
  if (!row) throw createError({ statusCode: 404, statusMessage: 'This person no longer exists' })
  db.prepare('UPDATE users SET photo = NULL WHERE id = ?').run(id)
  await removePhotoFile(row.photo)
  return { photo: null }
})
