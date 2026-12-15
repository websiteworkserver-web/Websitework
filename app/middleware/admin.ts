// Only the admin may open the inbox.
export default defineNuxtRouteMiddleware(() => {
  const { loggedIn, user } = useUserSession()
  if (!loggedIn.value || user.value?.role !== 'admin') return navigateTo('/admin/login')
})
