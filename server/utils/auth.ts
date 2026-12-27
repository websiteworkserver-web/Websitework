import type { H3Event } from 'h3'

// Stops the request unless a signed-in visitor sent it.
export async function requireChatUser(event: H3Event) {
  const { user } = await requireUserSession(event)
  if (user.role !== 'user') {
    throw createError({ statusCode: 403, statusMessage: 'Only visitors can use this' })
  }
  // Their account may have been deleted by management while they were still logged in.
  if (!useDb().prepare('SELECT 1 FROM users WHERE id = ?').get(user.id)) {
    await clearUserSession(event)
    throw createError({ statusCode: 401, statusMessage: 'This account no longer exists' })
  }
  return user
}

// Stops the request unless the admin sent it.
// How long the staff and management logins last.
export const ADMIN_LOGIN_SECONDS = 7 * 24 * 60 * 60

export async function requireAdmin(event: H3Event) {
  const { user } = await requireUserSession(event)
  if (user.role !== 'admin') {
    throw createError({ statusCode: 403, statusMessage: 'Admins only' })
  }
  // The browser drops the cookie after a week; this makes sure a kept copy stops working too.
  if (user.loggedInAt && Date.now() - user.loggedInAt > ADMIN_LOGIN_SECONDS * 1000) {
    await clearUserSession(event)
    throw createError({ statusCode: 401, statusMessage: 'Please log in again' })
  }
  return user
}
