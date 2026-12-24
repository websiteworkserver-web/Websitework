// Create a visitor account (name, email, phone, username, password).
export default defineEventHandler(async (event) => {
  const account = checkNewAccount(await readBody(event))
  const id = await createAccount(event, account, null, 'Signed up')
  await setUserSession(event, { user: { id, name: account.name, role: 'user' } })
  return { ok: true }
})
