<script setup lang="ts">
// The message list + the typing box. Used by both the visitor page and the admin inbox.
import { REACTIONS, type ChatMessage, type Conversation, type Material, type ReplyPreview } from '#shared/types/chat'
import type { PictureAction } from './PictureMenu.vue'
import type { ViewerAction } from './PictureViewer.vue'
import type { VideoAction } from './VideoPlayer.vue'
import type { VideoInfo } from '~/utils/videoInfo'

const props = defineProps<{
  url: string | null // API address of this conversation
  me: 'user' | 'admin' // whose messages go on the right
  emptyTitle?: string
  emptyText?: string
  otherName?: string // who is on the other side, for "… unsent a message"
  otherPhoto?: string // their photo, shown next to their messages like Messenger
  quickReplies?: string[] // one-tap answers above the typing box, after the other side writes
  waitNote?: boolean // after a few minutes without an answer, say a reply is on its way
  bottomInset?: boolean // false when tabs sit under the typing box and keep the phone's bottom edge clear
}>()

const { messages, loading, seenUpTo, deliveredUpTo, otherTyping, typing, send, sendVoice, sendVideo, toggleKeep, remove, react, edit } = useChat(() => props.url)

// Like WhatsApp: under your last message, "Sent", then "Delivered" once it reaches their phone, then "Seen".
const status = computed(() => {
  const last = messages.value.at(-1)
  if (!last || last.sender !== props.me) return ''
  if (last.pending) return 'Sending'
  if (last.id <= seenUpTo.value) return 'Seen'
  return last.id <= deliveredUpTo.value ? 'Delivered' : 'Sent'
})

const text = ref('')
// "typing…" for the other side: on while there's text in the box, off when it's cleared or the page closes.
watch(text, t => typing(!!t.trim()))
onBeforeUnmount(() => typing(false))
// Pictures and videos waiting above the typing box. A video also carries its length, shape and still.
const pictures = ref<{ file: File, preview: string, video?: VideoInfo }[]>([])
const sending = ref(false)
const progress = ref('')
const error = ref('')
const dragging = ref(false)
const fileInput = ref<HTMLInputElement>()
const scroller = ref<HTMLElement>()
const list = ref<HTMLElement>()
const viewer = ref<{ open: (picture: string) => void }>()

// ---- Choosing pictures and videos ----

const videoWarning = ref('')
let warningTimer: ReturnType<typeof setTimeout> | undefined

async function addPictures(files: Iterable<File>) {
  for (const file of [...files]) {
    if (file.type.startsWith('image/')) {
      pictures.value.push({ file, preview: URL.createObjectURL(file) })
    } else if (isVideo(file)) {
      if (file.size > MAX_VIDEO_BYTES) {
        videoWarning.value = `It's ${sizeMb(file.size)} MB. Videos can be up to ${MAX_VIDEO_MB} MB, about 1 minute. Try a shorter clip.`
        clearTimeout(warningTimer)
        warningTimer = setTimeout(() => { videoWarning.value = '' }, 7000)
        continue
      }
      const info = await readVideo(file)
      pictures.value.push({ file, preview: info.poster ? URL.createObjectURL(info.poster) : '', video: info })
    }
  }
}

function removePicture(i: number) {
  const [gone] = pictures.value.splice(i, 1)
  if (gone?.preview) URL.revokeObjectURL(gone.preview)
}

function onPick(e: Event) {
  const input = e.target as HTMLInputElement
  addPictures(input.files ?? [])
  input.value = '' // so the same picture or video can be picked again
}

function onDrop(e: DragEvent) {
  dragging.value = false
  addPictures(e.dataTransfer?.files ?? [])
}

onBeforeUnmount(() => {
  pictures.value.forEach(p => p.preview && URL.revokeObjectURL(p.preview))
  clearTimeout(warningTimer)
})

// Admin only: drop one of the saved pictures (Materials) into the message, ready to send.
const materialsOpen = ref(false)
const { asFile } = useMaterials()
async function addMaterial(m: Material) {
  materialsOpen.value = false
  error.value = ''
  try {
    addPictures([await asFile(m)])
  } catch {
    error.value = 'Couldn’t add that picture. Try again.'
  }
}

// ---- Sending ----

// One tap sends a ready-made message (the greeting's starters and the quick answers).
function quickSend(words: string) {
  if (sending.value) return
  error.value = ''
  atBottom.value = true
  send(words, null, undefined).catch((err) => {
    error.value = errorText(err)
  })
}

// Quick answers show after the other side's last message, while nothing is being typed.
const showQuickReplies = computed(() => {
  const last = messages.value.at(-1)
  return !!props.quickReplies?.length && !!last && last.sender !== props.me && !last.unsent
    && !text.value.trim() && !pictures.value.length && !replyingTo.value && !voice.recording.value
})

// "Kylie will reply soon": the last message is ours, a few minutes old, and no one is typing back yet.
const now = ref(Date.now())
let clock: ReturnType<typeof setInterval> | undefined
onMounted(() => { clock = setInterval(() => { now.value = Date.now() }, 30_000) })
onBeforeUnmount(() => clearInterval(clock))
const waiting = computed(() => {
  const last = messages.value.at(-1)
  return !!props.waitNote && !!last && last.sender === props.me && !last.pending && !otherTyping.value
    && now.value - last.createdAt > 3 * 60 * 1000
})

// Pictures and videos go one after another, so if the internet drops, only the unsent ones stay in the box.
async function submit() {
  if (editing.value) return saveEdit()
  const words = text.value.trim()
  if (sending.value || (!words && !pictures.value.length)) return
  const replyTo = replyPreview()
  replyingTo.value = null
  // Words only: the bubble shows at once and the box is free for the next message right away.
  if (!pictures.value.length) {
    error.value = ''
    text.value = ''
    atBottom.value = true
    send(words, null, replyTo).catch((err) => {
      error.value = `${errorText(err).replace(/\.$/, '')}. Press send to try again.`
      text.value = text.value ? `${words}\n${text.value}` : words
    })
    return
  }
  sending.value = true
  error.value = ''
  text.value = ''
  atBottom.value = true
  let wordsSent = !words
  try {
    const total = pictures.value.length
    for (let n = 1; pictures.value.length; n++) {
      if (total > 1) progress.value = `Sending ${n} of ${total}…`
      const caption = total === 1 ? words : ''
      const item = pictures.value[0]!
      if (item.video) await sendVideo(caption, item.file, { ...item.video, preview: item.preview }, n === 1 ? replyTo : undefined)
      else await send(caption, item.file, n === 1 ? replyTo : undefined)
      if (caption) wordsSent = true
      removePicture(0)
    }
    if (!wordsSent) await send(words, null, total ? undefined : replyTo)
  } catch (err) {
    error.value = `${errorText(err).replace(/\.$/, '')}. Press send to try again.`
    if (!wordsSent) text.value = text.value ? `${words}\n${text.value}` : words
  } finally {
    sending.value = false
    progress.value = ''
  }
}

async function keep(m: ChatMessage) {
  error.value = ''
  try {
    await toggleKeep(m)
  } catch (err) {
    error.value = errorText(err)
  }
}

// ---- Reply ----

const replyingTo = ref<ChatMessage | null>(null)
const textBox = ref<HTMLTextAreaElement>()

function replyPreview(m = replyingTo.value): ReplyPreview | undefined {
  if (!m) return undefined
  return { id: m.id, sender: m.sender, text: m.text.slice(0, 200), image: m.image ?? m.videoPoster ?? null, audio: !!m.audio, ...(hasVideo(m) && { video: true }), unsent: !!m.unsent }
}

function startReply() {
  const m = menuFor.value
  menuFor.value = null
  if (!m) return
  if (editing.value) stopEdit()
  replyingTo.value = m
  nextTick(() => textBox.value?.focus())
}

// ---- Edit: like Messenger, your own text message, for 15 minutes after sending ----
const EDIT_MS = 15 * 60 * 1000
const editing = ref<ChatMessage | null>(null)
let draft = '' // what was in the box before editing, put back afterwards
const canEdit = (m: ChatMessage) => m.sender === props.me && !m.unsent && !m.pending && !m.audio && !!m.text
  && Date.now() - m.createdAt < EDIT_MS

function startEdit() {
  const m = menuFor.value
  menuFor.value = null
  if (!m) return
  if (!editing.value) draft = text.value
  editing.value = m
  replyingTo.value = null
  text.value = m.text
  nextTick(() => {
    const box = textBox.value
    box?.focus()
    box?.setSelectionRange(box.value.length, box.value.length)
  })
}

function stopEdit() {
  editing.value = null
  text.value = draft
  draft = ''
}

async function saveEdit() {
  const m = editing.value
  const words = text.value.trim()
  if (!m || !words) return
  stopEdit()
  if (words === m.text) return
  error.value = ''
  try {
    await edit(m, words)
    showToast('Edited')
  } catch (err) {
    error.value = errorText(err)
  }
}

// "You" or the other person's name, for "Replying to …" and the quote above a reply.
const whoWrote = (sender: 'user' | 'admin') => sender === props.me ? 'yourself' : (props.otherName ?? 'them')
const quoteText = (r: { text: string, image: string | null, audio: boolean | string | null | undefined, video?: boolean | string | null, unsent?: boolean }) =>
  r.unsent ? 'Message unsent' : r.text || (r.audio ? '🎤 Voice message' : r.video != null && r.video !== false ? '🎥 Video' : r.image ? '📷 Photo' : '')

// Tapping a quote jumps to the message it answers, and makes it flash.
function jumpTo(id: number) {
  const el = document.getElementById(`msg-${id}`)
  if (!el) return
  atBottom.value = false
  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  el.classList.add('flash')
  setTimeout(() => el.classList.remove('flash'), 1200)
}

// ---- Reactions ----

async function reactWith(emoji: string) {
  const m = menuFor.value
  menuFor.value = null
  if (!m) return
  try {
    await react(m, emoji)
  } catch (err) {
    error.value = errorText(err)
  }
}

// The little emoji badge under a bubble: both sides' reactions, side by side.
const reactionList = (m: ChatMessage) => [m.reactions?.user, m.reactions?.admin].filter((e): e is string => !!e)
const myReaction = (m: ChatMessage | null) => m?.reactions?.[props.me]

// ---- Save a picture ----

const { savePicture } = useSavePicture()
async function saveChosen() {
  const m = menuFor.value
  menuFor.value = null
  const file = m?.image ?? m?.video
  if (!file) return
  try {
    const result = await savePicture(file)
    if (result === 'saved') showToast('Saved')
  } catch {
    error.value = m?.video ? 'Could not save the video. Try again.' : 'Could not save the picture. Open it and try again.'
  }
}

// ---- Forward ----
// The admin picks another person to send a copy to. A visitor only chats with the admin,
// so for them Forward opens the phone's share sheet (WhatsApp, Messages, and so on).

const forwarding = ref<ChatMessage | null>(null)
const people = ref<Conversation[]>([])
const peopleSearch = ref('')
const forwardedTo = ref<number[]>([])
const canShare = ref(false)
onMounted(() => { canShare.value = typeof navigator.share === 'function' })

const shownPeople = computed(() => {
  const q = peopleSearch.value.trim().toLowerCase()
  const current = props.url?.match(/conversations\/(\d+)\//)?.[1]
  return people.value.filter(p => String(p.userId) !== current && (!q || p.name.toLowerCase().includes(q)))
})


async function startForward() {
  const m = menuFor.value
  menuFor.value = null
  if (!m) return
  if (props.me !== 'admin') return shareMessage(m)
  forwarding.value = m
  forwardedTo.value = []
  peopleSearch.value = ''
  try {
    people.value = await $fetch<Conversation[]>('/api/admin/conversations')
  } catch (err) {
    forwarding.value = null
    error.value = errorText(err)
  }
}

async function forwardTo(person: Conversation) {
  const m = forwarding.value
  if (!m || forwardedTo.value.includes(person.userId)) return
  forwardedTo.value = [...forwardedTo.value, person.userId]
  const form = new FormData()
  form.append('forward', String(m.id))
  try {
    await $fetch(`/api/admin/conversations/${person.userId}/messages`, { method: 'POST', body: form })
  } catch (err) {
    forwardedTo.value = forwardedTo.value.filter(id => id !== person.userId)
    error.value = errorText(err)
  }
}

async function shareMessage(m: ChatMessage) {
  try {
    const attached = m.image ?? m.audio ?? m.video
    if (attached) {
      const blob = await (await fetch(attached)).blob()
      const ext = blob.type.split('/')[1]?.replace('jpeg', 'jpg').replace('quicktime', 'mov') ?? 'jpg'
      const file = new File([blob], `kylie-chat.${ext}`, { type: blob.type })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], ...(m.text && { text: m.text }) })
        return
      }
    }
    if (m.text) await navigator.share({ text: m.text })
  } catch (err) {
    if ((err as Error).name !== 'AbortError') error.value = 'Could not open sharing on this phone.'
  }
}

// ---- Message menu: reactions, Reply, Forward, Copy, Save, Delete (like Messenger) ----
// Phones: press and hold a message. Computers: the ⋯ button next to it, or right-click.

const menuFor = ref<ChatMessage | null>(null)
const toast = ref('')
let toastTimer: ReturnType<typeof setTimeout> | undefined
let pressTimer: ReturnType<typeof setTimeout> | undefined
let pressStart: { x: number, y: number } | null = null
let longPressed = false // so letting go after a long press doesn't also open the picture

function openMenu(m: ChatMessage) {
  cancelPress()
  if (m.pending) return // still on its way: nothing to delete yet
  error.value = ''
  // Admin: a picture gets the dark Messenger-style picture menu instead.
  if (openPictureMenu(m)) return
  menuFor.value = m
}

// ---- Admin: the full-screen picture (tap a picture) ----
// Its bars react, reply to the picture, forward, keep or delete, like Messenger.

const pictureMessage = (picture: string) => messages.value.find(m => m.image === picture && !m.unsent)

function pictureInfo(picture: string) {
  const m = pictureMessage(picture)
  return m && { mine: m.sender === props.me, kept: !!m.kept, reaction: myReaction(m) }
}

function onViewerAction(a: ViewerAction) {
  const m = pictureMessage(a.picture)
  if (!m) return
  switch (a.kind) {
    case 'react':
      menuFor.value = m
      return reactWith(a.emoji)
    case 'reply':
      atBottom.value = true
      return send(a.text, null, replyPreview(m)).catch((err) => { error.value = errorText(err) })
    case 'keep': return keep(m)
    case 'forward':
      menuFor.value = m
      return startForward()
    case 'delete-me':
    case 'delete-everyone':
      menuFor.value = m
      return deleteChosen(a.kind === 'delete-everyone')
  }
}

// ---- Admin: the picture menu (press and hold a picture) ----
// The picture grows out of the chat with emojis above it and Reply, Forward, Save image, More below.

const picMenu = ref<{ m: ChatMessage, el: HTMLElement } | null>(null)

function openPictureMenu(m: ChatMessage) {
  if (props.me !== 'admin' || !m.image || m.unsent || m.pending || picMenu.value) return false
  const el = document.querySelector<HTMLElement>(`[data-pic="${m.id}"]`)
  if (!el) return false
  picMenu.value = { m, el }
  return true
}

function onPictureAction(a: PictureAction) {
  const m = picMenu.value?.m
  if (!m) return
  // The other actions read the chosen message from menuFor, the same as the long-press menu.
  menuFor.value = m
  switch (a.kind) {
    case 'react': return reactWith(a.emoji)
    case 'reply': return startReply()
    case 'forward': return startForward()
    case 'save': return saveChosen()
    case 'copy': return copyText()
    case 'delete-everyone': return deleteChosen(true)
    case 'delete-me': return deleteChosen(false)
    case 'keep':
      menuFor.value = null
      return keep(m)
    case 'full':
      menuFor.value = null
      return viewer.value?.open(m.image!)
  }
}

function pressDown(e: PointerEvent, m: ChatMessage) {
  longPressed = false // a new press: the last long press is over
  if (e.pointerType === 'mouse') return
  pressStart = { x: e.clientX, y: e.clientY }
  clearTimeout(pressTimer)
  pressTimer = setTimeout(() => {
    longPressed = true
    navigator.vibrate?.(10)
    openMenu(m)
  }, 450)
}

function pressMove(e: PointerEvent) {
  // Scrolling the chat isn't a long press.
  if (pressStart && Math.hypot(e.clientX - pressStart.x, e.clientY - pressStart.y) > 10) cancelPress()
}

function cancelPress() {
  clearTimeout(pressTimer)
  pressStart = null
}

// A link in a message opens when tapped, but not when the tap was a long press for the menu.
function openLink(e: MouseEvent) {
  if (longPressed) {
    longPressed = false
    e.preventDefault()
  }
}

function openPicture(m: ChatMessage) {
  if (longPressed) {
    longPressed = false
    return
  }
  viewer.value?.open(m.image!)
}

function showToast(words: string) {
  toast.value = words
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.value = '' }, 1800)
}

async function copyText() {
  const m = menuFor.value
  menuFor.value = null
  if (!m?.text) return
  try {
    await navigator.clipboard.writeText(m.text)
    showToast('Copied')
  } catch {
    error.value = 'Could not copy. Press and hold the words to select them instead.'
  }
}

async function deleteChosen(forEveryone: boolean) {
  const m = menuFor.value
  menuFor.value = null
  if (!m) return
  try {
    await remove(m, forEveryone)
    showToast(forEveryone ? 'Deleted for everyone' : 'Deleted for you')
  } catch (err) {
    error.value = errorText(err)
  }
}

function onMenuKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    menuFor.value = null
    forwarding.value = null
  }
}
onMounted(() => window.addEventListener('keydown', onMenuKey))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onMenuKey)
  clearTimeout(pressTimer)
  clearTimeout(toastTimer)
})

// ---- Videos: tap one to watch it full screen ----

const hasVideo = (m: ChatMessage) => m.video !== undefined && m.video !== null
const { data: eraseDays } = useFetch<{ videos: number }>('/api/erase-days', { key: 'erase-days' })
const watchingId = ref<number | null>(null)
const watching = computed(() => watchingId.value === null ? null : messages.value.find(m => m.id === watchingId.value && !m.unsent) ?? null)

// A video bubble's shape follows the video, kept between tall (9:16) and wide (16:9).
function videoShape(m: ChatMessage) {
  const ratio = Math.min(Math.max(m.videoRatio || 9 / 16, 9 / 16), 16 / 9)
  return { aspectRatio: String(ratio), width: ratio < 1 ? '14rem' : '17rem' }
}

function openVideo(m: ChatMessage) {
  if (longPressed) {
    longPressed = false
    return
  }
  if (m.pending || !m.video) return
  watchingId.value = m.id
}

function onVideoAction(kind: VideoAction) {
  const m = watching.value
  if (!m) return
  if (kind === 'keep') return keep(m)
  menuFor.value = m
  switch (kind) {
    case 'react': return // the message menu opens, with the reactions at the top
    case 'reply': return startReply()
    case 'forward': return startForward()
    case 'save': return saveChosen()
  }
}

const unsentNote = (m: ChatMessage) => m.sender === props.me ? 'You unsent a message' : `${props.otherName ?? 'They'} unsent a message`

// ---- Voice messages ----
// Tap the mic to start, then send or throw away. Recording stops and sends by itself at 2 minutes.

const VOICE_LIMIT = 2 * 60 * 1000
const voice = useVoiceRecorder(VOICE_LIMIT, () => sendRecording())
const nearLimit = computed(() => voice.elapsed.value > VOICE_LIMIT - 10_000)

async function startRecording() {
  error.value = ''
  try {
    await voice.start()
    atBottom.value = true
  } catch (err) {
    error.value = (err as Error).message
  }
}

async function sendRecording() {
  const rec = await voice.stop()
  if (!rec) {
    error.value = 'That was too short. Tap the mic and talk for a moment.'
    return
  }
  sending.value = true
  progress.value = 'Sending voice message…'
  try {
    const replyTo = replyPreview()
    replyingTo.value = null
    await sendVoice(rec.blob, rec.ms, rec.wave, replyTo)
  } catch (err) {
    error.value = errorText(err)
  } finally {
    sending.value = false
    progress.value = ''
  }
}

// Like Messenger: on a phone the keyboard's ↵ key starts a new line and the blue arrow sends.
// On a computer Enter sends, and Shift + Enter starts a new line.
const onPhone = () => window.matchMedia('(pointer: coarse)').matches
function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && editing.value) return stopEdit()
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !onPhone()) {
    e.preventDefault()
    submit()
  }
}

// ---- Showing messages ----

const allPictures = computed(() => messages.value.flatMap(m => m.image ? [m.image] : []))

// Puts messages into blocks: a new day gets a label, and pictures sent together become one album.
interface Block { key: number, day: string, mine: boolean, last: boolean, items: ChatMessage[] }
const blocks = computed(() => {
  const result: Block[] = []
  let before: ChatMessage | undefined
  for (const m of messages.value) {
    const newDay = !before || new Date(before.createdAt).toDateString() !== new Date(m.createdAt).toDateString()
    const block = result.at(-1)
    const follows = !newDay && before?.sender === m.sender && m.createdAt - before.createdAt < 60_000
    const onlyPicture = (x: ChatMessage) => !!x.image && !x.text
    if (block && follows && onlyPicture(before!) && onlyPicture(m)) {
      block.items.push(m)
    } else {
      if (block && follows) block.last = false
      result.push({ key: m.key ?? m.id, day: newDay ? formatDay(m.createdAt) : '', mine: m.sender === props.me, last: true, items: [m] })
    }
    before = m
  }
  return result
})

// Stay at the newest message, unless the person has scrolled up to read older ones.
const atBottom = ref(true)
const hasNew = ref(false)
let lastTop = 0

function onScroll() {
  const el = scroller.value
  if (!el) return
  const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  if (near) hasNew.value = false
  // Only moving up counts as leaving: the list also grows by itself while pictures load.
  if (near || el.scrollTop < lastTop) atBottom.value = near
  lastTop = el.scrollTop
}

function toBottom(smooth = false) {
  scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: smooth ? 'smooth' : 'instant' })
}

// Loading pictures, the typing box and the phone's keyboard all change the space there is.
let sizes: ResizeObserver | undefined
onMounted(() => {
  sizes = new ResizeObserver(() => { if (atBottom.value) toBottom() })
  sizes.observe(scroller.value!)
  sizes.observe(list.value!)
})
onBeforeUnmount(() => sizes?.disconnect())

watch(() => messages.value.length, async () => {
  const stay = atBottom.value
  await nextTick()
  if (stay) toBottom()
  else hasNew.value = true
})
</script>

<template>
  <div
    class="relative flex min-h-0 flex-1 flex-col"
    @dragover.prevent="dragging = true"
    @dragleave.self="dragging = false"
    @drop.prevent="onDrop"
  >
    <div ref="scroller" class="chat-backdrop flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5" @scroll.passive="onScroll">
      <p v-if="loading" class="py-10 text-center text-sm text-slate-500">Loading…</p>
      <div v-else-if="!messages.length" class="flex h-full flex-col items-center justify-center px-6 text-center">
        <slot name="empty" :send="quickSend">
          <div class="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-white text-blue-600 shadow-sm">
            <svg viewBox="0 0 24 24" class="h-8 w-8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
          </div>
          <p class="font-semibold text-slate-800">{{ emptyTitle ?? 'No messages yet' }}</p>
          <p class="mt-1 max-w-xs text-sm text-slate-500">{{ emptyText ?? 'Write the first one below.' }}</p>
        </slot>
      </div>

      <div ref="list">
        <template v-for="b in blocks" :key="b.key">
          <p v-if="b.day" class="my-4 text-center text-xs font-medium text-slate-500">{{ b.day }}</p>

          <div class="flex animate-arrive" :class="[b.mine ? 'justify-end' : 'justify-start', b.last ? 'mb-3' : 'mb-1']">
            <span v-if="!b.mine && otherPhoto" class="mr-2 w-7 shrink-0 self-end" aria-hidden="true">
              <img v-if="b.last" :src="otherPhoto" alt="" class="h-7 w-7 rounded-full bg-amber-100 object-cover">
            </span>
            <!-- Several pictures sent together -->
            <div v-if="b.items.length > 1" class="w-[80%] max-w-sm">
              <div class="grid gap-1 overflow-hidden rounded-[20px]" :class="b.items.length > 4 ? 'grid-cols-3' : 'grid-cols-2'">
                <div
                  v-for="m in b.items"
                  :key="m.id"
                  :id="`msg-${m.id}`"
                  class="group/pic relative aspect-square [-webkit-touch-callout:none]"
                  @pointerdown="pressDown($event, m)"
                  @pointermove="pressMove"
                  @pointerup="cancelPress"
                  @pointercancel="cancelPress"
                  @contextmenu.prevent="openMenu(m)"
                >
                  <button type="button" class="block h-full w-full" aria-label="Open picture" @click="openPicture(m)">
                    <img :src="m.image!" :data-pic="m.id" alt="Shared picture" draggable="false" class="h-full w-full bg-slate-200 object-cover" :class="picMenu?.m.id === m.id ? 'invisible' : ''">
                  </button>
                  <button
                    type="button"
                    class="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition group-hover/pic:opacity-100 focus:opacity-100 pointer-coarse:hidden"
                    aria-label="More options"
                    title="More"
                    @click="openMenu(m)"
                  >
                    <svg viewBox="0 0 24 24" class="h-4 w-4" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
                  </button>
                  <button
                    v-if="me === 'admin'"
                    type="button"
                    class="absolute bottom-1 right-1 rounded-full bg-black/55 px-2 py-1 text-[11px] text-white"
                    :aria-pressed="!!m.kept"
                    title="Kept pictures are never erased"
                    @click="keep(m)"
                  >
                    {{ m.kept ? '★ Kept' : '☆ Keep' }}
                  </button>
                  <span v-if="reactionList(m).length" class="absolute bottom-1 left-1 rounded-full bg-white/90 px-1.5 py-0.5 text-xs leading-none shadow">
                    {{ reactionList(m).join('') }}
                  </span>
                </div>
              </div>
              <p class="mt-1 px-1 text-[11px] text-slate-500" :class="b.mine ? 'text-right' : ''">
                {{ b.items.length }} pictures · {{ formatTime(b.items.at(-1)!.createdAt) }}
              </p>
            </div>

            <!-- One message -->
            <template v-else>
              <div
                v-for="m in b.items"
                :key="m.key ?? m.id"
                class="group flex max-w-[85%] items-center gap-1 sm:max-w-[70%]"
                :class="b.mine ? 'flex-row' : 'flex-row-reverse'"
              >
              <!-- ⋯ next to the message, on computers -->
              <button
                type="button"
                class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 opacity-0 transition hover:bg-slate-900/5 group-hover:opacity-100 focus:opacity-100 pointer-coarse:hidden"
                aria-label="More options"
                title="More"
                @click="openMenu(m)"
              >
                <svg viewBox="0 0 24 24" class="h-4 w-4" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
              </button>

              <!-- Unsent: a small note in its place, like Messenger -->
              <div
                v-if="m.unsent"
                class="min-w-0 rounded-[20px] border border-slate-300 px-3.5 py-2 text-sm italic text-slate-500 [-webkit-touch-callout:none] pointer-coarse:select-none"
                @pointerdown="pressDown($event, m)"
                @pointermove="pressMove"
                @pointerup="cancelPress"
                @pointercancel="cancelPress"
                @contextmenu.prevent="openMenu(m)"
              >
                {{ unsentNote(m) }}
              </div>

              <div v-else :id="`msg-${m.id}`" class="relative min-w-0 rounded-[20px]" :class="reactionList(m).length ? 'mb-3.5' : ''">
              <div
                class="min-w-0 overflow-hidden rounded-[20px] text-base leading-snug [-webkit-touch-callout:none] pointer-coarse:select-none"
                @pointerdown="pressDown($event, m)"
                @pointermove="pressMove"
                @pointerup="cancelPress"
                @pointercancel="cancelPress"
                @contextmenu.prevent="openMenu(m)"
                :class="[
                  b.mine ? 'bg-blue-600 text-white shadow-sm shadow-blue-900/15' : 'bg-white text-slate-800 shadow-sm shadow-slate-900/10',
                  b.last && (b.mine ? 'rounded-br-md' : 'rounded-bl-md'),
                  m.pending && 'opacity-70'
                ]"
              >
                <!-- Forwarded, or the message this one answers (tap to jump to it) -->
                <p v-if="m.forwarded" class="flex items-center gap-1 px-3.5 pt-2 text-[11px] italic" :class="b.mine ? 'text-blue-100' : 'text-slate-500'">
                  <svg viewBox="0 0 24 24" class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l6 6-6 6M21 11H9a6 6 0 0 0-6 6v2" /></svg>
                  Forwarded
                </p>
                <button
                  v-if="m.replyTo"
                  type="button"
                  class="mx-2 mt-2 flex w-[calc(100%-1rem)] min-w-40 items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-sm"
                  :class="b.mine ? 'bg-white/15 text-blue-50' : 'bg-slate-100 text-slate-600'"
                  @click="jumpTo(m.replyTo.id)"
                >
                  <span class="min-w-0 flex-1">
                    <span class="block text-[11px] font-semibold" :class="b.mine ? 'text-blue-100' : 'text-slate-500'">
                      {{ m.replyTo.sender === me ? 'You' : (otherName ?? 'Them') }}
                    </span>
                    <span class="block truncate" :class="m.replyTo.unsent ? 'italic' : ''">{{ quoteText(m.replyTo) }}</span>
                  </span>
                  <img v-if="m.replyTo.image && !m.replyTo.unsent" :src="m.replyTo.image" alt="" class="h-9 w-9 shrink-0 rounded-md object-cover">
                </button>
                <button v-if="m.image" type="button" class="block w-full" :class="m.replyTo || m.forwarded ? 'mt-2' : ''" aria-label="Open picture" @click="openPicture(m)">
                  <img :src="m.image" :data-pic="m.id" alt="Shared picture" draggable="false" class="max-h-80 min-h-24 w-full min-w-40 object-cover" :class="picMenu?.m.id === m.id ? 'invisible' : ''">
                </button>
                <!-- A video: its still with ▶ and its length; while it goes up, a ring that fills -->
                <button
                  v-if="hasVideo(m)"
                  type="button"
                  class="relative block max-w-full overflow-hidden bg-slate-800"
                  :class="m.replyTo || m.forwarded ? 'mt-2' : ''"
                  :style="videoShape(m)"
                  :aria-label="m.pending ? 'Video sending' : 'Play video'"
                  @click="openVideo(m)"
                >
                  <img v-if="m.videoPoster" :src="m.videoPoster" alt="" draggable="false" class="absolute inset-0 h-full w-full object-cover" :class="m.pending ? 'brightness-60' : ''">
                  <!-- No still (the phone that sent it couldn't make one): the video shows its own first moment -->
                  <video v-else-if="m.video" :src="`${m.video}#t=0.1`" muted playsinline preload="metadata" class="pointer-events-none absolute inset-0 h-full w-full object-cover" aria-hidden="true" />
                  <template v-if="m.pending">
                    <svg viewBox="0 0 56 56" class="absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2" aria-hidden="true">
                      <circle cx="28" cy="28" r="24" fill="rgb(0 0 0 / 0.35)" stroke="rgb(255 255 255 / 0.3)" stroke-width="4" />
                      <circle cx="28" cy="28" r="24" fill="none" stroke="white" stroke-width="4" stroke-linecap="round" stroke-dasharray="150.8" :stroke-dashoffset="150.8 * (1 - (m.progress ?? 0) / 100)" transform="rotate(-90 28 28)" class="transition-[stroke-dashoffset] duration-300" />
                    </svg>
                    <span class="absolute inset-x-0 top-[calc(50%+2.25rem)] text-center text-xs font-medium text-white" role="status">Sending… {{ m.progress ?? 0 }}%</span>
                  </template>
                  <span v-else class="absolute left-1/2 top-1/2 flex h-13 w-13 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[1.5px] border-white/70 bg-black/50 backdrop-blur-sm">
                    <svg viewBox="0 0 24 24" class="ml-0.5 h-5 w-5" fill="white" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
                  </span>
                  <span v-if="m.videoMs" class="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] text-white">
                    <svg viewBox="0 0 24 24" class="h-3 w-3" fill="white" aria-hidden="true"><path d="M3 7h12v10H3zM15 10l6-3v10l-6-3z" /></svg>
                    {{ voiceTime(m.videoMs) }}
                  </span>
                </button>
                <div class="px-3.5 py-2">
                  <VoiceNote v-if="m.audio" :src="m.audio" :ms="m.audioMs ?? 0" :wave="m.wave" :mine="b.mine" class="pt-0.5" />
                  <p v-if="m.text" class="whitespace-pre-wrap [overflow-wrap:anywhere]">
                    <template v-for="(part, i) in splitLinks(m.text)" :key="i">
                      <a
                        v-if="part.href"
                        :href="part.href"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="underline underline-offset-2"
                        :class="b.mine ? 'text-white' : 'text-blue-700'"
                        @click="openLink"
                      >{{ part.text }}</a>
                      <template v-else>{{ part.text }}</template>
                    </template>
                  </p>
                  <p class="mt-0.5 text-right text-[11px]" :class="b.mine ? 'text-blue-100' : 'text-slate-500'">
                    <button
                      v-if="me === 'admin'"
                      type="button"
                      class="mr-2 py-1 hover:underline"
                      :class="m.kept ? 'font-semibold' : ''"
                      :aria-pressed="!!m.kept"
                      :title="m.audio ? 'Kept voice messages are never erased' : hasVideo(m) ? 'Kept videos are never erased' : 'Kept pictures are never erased'"
                      @click="keep(m)"
                    >
                      {{ m.kept ? '★ Kept' : '☆ Keep' }}
                    </button>
                    <span v-if="m.edited" class="mr-1.5 italic">Edited</span>{{ formatTime(m.createdAt) }}
                  </p>
                </div>
              </div>
              <!-- Reactions, under the corner of the bubble like Messenger -->
              <button
                v-if="reactionList(m).length"
                type="button"
                class="absolute -bottom-3.5 flex h-6 items-center gap-0.5 rounded-full bg-white px-1.5 text-sm leading-none shadow ring-1 ring-slate-200"
                :class="b.mine ? 'left-2' : 'right-2'"
                :aria-label="`Reactions: ${reactionList(m).join(' ')}`"
                @click="openMenu(m)"
              >
                <span v-for="(e, i) in reactionList(m)" :key="i">{{ e }}</span>
              </button>
              </div>
              </div>
            </template>
          </div>
        </template>
        <p v-if="status" class="-mt-2 mb-2 px-1 text-right text-[11px] font-medium" :class="status === 'Seen' ? 'text-blue-700' : 'text-slate-500'" aria-live="polite">
          {{ { Seen: 'Seen', Delivered: 'Delivered ✓✓', Sent: 'Sent ✓', Sending: 'Sending…' }[status] }}
        </p>
        <!-- The other side is typing, like Messenger -->
        <div v-if="otherTyping" class="mb-3 flex animate-arrive justify-start" role="status" aria-label="Typing">
          <img v-if="otherPhoto" :src="otherPhoto" alt="" class="mr-2 h-7 w-7 shrink-0 self-end rounded-full bg-amber-100 object-cover">
          <div class="flex items-center gap-1 rounded-[20px] rounded-bl-md bg-white px-4 py-3.5 shadow-sm shadow-slate-900/10">
            <span v-for="i in 3" :key="i" class="typing-dot h-2 w-2 rounded-full bg-slate-400" :style="{ animationDelay: `${(i - 1) * 0.15}s` }" />
          </div>
        </div>
        <div v-if="waiting" class="mx-auto mb-3 max-w-xs animate-arrive rounded-2xl bg-white px-4 py-3 text-center shadow-sm shadow-slate-900/10" role="status">
          <p class="text-sm font-semibold text-slate-800">{{ otherName ?? 'They' }} will reply soon</p>
          <p class="mt-0.5 text-sm text-slate-500">Your message is saved. You can close the app: you’ll get a notification when {{ otherName ? 'she' : 'they' }} answers.</p>
        </div>
      </div>
    </div>

    <form
      class="relative border-t border-slate-200/80 bg-white px-3 pt-3"
      :class="bottomInset === false ? 'pb-3' : 'pb-[max(0.75rem,env(safe-area-inset-bottom))]'"
      @submit.prevent="submit"
    >
      <!-- One-tap answers, like Messenger's suggestions -->
      <div v-if="showQuickReplies" class="-mx-3 mb-2 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none]">
        <button
          v-for="q in quickReplies"
          :key="q"
          type="button"
          class="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-sm font-medium text-blue-700 transition hover:bg-blue-100 active:scale-95"
          @click="quickSend(q)"
        >
          {{ q }}
        </button>
      </div>
      <button
        v-if="hasNew"
        type="button"
        class="absolute -top-12 left-1/2 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-lg"
        @click="toBottom(true)"
      >
        New message ↓
      </button>

      <!-- Editing a message: a bar above the typing box, like Replying -->
      <div v-if="editing" class="mb-2 flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-2">
        <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-blue-700" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
        <div class="min-w-0 flex-1">
          <p class="text-xs font-semibold text-slate-700">Editing message</p>
          <p class="truncate text-sm text-slate-500">{{ editing.text }}</p>
        </div>
        <button type="button" class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200" aria-label="Cancel editing" @click="stopEdit">✕</button>
      </div>

      <!-- Replying to a message: like Messenger, a bar above the typing box -->
      <div v-if="replyingTo" class="mb-2 flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-2">
        <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-blue-600" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5 3 11l6 6M3 11h12a6 6 0 0 1 6 6v2" /></svg>
        <div class="min-w-0 flex-1">
          <p class="text-xs font-semibold text-slate-700">Replying to {{ whoWrote(replyingTo.sender) }}</p>
          <p class="truncate text-sm text-slate-500">{{ quoteText(replyingTo) }}</p>
        </div>
        <img v-if="replyingTo.image ?? replyingTo.videoPoster" :src="(replyingTo.image ?? replyingTo.videoPoster)!" alt="" class="h-10 w-10 shrink-0 rounded-lg object-cover">
        <button type="button" class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200" aria-label="Cancel reply" @click="replyingTo = null">✕</button>
      </div>

      <div v-if="pictures.length" class="mb-2 flex gap-3 overflow-x-auto pb-1 pr-2 pt-2">
        <div v-for="(p, i) in pictures" :key="p.preview || p.file.name + i" class="relative shrink-0">
          <img v-if="p.preview" :src="p.preview" :alt="p.video ? 'Video to send' : 'Picture to send'" class="h-20 w-20 rounded-2xl bg-slate-100 object-cover" :class="sending ? 'opacity-60' : ''">
          <div v-else class="flex h-20 w-20 items-center justify-center rounded-2xl bg-slate-800 text-white" :class="sending ? 'opacity-60' : ''" role="img" aria-label="Video to send">
            <svg viewBox="0 0 24 24" class="h-7 w-7" fill="white" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
          </div>
          <span v-if="p.video" class="absolute bottom-1 right-1 flex items-center gap-0.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
            <svg viewBox="0 0 24 24" class="h-2.5 w-2.5" fill="white" aria-hidden="true"><path d="M3 7h12v10H3zM15 10l6-3v10l-6-3z" /></svg>
            {{ voiceTime(p.video.ms) }}
          </span>
          <button
            v-if="!sending"
            type="button"
            class="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs text-white ring-2 ring-white"
            :aria-label="p.video ? 'Remove video' : 'Remove picture'"
            @click="removePicture(i)"
          >
            ✕
          </button>
        </div>
      </div>
      <p v-if="progress" class="mb-2 text-sm text-slate-500" role="status">{{ progress }}</p>
      <p v-if="toast" class="absolute -top-12 left-1/2 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-lg" role="status">{{ toast }}</p>
      <p v-if="error" class="mb-2 text-sm text-red-600" role="alert">{{ error }}</p>
      <!-- A video over 50 MB: a friendly card that goes away by itself -->
      <div v-if="videoWarning" class="absolute inset-x-4 bottom-full mb-3 flex items-start gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-white shadow-lg" role="alert">
        <p class="min-w-0 flex-1 text-sm leading-snug">
          <span class="mb-0.5 block font-semibold">This video is too long to send</span>
          {{ videoWarning }}
        </p>
        <button type="button" class="-mr-1 shrink-0 rounded-full p-1 text-white/70 hover:text-white" aria-label="Close" @click="videoWarning = ''">✕</button>
      </div>

      <!-- Recording a voice message -->
      <div v-if="voice.recording.value" class="flex items-center gap-2" role="status" aria-label="Recording a voice message">
        <button
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-red-50 hover:text-red-600 active:scale-95"
          aria-label="Delete recording"
          title="Delete recording"
          @click="voice.cancel()"
        >
          <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
        </button>
        <div class="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-3xl bg-blue-600 px-4 text-white">
          <span class="relative flex h-2.5 w-2.5 shrink-0">
            <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-300 opacity-75" />
            <span class="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-400" />
          </span>
          <span class="w-10 shrink-0 text-sm font-semibold tabular-nums" :class="nearLimit ? 'text-amber-200' : ''">{{ voiceTime(voice.elapsed.value) }}</span>
          <div class="flex h-7 min-w-0 flex-1 items-center justify-end gap-[3px] overflow-hidden">
            <span
              v-for="(level, i) in voice.live.value"
              :key="i"
              class="w-[3px] shrink-0 rounded-full bg-white/85"
              :style="{ height: `${Math.max(12, level * 100)}%` }"
            />
          </div>
          <span v-if="nearLimit" class="hidden shrink-0 text-xs text-blue-100 sm:inline">{{ voiceTime(VOICE_LIMIT - voice.elapsed.value) }} left</span>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white transition hover:bg-blue-700 active:scale-95"
          aria-label="Send voice message"
          title="Send voice message"
          @click="sendRecording"
        >
          <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
        </button>
      </div>

      <div v-else class="flex items-end gap-2">
        <input ref="fileInput" type="file" multiple accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/quicktime,video/webm,video/*" class="hidden" @change="onPick">
        <button
          type="button"
          :disabled="sending"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700 transition hover:bg-blue-100 active:scale-95 disabled:opacity-50"
          aria-label="Add pictures or videos"
          title="Add pictures or videos"
          @click="fileInput?.click()"
        >
          <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <circle cx="9" cy="10" r="2" />
            <path d="m21 16-5-5-9 9" />
          </svg>
        </button>
        <button
          v-if="me === 'admin'"
          type="button"
          :disabled="sending"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700 transition hover:bg-blue-100 active:scale-95 disabled:opacity-50"
          aria-label="Add from Materials"
          title="Add from Materials"
          @click="materialsOpen = true"
        >
          <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
          </svg>
        </button>
        <textarea
          ref="textBox"
          v-model="text"
          rows="1"
          aria-label="Message"
          placeholder="Type a message…"
          class="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-3xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base leading-snug outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100"
          @keydown="onKeydown"
          @paste="addPictures($event.clipboardData?.files ?? [])"
        />
        <!-- Nothing typed: the mic, like Messenger. Something typed: send. -->
        <button
          v-if="!editing && !sending && !text.trim() && !pictures.length"
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white transition hover:bg-blue-700 active:scale-95"
          aria-label="Record a voice message"
          title="Record a voice message"
          @click="startRecording"
        >
          <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
        </button>
        <button
          v-else
          type="submit"
          :disabled="sending || (!text.trim() && !pictures.length)"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white transition hover:bg-blue-700 active:scale-95 disabled:bg-slate-300"
          :aria-label="editing ? 'Save edit' : 'Send'"
        >
          <svg v-if="editing" viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
          <svg v-else-if="sending" viewBox="0 0 24 24" class="h-5 w-5 animate-spin" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 3a9 9 0 1 1-9 9" /></svg>
          <svg v-else viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
        </button>
      </div>
    </form>

    <div v-if="dragging" class="pointer-events-none absolute inset-3 flex items-center justify-center rounded-3xl border-2 border-dashed border-blue-500 bg-blue-50/95 font-semibold text-blue-700">
      Drop pictures or videos here
    </div>

    <PictureViewer
      ref="viewer"
      :pictures="allPictures"
      :chat="me === 'admin'"
      :info="pictureInfo"
      @action="onViewerAction"
    />

    <VideoPlayer
      v-if="watching"
      :key="watching.id"
      :message="watching"
      :from="watching.sender === me ? 'You' : (otherName ?? 'Them')"
      :me="me"
      :can-forward="me === 'admin' || canShare"
      :video-days="eraseDays?.videos ?? 0"
      @action="onVideoAction"
      @close="watchingId = null"
    />

    <!-- Admin: pick a saved picture from Materials -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0 [&>div]:translate-y-6"
        leave-active-class="transition duration-150 ease-in"
        leave-to-class="opacity-0 [&>div]:translate-y-6"
      >
      <div
        v-if="materialsOpen"
        class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="materials-title"
        @click.self="materialsOpen = false"
        @keydown.esc="materialsOpen = false"
      >
        <div class="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 transition duration-200 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl">
          <div class="mb-2 flex items-center justify-between">
            <h2 id="materials-title" class="text-lg font-semibold text-slate-900">Materials</h2>
            <button type="button" class="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Close" @click="materialsOpen = false">✕</button>
          </div>
          <MaterialsSection pick @pick="addMaterial" />
        </div>
      </div>
      </Transition>
    </Teleport>

    <!-- What to do with a message -->
    <Teleport to="body">
      <PictureMenu
        v-if="picMenu"
        :key="picMenu.m.id"
        :message="picMenu.m"
        :source="picMenu.el"
        :me="me"
        :other-name="otherName"
        @action="onPictureAction"
        @closed="picMenu = null"
      />
      <div
        v-if="menuFor"
        class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Message options"
        @click.self="menuFor = null"
      >
        <div class="w-full max-w-sm overflow-hidden rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl sm:rounded-3xl">
          <p class="truncate border-b border-slate-100 px-5 py-3 text-center text-sm text-slate-500">
            {{ menuFor.unsent ? unsentNote(menuFor) : menuFor.audio ? '🎤 Voice message' : menuFor.text || (hasVideo(menuFor) ? '🎥 Video' : '📷 Photo') }}
          </p>
          <!-- Quick reactions; the one you chose is circled, tap it again to take it off -->
          <div v-if="!menuFor.unsent" class="flex justify-around border-b border-slate-100 px-3 py-2.5" role="group" aria-label="React">
            <button
              v-for="e in REACTIONS"
              :key="e"
              type="button"
              class="flex h-11 w-11 items-center justify-center rounded-full text-[26px] leading-none transition active:scale-90"
              :class="myReaction(menuFor) === e ? 'bg-blue-100 ring-2 ring-blue-500' : 'hover:bg-slate-100'"
              :aria-label="`React ${e}`"
              :aria-pressed="myReaction(menuFor) === e"
              @click="reactWith(e)"
            >
              {{ e }}
            </button>
          </div>
          <button v-if="canEdit(menuFor)" type="button" class="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-slate-50" @click="startEdit">
            <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-slate-600" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
            <span class="font-medium text-slate-800">Edit</span>
          </button>
          <button v-if="!menuFor.unsent" type="button" class="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-slate-50" @click="startReply">
            <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-slate-600" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5 3 11l6 6M3 11h12a6 6 0 0 1 6 6v2" /></svg>
            <span class="font-medium text-slate-800">Reply</span>
          </button>
          <button v-if="!menuFor.unsent && (me === 'admin' || canShare)" type="button" class="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-slate-50" @click="startForward">
            <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-slate-600" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l6 6-6 6M21 11H9a6 6 0 0 0-6 6v2" /></svg>
            <span class="font-medium text-slate-800">Forward</span>
          </button>
          <button v-if="menuFor.text && !menuFor.unsent" type="button" class="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-slate-50" @click="copyText">
            <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-slate-600" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
            <span class="font-medium text-slate-800">Copy</span>
          </button>
          <button v-if="(menuFor.image || menuFor.video) && !menuFor.unsent" type="button" class="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-slate-50" @click="saveChosen">
            <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-slate-600" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
            <span class="font-medium text-slate-800">{{ menuFor.video ? 'Save video' : 'Save picture' }}</span>
          </button>
          <button v-if="menuFor.sender === me && !menuFor.unsent" type="button" class="flex w-full items-start gap-3 px-5 py-3.5 text-left hover:bg-red-50" @click="deleteChosen(true)">
            <svg viewBox="0 0 24 24" class="mt-0.5 h-5 w-5 shrink-0 text-red-600" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
            <span>
              <span class="block font-medium text-red-600">Delete for everyone</span>
              <span class="block text-xs text-slate-500">Removed for you and {{ otherName ?? 'them' }}. They may have seen it already.</span>
            </span>
          </button>
          <button type="button" class="flex w-full items-start gap-3 px-5 py-3.5 text-left hover:bg-slate-50" @click="deleteChosen(false)">
            <svg viewBox="0 0 24 24" class="mt-0.5 h-5 w-5 shrink-0 text-slate-600" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
            <span>
              <span class="block font-medium text-slate-800">Delete for me</span>
              <span class="block text-xs text-slate-500">Removed only from your chat. {{ menuFor.unsent ? '' : `${otherName ?? 'They'} can still see it.` }}</span>
            </span>
          </button>
          <button type="button" class="w-full border-t border-slate-100 px-5 py-3.5 font-medium text-slate-600 hover:bg-slate-50" @click="menuFor = null">Cancel</button>
        </div>
      </div>

      <!-- Admin: forward a message to other people, like Messenger's Send buttons -->
      <div
        v-if="forwarding"
        class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Forward"
        @click.self="forwarding = null"
      >
        <div class="flex max-h-[80dvh] w-full max-w-sm flex-col overflow-hidden rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl sm:rounded-3xl">
          <div class="flex items-center border-b border-slate-100 px-5 py-3">
            <p class="flex-1 font-semibold text-slate-800">Forward</p>
            <button type="button" class="rounded-full px-3 py-1.5 text-sm font-medium text-blue-600 hover:bg-blue-50" @click="forwarding = null">Done</button>
          </div>
          <div class="px-4 pt-3">
            <input v-model="peopleSearch" type="search" placeholder="Search people…" aria-label="Search people" class="w-full rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-base outline-none focus:border-blue-400 focus:bg-white">
          </div>
          <ul class="flex-1 overflow-y-auto px-2 py-2">
            <li v-for="p in shownPeople" :key="p.userId" class="flex items-center gap-3 rounded-2xl px-3 py-2">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">{{ initials(p.name) }}</span>
              <span class="min-w-0 flex-1 truncate font-medium text-slate-800">{{ p.name }}</span>
              <button
                type="button"
                class="rounded-full px-4 py-1.5 text-sm font-semibold transition"
                :class="forwardedTo.includes(p.userId) ? 'bg-slate-100 text-slate-500' : 'bg-blue-600 text-white hover:bg-blue-700'"
                :disabled="forwardedTo.includes(p.userId)"
                @click="forwardTo(p)"
              >
                {{ forwardedTo.includes(p.userId) ? 'Sent' : 'Send' }}
              </button>
            </li>
            <li v-if="!shownPeople.length" class="px-3 py-6 text-center text-sm text-slate-500">No one else to send it to.</li>
          </ul>
        </div>
      </div>
    </Teleport>
  </div>
</template>
