import type { ChatMessage, ReplyPreview } from '#shared/types/chat'
import type { VideoInfo } from '~/utils/videoInfo'

// $fetch can't say how much has gone up, so videos use the older XMLHttpRequest, which can.
function uploadVideo(file: File, onProgress: (percent: number) => void) {
  return new Promise<{ video: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/uploads/video')
    xhr.setRequestHeader('Content-Type', videoType(file))
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.min(99, Math.round(e.loaded / e.total * 100))) }
    xhr.onload = () => {
      let data: { video?: string, statusMessage?: string, message?: string } = {}
      try { data = JSON.parse(xhr.responseText) } catch {}
      if (xhr.status >= 200 && xhr.status < 300 && data.video) {
        onProgress(100)
        resolve({ video: data.video })
      } else {
        reject({ status: xhr.status, data: { statusMessage: xhr.status === 413 ? `This video is too long to send. Videos can be up to ${MAX_VIDEO_MB} MB, about 1 minute. Try a shorter clip.` : data.statusMessage || data.message } })
      }
    }
    xhr.onerror = () => reject({ data: { statusMessage: 'The video stopped sending. Check your internet and try again.' } })
    xhr.send(file)
  })
}

// Loads a conversation, checks for new messages every 2 seconds, and sends new ones.
// `url` is the API address for this conversation (GET to read, POST to send).
export function useChat(url: MaybeRefOrGetter<string | null>) {
  const messages = ref<ChatMessage[]>([])
  const loading = ref(false)
  const seenUpTo = ref(0) // the other side has opened our messages up to this id
  const deliveredUpTo = ref(0) // ...and their phone has received them up to this id
  const otherTyping = ref(false) // the other side is typing right now
  const session = useUserSession()
  const { playDing } = useSound()
  let timer: ReturnType<typeof setInterval> | undefined
  let loaded = false // true after the first load, so old messages don't ding
  let changedSince = 0 // server time of the last check, to catch messages unsent or deleted since then
  let highestId = 0 // newest message we've had, even if it was deleted since

  const lastId = () => Math.max(highestId, messages.value.at(-1)?.id ?? 0)

  function add(list: ChatMessage[], fromPoll = false) {
    // Nothing new: leave the list as it is, so the screen doesn't redraw every 2 seconds.
    if (!list.length) return
    const byId = new Map(list.map(m => [m.id, m]))
    // Messages we already show may come back unsent, or deleted for us.
    const updated = messages.value.flatMap((m) => {
      const change = byId.get(m.id)
      byId.delete(m.id)
      if (!change) return [m]
      return change.removed ? [] : [m.key && !change.key ? { ...change, key: m.key } : change]
    })
    const fresh = [...byId.values()].filter(m => !m.removed)
    for (const m of list) highestId = Math.max(highestId, m.id)
    // Ding for a new message from the other side (not on first load, not for our own).
    const mine = session.user.value?.role === 'admin' ? 'admin' : 'user'
    if (fromPoll && loaded && fresh.some(m => m.sender !== mine && !m.unsent)) playDing()
    messages.value = fresh.length ? [...updated, ...fresh].sort((a, b) => a.id - b.id) : updated
  }

  // Answers that arrive after the admin has switched to another person are thrown away,
  // so one person's messages can never show up in someone else's chat.
  const stillOpen = (u: string) => toValue(url) === u

  async function poll() {
    const u = toValue(url)
    if (!u) return
    try {
      const res = await $fetch.raw<ChatMessage[]>(u, { query: { after: lastId(), changed: changedSince } })
      if (!stillOpen(u)) return
      add(res._data ?? [], true)
      changedSince = Number(res.headers.get('x-now')) || changedSince
      seenUpTo.value = Number(res.headers.get('x-seen-up-to')) || 0
      deliveredUpTo.value = Number(res.headers.get('x-delivered-up-to')) || 0
      otherTyping.value = res.headers.get('x-typing') === '1'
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

  // Tells the other side we're typing. Sent at most every 3 seconds while typing, and once when we stop.
  let lastTypingSent = 0
  function typing(active: boolean) {
    const u = toValue(url)
    if (!u) return
    const now = Date.now()
    if (active && now - lastTypingSent < 3000) return
    if (!active && !lastTypingSent) return
    lastTypingSent = active ? now : 0
    $fetch(u.replace(/messages$/, 'typing'), { method: 'POST', body: { typing: active } }).catch(() => {})
  }

  // Words-only messages show at once, before the server has them, like Messenger.
  // They go one after another so they arrive in the order they were typed.
  const pending = ref<ChatMessage[]>([])
  let queue: Promise<unknown> = Promise.resolve()
  let nextKey = -1

  function sendText(text: string, replyTo?: ReplyPreview) {
    lastTypingSent = 0
    const u = toValue(url)
    if (!u) return Promise.resolve()
    const mine = session.user.value?.role === 'admin' ? 'admin' : 'user'
    const key = nextKey--
    const temp: ChatMessage = { id: key, key, sender: mine, text, image: null, createdAt: Date.now(), pending: true, ...(replyTo && { replyTo }) }
    pending.value = [...pending.value, temp]
    const done = queue.then(async () => {
      try {
        const form = new FormData()
        form.append('text', text)
        if (replyTo) form.append('replyTo', String(replyTo.id))
        const sent = await $fetch<ChatMessage>(u, { method: 'POST', body: form })
        if (stillOpen(u)) add([{ ...sent, key }])
      } finally {
        pending.value = pending.value.filter(m => m.key !== key)
      }
    })
    queue = done.catch(() => {})
    return done
  }

  // What the screen shows: what the server has, then what is still on its way.
  const shown = computed(() => pending.value.length ? [...messages.value, ...pending.value] : messages.value)

  async function send(text: string, image: File | null, replyTo?: ReplyPreview) {
    if (!image) return sendText(text, replyTo)
    lastTypingSent = 0 // the server stops "typing…" when the message arrives
    const u = toValue(url)
    if (!u) return
    const form = new FormData()
    form.append('text', text)
    if (image) form.append('image', await shrinkImage(image))
    if (replyTo) form.append('replyTo', String(replyTo.id))
    const sent = await $fetch<ChatMessage>(u, { method: 'POST', body: form })
    if (stillOpen(u)) add([sent])
  }

  async function sendVoice(blob: Blob, ms: number, wave: number[], replyTo?: ReplyPreview) {
    const u = toValue(url)
    if (!u) return
    const ext = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm'
    const form = new FormData()
    form.append('audio', blob, `voice.${ext}`)
    form.append('duration', String(ms))
    form.append('wave', wave.join(''))
    if (replyTo) form.append('replyTo', String(replyTo.id))
    const sent = await $fetch<ChatMessage>(u, { method: 'POST', body: form })
    if (stillOpen(u)) add([sent])
  }

  // A video goes up by itself first (so the ring can show how far along it is), then the message names it.
  // Its bubble shows at once, with the still and the ring, while it goes up.
  async function sendVideo(text: string, file: File, info: VideoInfo & { preview: string }, replyTo?: ReplyPreview) {
    lastTypingSent = 0
    const u = toValue(url)
    if (!u) return
    const mine = session.user.value?.role === 'admin' ? 'admin' : 'user'
    const key = nextKey--
    const temp: ChatMessage = {
      id: key, key, sender: mine, text, image: null, createdAt: Date.now(), pending: true, progress: 0,
      video: '', videoPoster: info.poster ? info.preview : null, videoMs: info.ms, videoRatio: info.ratio,
      ...(replyTo && { replyTo })
    }
    pending.value = [...pending.value, temp]
    const setProgress = (progress: number) => {
      pending.value = pending.value.map(m => m.key === key ? { ...m, progress } : m)
    }
    try {
      const { video } = await uploadVideo(file, setProgress)
      const form = new FormData()
      form.append('text', text)
      form.append('video', video)
      form.append('videoMs', String(info.ms))
      form.append('videoRatio', String(info.ratio))
      if (info.poster) form.append('poster', info.poster, 'poster.jpg')
      if (replyTo) form.append('replyTo', String(replyTo.id))
      const sent = await $fetch<ChatMessage>(u, { method: 'POST', body: form })
      if (stillOpen(u)) add([{ ...sent, key }])
    } finally {
      pending.value = pending.value.filter(m => m.key !== key)
    }
  }

  // Admin only: a kept message is never erased.
  async function toggleKeep(message: ChatMessage) {
    const { kept } = await $fetch<{ kept: boolean }>(`/api/admin/messages/${message.id}/keep`, {
      method: 'POST',
      body: { kept: !message.kept }
    })
    messages.value = messages.value.map(m => m.id === message.id ? { ...m, kept } : m)
  }

  // "Delete for me" (forEveryone false) or "Delete for everyone". The screen changes at once;
  // if the server says no, the message comes back.
  async function remove(message: ChatMessage, forEveryone: boolean) {
    const before = messages.value
    messages.value = forEveryone
      ? before.map(m => m.id === message.id ? { ...m, text: '', image: null, audio: null, video: null, videoPoster: null, unsent: true, kept: false } : m)
      : before.filter(m => m.id !== message.id)
    const base = session.user.value?.role === 'admin' ? '/api/admin/messages' : '/api/messages'
    try {
      await $fetch(`${base}/${message.id}`, { method: 'DELETE', query: forEveryone ? { for: 'everyone' } : {} })
    } catch (err) {
      messages.value = before
      throw err
    }
  }

  // One emoji per side; the same one again takes it off. Shows at once, and goes back if the server says no.
  async function react(message: ChatMessage, emoji: string) {
    const side = session.user.value?.role === 'admin' ? 'admin' : 'user'
    const next = message.reactions?.[side] === emoji ? null : emoji
    const set = (value: string | null) => {
      messages.value = messages.value.map((m) => {
        if (m.id !== message.id) return m
        const reactions = { ...m.reactions }
        if (value) reactions[side] = value
        else delete reactions[side]
        return { ...m, reactions: reactions.user || reactions.admin ? reactions : undefined }
      })
    }
    const before = message.reactions?.[side] ?? null
    set(next)
    const base = side === 'admin' ? '/api/admin/messages' : '/api/messages'
    try {
      await $fetch(`${base}/${message.id}/react`, { method: 'POST', body: { emoji: next } })
    } catch (err) {
      set(before)
      throw err
    }
  }

  // Changes the words of our own message. Shows at once, and goes back if the server says no.
  async function edit(message: ChatMessage, text: string) {
    const before = messages.value
    messages.value = before.map(m => m.id === message.id ? { ...m, text, edited: true } : m)
    const base = session.user.value?.role === 'admin' ? '/api/admin/messages' : '/api/messages'
    try {
      await $fetch(`${base}/${message.id}/edit`, { method: 'POST', body: { text } })
    } catch (err) {
      messages.value = before
      throw err
    }
  }

  // Start again whenever the conversation changes (admin clicking another person).
  watch(() => toValue(url), async (u) => {
    clearInterval(timer)
    messages.value = []
    pending.value = []
    seenUpTo.value = 0
    deliveredUpTo.value = 0
    otherTyping.value = false
    loaded = false
    changedSince = 0
    highestId = 0
    if (!u) return
    loading.value = true
    if (import.meta.server) return // messages load in the browser, which has the login cookie
    await poll()
    if (!stillOpen(u)) return // switched again while loading; the newer switch takes over
    loaded = true
    loading.value = false
    timer = setInterval(poll, 2000)
  }, { immediate: true })

  onBeforeUnmount(() => clearInterval(timer))

  return { messages: shown, loading, seenUpTo, deliveredUpTo, otherTyping, typing, send, sendVoice, sendVideo, toggleKeep, remove, react, edit }
}
