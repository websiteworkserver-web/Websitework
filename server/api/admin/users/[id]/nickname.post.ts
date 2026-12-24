// The admin gives someone a nickname, or clears it. Only the admin ever sees it.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  const body = await readBody<{ nickname?: string }>(event)
  const nickname = String(body?.nickname ?? '').trim().slice(0, 40) || null
  const result = useDb().prepare('UPDATE users SET nickname = ? WHERE id = ?').run(nickname, id)
  if (!result.changes) throw createError({ statusCode: 404, statusMessage: 'This person no longer exists' })
  return { nickname }
})
