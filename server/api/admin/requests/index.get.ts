import type { AccountRequest } from '#shared/types/chat'

// Friends waiting for an account, newest first.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  return useDb().prepare(`
    SELECT r.id, r.name, r.contact, COALESCE(r.email, '') AS email, r.created_at AS createdAt, u.name AS invitedBy
    FROM account_requests r LEFT JOIN users u ON u.id = r.invited_by
    WHERE r.status = 'open'
    ORDER BY r.id DESC LIMIT 50
  `).all() as unknown as AccountRequest[]
})
