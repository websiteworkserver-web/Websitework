// When a page loads, a login that has stopped working (new password, account deleted, a week passed for staff)
// is logged out here, so the page goes straight back to the login screen instead of showing errors.
export default defineNitroPlugin(() => {
  sessionHooks.hook('fetch', async (session, event) => {
    if (session.user && loginProblem(event, session.user)) await clearUserSession(event)
  })
})
