<script setup lang="ts">
// The message list + the typing box. Used by both the visitor page and the admin inbox.
import type { ChatMessage } from '#shared/types/chat'

const props = defineProps<{
  url: string | null // API address of this conversation
  me: 'user' | 'admin' // whose messages go on the right
  emptyTitle?: string
  emptyText?: string
}>()

const { messages, loading, seenUpTo, deliveredUpTo, otherTyping, typing, send, toggleKeep } = useChat(() => props.url)

// Like WhatsApp: under your last message, "Sent", then "Delivered" once it reaches their phone, then "Seen".
const status = computed(() => {
  const last = messages.value.at(-1)
  if (!last || last.sender !== props.me) return ''
  if (last.id <= seenUpTo.value) return 'Seen'
  return last.id <= deliveredUpTo.value ? 'Delivered' : 'Sent'
})

const text = ref('')
// "typing…" for the other side: on while there's text in the box, off when it's cleared or the page closes.
watch(text, t => typing(!!t.trim()))
onBeforeUnmount(() => typing(false))
const pictures = ref<{ file: File, preview: string }[]>([])
const sending = ref(false)
const progress = ref('')
const error = ref('')
const dragging = ref(false)
const fileInput = ref<HTMLInputElement>()
const scroller = ref<HTMLElement>()
const list = ref<HTMLElement>()
const viewer = ref<{ open: (picture: string) => void }>()

// ---- Choosing pictures ----

function addPictures(files: Iterable<File>) {
  for (const file of files) {
    if (file.type.startsWith('image/')) pictures.value.push({ file, preview: URL.createObjectURL(file) })
  }
}

function removePicture(i: number) {
  const [gone] = pictures.value.splice(i, 1)
  if (gone) URL.revokeObjectURL(gone.preview)
}

function onPick(e: Event) {
  const input = e.target as HTMLInputElement
  addPictures(input.files ?? [])
  input.value = '' // so the same picture can be picked again
}

function onDrop(e: DragEvent) {
  dragging.value = false
  addPictures(e.dataTransfer?.files ?? [])
}

onBeforeUnmount(() => pictures.value.forEach(p => URL.revokeObjectURL(p.preview)))

// ---- Sending ----

// Pictures go one after another, so if the internet drops, only the unsent ones stay in the box.
async function submit() {
  const words = text.value.trim()
  if (sending.value || (!words && !pictures.value.length)) return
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
      await send(caption, pictures.value[0]!.file)
      if (caption) wordsSent = true
      removePicture(0)
    }
    if (!wordsSent) await send(words, null)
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

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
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
      result.push({ key: m.id, day: newDay ? formatDay(m.createdAt) : '', mine: m.sender === props.me, last: true, items: [m] })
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
        <div class="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-white text-blue-600 shadow-sm">
          <svg viewBox="0 0 24 24" class="h-8 w-8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
        </div>
        <p class="font-semibold text-slate-800">{{ emptyTitle ?? 'No messages yet' }}</p>
        <p class="mt-1 max-w-xs text-sm text-slate-500">{{ emptyText ?? 'Write the first one below.' }}</p>
      </div>

      <div ref="list">
        <template v-for="b in blocks" :key="b.key">
          <p v-if="b.day" class="my-4 text-center text-xs font-medium text-slate-500">{{ b.day }}</p>

          <div class="flex animate-arrive" :class="[b.mine ? 'justify-end' : 'justify-start', b.last ? 'mb-3' : 'mb-1']">
            <!-- Several pictures sent together -->
            <div v-if="b.items.length > 1" class="w-[80%] max-w-sm">
              <div class="grid gap-1 overflow-hidden rounded-[20px]" :class="b.items.length > 4 ? 'grid-cols-3' : 'grid-cols-2'">
                <div v-for="m in b.items" :key="m.id" class="relative aspect-square">
                  <button type="button" class="block h-full w-full" aria-label="Open picture" @click="viewer?.open(m.image!)">
                    <img :src="m.image!" alt="Shared picture" class="h-full w-full bg-slate-200 object-cover">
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
                :key="m.id"
                class="max-w-[80%] overflow-hidden rounded-[20px] text-base leading-snug sm:max-w-[65%]"
                :class="[
                  b.mine ? 'bg-blue-600 text-white shadow-sm shadow-blue-900/15' : 'bg-white text-slate-800 shadow-sm shadow-slate-900/10',
                  b.last && (b.mine ? 'rounded-br-md' : 'rounded-bl-md')
                ]"
              >
                <button v-if="m.image" type="button" class="block w-full" aria-label="Open picture" @click="viewer?.open(m.image)">
                  <img :src="m.image" alt="Shared picture" class="max-h-80 min-h-24 w-full min-w-40 object-cover">
                </button>
                <div class="px-3.5 py-2">
                  <p v-if="m.text" class="whitespace-pre-wrap [overflow-wrap:anywhere]">{{ m.text }}</p>
                  <p class="mt-0.5 text-right text-[11px]" :class="b.mine ? 'text-blue-100' : 'text-slate-500'">
                    <button
                      v-if="me === 'admin'"
                      type="button"
                      class="mr-2 py-1 hover:underline"
                      :class="m.kept ? 'font-semibold' : ''"
                      :aria-pressed="!!m.kept"
                      title="Kept pictures are never erased"
                      @click="keep(m)"
                    >
                      {{ m.kept ? '★ Kept' : '☆ Keep' }}
                    </button>
                    {{ formatTime(m.createdAt) }}
                  </p>
                </div>
              </div>
            </template>
          </div>
        </template>
        <p v-if="status" class="-mt-2 mb-2 px-1 text-right text-[11px] font-medium" :class="status === 'Seen' ? 'text-blue-700' : 'text-slate-500'" aria-live="polite">
          {{ { Seen: 'Seen', Delivered: 'Delivered ✓✓', Sent: 'Sent ✓' }[status] }}
        </p>
        <!-- The other side is typing, like Messenger -->
        <div v-if="otherTyping" class="mb-3 flex animate-arrive justify-start" role="status" aria-label="Typing">
          <div class="flex items-center gap-1 rounded-[20px] rounded-bl-md bg-white px-4 py-3.5 shadow-sm shadow-slate-900/10">
            <span v-for="i in 3" :key="i" class="typing-dot h-2 w-2 rounded-full bg-slate-400" :style="{ animationDelay: `${(i - 1) * 0.15}s` }" />
          </div>
        </div>
      </div>
    </div>

    <form class="relative border-t border-slate-200/80 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3" @submit.prevent="submit">
      <button
        v-if="hasNew"
        type="button"
        class="absolute -top-12 left-1/2 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-lg"
        @click="toBottom(true)"
      >
        New message ↓
      </button>

      <div v-if="pictures.length" class="mb-2 flex gap-3 overflow-x-auto pb-1 pr-2 pt-2">
        <div v-for="(p, i) in pictures" :key="p.preview" class="relative shrink-0">
          <img :src="p.preview" alt="Picture to send" class="h-20 w-20 rounded-2xl bg-slate-100 object-cover" :class="sending ? 'opacity-60' : ''">
          <button
            v-if="!sending"
            type="button"
            class="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs text-white ring-2 ring-white"
            aria-label="Remove picture"
            @click="removePicture(i)"
          >
            ✕
          </button>
        </div>
      </div>
      <p v-if="progress" class="mb-2 text-sm text-slate-500" role="status">{{ progress }}</p>
      <p v-if="error" class="mb-2 text-sm text-red-600" role="alert">{{ error }}</p>

      <div class="flex items-end gap-2">
        <input ref="fileInput" type="file" multiple accept="image/jpeg,image/png,image/gif,image/webp" class="hidden" @change="onPick">
        <button
          type="button"
          :disabled="sending"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700 transition hover:bg-blue-100 active:scale-95 disabled:opacity-50"
          aria-label="Add pictures"
          title="Add pictures"
          @click="fileInput?.click()"
        >
          <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <circle cx="9" cy="10" r="2" />
            <path d="m21 16-5-5-9 9" />
          </svg>
        </button>
        <textarea
          v-model="text"
          rows="1"
          aria-label="Message"
          placeholder="Type a message…"
          class="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-3xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base leading-snug outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100"
          @keydown="onKeydown"
          @paste="addPictures($event.clipboardData?.files ?? [])"
        />
        <button
          type="submit"
          :disabled="sending || (!text.trim() && !pictures.length)"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white transition hover:bg-blue-700 active:scale-95 disabled:bg-slate-300"
          aria-label="Send"
        >
          <svg v-if="sending" viewBox="0 0 24 24" class="h-5 w-5 animate-spin" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 3a9 9 0 1 1-9 9" /></svg>
          <svg v-else viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
        </button>
      </div>
    </form>

    <div v-if="dragging" class="pointer-events-none absolute inset-3 flex items-center justify-center rounded-3xl border-2 border-dashed border-blue-500 bg-blue-50/95 font-semibold text-blue-700">
      Drop pictures here
    </div>

    <PictureViewer ref="viewer" :pictures="allPictures" />
  </div>
</template>
