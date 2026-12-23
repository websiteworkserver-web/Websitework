// Who sent this invite link. Only their name is shown, to make the friend feel welcome.
export default defineEventHandler((event) => {
  const code = String(getRouterParam(event, 'code') ?? '').toLowerCase()
  const row = useDb().prepare('SELECT name FROM users WHERE invite_code = ? AND is_guest = 0').get(code) as { name: string } | undefined
  if (!row) throw createError({ statusCode: 404, statusMessage: 'This invite link doesn’t work any more' })
  return { name: row.name }
})
