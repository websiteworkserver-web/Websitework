// The admin's saved pictures (Materials), oldest first.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  return { items: listMaterials(), max: MAX_MATERIALS }
})
