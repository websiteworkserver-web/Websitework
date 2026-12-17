// Only signed-in visitors may open the chat page.
export default defineNuxtRouteMiddleware(() => {
  const { loggedIn, user } = useUserSession()
  if (!loggedIn.value || user.value?.role !== 'user') return navigateTo('/')
})
