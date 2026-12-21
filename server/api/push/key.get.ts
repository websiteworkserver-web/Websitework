// The public key a browser needs before it can turn notifications on.
export default defineEventHandler(async (event) => {
  await requireUserSession(event)
  return { key: pushKeys().publicKey }
})
