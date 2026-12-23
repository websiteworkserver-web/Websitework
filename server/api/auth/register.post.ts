// Create a visitor account (name + username + password).
export default defineEventHandler(async (event) => {
  const account = checkNewAccount(await readBody(event))
  const id = await createAccount(account)
  await setUserSession(event, { user: { id, name: account.name, role: 'user' } })
  return { ok: true }
})
