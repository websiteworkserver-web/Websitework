// Kylie's photo: the one management chose, or the drawn picture that comes with the app.
// Every page shares one copy, so changing it shows everywhere at once.
// No await needed: the server still waits for it before sending the page.
export function useKyliePhoto() {
  const { data, refresh } = useFetch<{ photo: string }>('/api/kylie', { key: 'kylie-photo' })
  const photo = computed(() => data.value?.photo || '/kylie.svg')
  return { photo, refresh, data }
}
