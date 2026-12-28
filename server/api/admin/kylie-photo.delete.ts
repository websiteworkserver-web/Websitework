// Management goes back to the drawn picture of Kylie that comes with the app.
export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  if (!admin.manager) throw createError({ statusCode: 403, statusMessage: 'Only the management login can change Kylie’s photo' })
  const old = kyliePhotoFile()
  useDb().prepare(`DELETE FROM settings WHERE name = 'kylie_photo'`).run()
  await removePhotoFile(old)
  return { photo: kyliePhoto() }
})
