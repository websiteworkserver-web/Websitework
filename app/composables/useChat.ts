import type { ChatMessage } from '#shared/types/chat'

// Loads a conversation, checks for new messages every 2 seconds, and sends new ones.
// `url` is the API address for this conversation (GET to read, POST to send).
export function useChat(url: MaybeRefOrGetter<string | null>) {
  const messages = ref<ChatMessage[]>([])
  const loading = ref(false)
  const session = useUserSession()
  let timer: ReturnType<typeof setInterval> | undefined

  const lastId = () => messages.value.at(-1)?.id ?? 0

  function add(list: ChatMessage[]) {
    const known = new Set(messages.value.map(m => m.id))
    const fresh = list.filter(m => !known.has(m.id))
    if (fresh.length) messages.value = [...messages.value, ...fresh]
  }

  async function poll() {
    const u = toValue(url)
    if (!u) return
    try {
      add(await $fetch<ChatMessage[]>(u, { query: { after: lastId() } }))
    } catch (err) {
      const status = (err as { status?: number }).status
      if (status === 401 || status === 403) {
        // Logged out (or logged in as someone else in another tab): go back to the start page.
        clearInterval(timer)
        await session.fetch()
        await navigateTo('/')
      }
      // Anything else is a network blip: we just try again on the next tick.
    }
  }

  async function send(text: string, image: File | null) {
    const u = toValue(url)
    if (!u) return
    const form = new FormData()
    form.append('text', text)
    if (image) form.append('image', image)
    add([await $fetch<ChatMessage>(u, { method: 'POST', body: form })])
  }

  // Start again whenever the conversation changes (admin clicking another person).
  watch(() => toValue(url), async (u) => {
    clearInterval(timer)
    messages.value = []
    if (!u) return
    loading.value = true
    await poll()
    loading.value = false
    timer = setInterval(poll, 2000)
  }, { immediate: true })

  onBeforeUnmount(() => clearInterval(timer))

  return { messages, loading, send }
}
