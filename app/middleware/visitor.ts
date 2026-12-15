// Only signed-in visitors (users or guests) may open the chat page.
export default defineNuxtRouteMiddleware(() => {
  const { loggedIn, user } = useUserSession()
  if (!loggedIn.value || user.value?.role !== 'user') return navigateTo('/')
})
