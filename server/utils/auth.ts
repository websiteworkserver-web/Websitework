import type { H3Event } from 'h3'

// Stops the request unless a signed-in user (or guest) sent it.
export async function requireChatUser(event: H3Event) {
  const { user } = await requireUserSession(event)
  if (user.role !== 'user') {
    throw createError({ statusCode: 403, statusMessage: 'Only visitors can use this' })
  }
  return user
}

// Stops the request unless the admin sent it.
export async function requireAdmin(event: H3Event) {
  const { user } = await requireUserSession(event)
  if (user.role !== 'admin') {
    throw createError({ statusCode: 403, statusMessage: 'Admins only' })
  }
  return user
}
