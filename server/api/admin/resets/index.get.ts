import type { ResetRequest } from '#shared/types/chat'

// People waiting for a new-password code.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  return useDb()
    .prepare('SELECT id AS userId, COALESCE(nickname, name) AS name, username FROM users WHERE reset_asked_at IS NOT NULL ORDER BY reset_asked_at DESC LIMIT 50')
    .all() as unknown as ResetRequest[]
})
