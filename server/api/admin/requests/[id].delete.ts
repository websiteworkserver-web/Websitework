// The admin ignores a request. It is marked, not erased.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  useDb().prepare(`UPDATE account_requests SET status = 'ignored' WHERE id = ? AND status = 'open'`).run(id)
  return { ok: true }
})
