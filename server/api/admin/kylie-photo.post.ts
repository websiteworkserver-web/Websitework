// Management chooses Kylie's photo. Every player sees it next to Kylie's messages. Staff can't change it.
export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  if (!admin.manager) throw createError({ statusCode: 403, statusMessage: 'Only the management login can change Kylie’s photo' })
  const old = kyliePhotoFile()
  const name = await savePhotoFromForm(event, 'kylie-')
  useDb().prepare(`INSERT INTO settings (name, value) VALUES ('kylie_photo', ?) ON CONFLICT (name) DO UPDATE SET value = excluded.value`).run(name)
  await removePhotoFile(old)
  return { photo: kyliePhoto() }
})
