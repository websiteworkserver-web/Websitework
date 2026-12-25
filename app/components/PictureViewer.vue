<script setup lang="ts">
// Full-screen pictures: swipe or use the arrow keys to move, Esc or ✕ to close.
// In the admin chat (chat mode) it looks like Messenger: ✕ on the left; Forward, Save and ⋮ on the right;
// and a bar at the bottom to react, reply to the picture, or send a 👍.
import { REACTIONS } from '#shared/types/chat'

export type ViewerAction =
  | { kind: 'react', picture: string, emoji: string }
  | { kind: 'reply', picture: string, text: string }
  | { kind: 'forward' | 'keep' | 'delete-me' | 'delete-everyone', picture: string }

const props = defineProps<{
  pictures: string[]
  chat?: boolean // the admin chat's Messenger-style bars
  info?: (picture: string) => { mine: boolean, kept: boolean, reaction?: string | null } | undefined
}>()
const emit = defineEmits<{ action: [ViewerAction] }>()

const dialog = ref<HTMLDialogElement>()
const strip = ref<HTMLElement>()
const isOpen = ref(false)
const shown = ref<string[]>([]) // fixed while open, so a new message can't move the picture you're looking at
const index = ref(0)

async function open(picture: string) {
  shown.value = [...props.pictures]
  index.value = Math.max(0, shown.value.indexOf(picture))
  reply.value = ''
  emojisOpen.value = false
  menuOpen.value = false
  isOpen.value = true
  await nextTick()
  dialog.value?.showModal()
  strip.value?.scrollTo({ left: index.value * strip.value.clientWidth, behavior: 'instant' })
}

function close() {
  dialog.value?.close()
}

function go(step: number) {
  const to = index.value + step
  if (!strip.value || to < 0 || to >= shown.value.length) return
  strip.value.scrollTo({ left: to * strip.value.clientWidth, behavior: 'smooth' })
}

function onScroll() {
  if (strip.value?.clientWidth) index.value = Math.round(strip.value.scrollLeft / strip.value.clientWidth)
}

// Turning the phone changes the width: stay on the same picture.
function onResize() {
  if (isOpen.value) strip.value?.scrollTo({ left: index.value * strip.value.clientWidth, behavior: 'instant' })
}
onMounted(() => window.addEventListener('resize', onResize))
onBeforeUnmount(() => window.removeEventListener('resize', onResize))

const current = computed(() => shown.value[index.value])
const about = computed(() => current.value ? props.info?.(current.value) : undefined)

// Save: the phone's share sheet (Save image / Save to Photos), or a download on computers.
const { savePicture } = useSavePicture()
const saving = ref(false)
const saved = ref(false)
async function save() {
  const picture = current.value
  if (!picture || saving.value) return
  saving.value = true
  try {
    if (await savePicture(picture) !== 'cancelled') {
      saved.value = true
      flash('Saved')
      setTimeout(() => { saved.value = false }, 1800)
    }
  } finally {
    saving.value = false
  }
}

// ---- Chat mode ----

const reply = ref('')
const emojisOpen = ref(false)
const menuOpen = ref(false)
const toast = ref('')
let toastTimer: ReturnType<typeof setTimeout> | undefined
function flash(words: string) {
  toast.value = words
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.value = '' }, 1600)
}

function act(kind: 'forward' | 'keep' | 'delete-me' | 'delete-everyone') {
  const picture = current.value
  if (!picture) return
  menuOpen.value = false
  // Forward and Delete show on the chat underneath, so the picture closes first.
  if (kind !== 'keep') close()
  else flash(about.value?.kept ? 'No longer kept' : 'Kept — never erased')
  emit('action', { kind, picture })
}

function reactWith(emoji: string) {
  const picture = current.value
  if (!picture) return
  emojisOpen.value = false
  flash(about.value?.reaction === emoji ? 'Reaction removed' : `Reacted ${emoji}`)
  emit('action', { kind: 'react', picture, emoji })
}

function sendReply(text = reply.value.trim()) {
  const picture = current.value
  if (!picture || !text) return
  reply.value = ''
  flash('Sent')
  emit('action', { kind: 'reply', picture, text })
}

defineExpose({ open })
</script>

<template>
  <dialog
    ref="dialog"
    aria-label="Pictures"
    class="m-0 h-dvh max-h-none w-screen max-w-none text-white backdrop:bg-black"
    :class="chat ? 'bg-black' : 'bg-slate-950'"
    @close="isOpen = false"
    @keydown.left="(e: KeyboardEvent) => (e.target as HTMLElement).tagName !== 'INPUT' && go(-1)"
    @keydown.right="(e: KeyboardEvent) => (e.target as HTMLElement).tagName !== 'INPUT' && go(1)"
  >
    <template v-if="isOpen">
      <div ref="strip" class="flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden [scrollbar-width:none]" @scroll.passive="onScroll">
        <div
          v-for="p in shown"
          :key="p"
          class="flex h-full w-full shrink-0 snap-center snap-always items-center justify-center"
          :class="chat ? 'px-3 pb-24 pt-20' : ''"
          @click.self="chat ? (emojisOpen = menuOpen = false) : close()"
        >
          <img :src="p" alt="Shared picture" loading="lazy" class="max-h-full max-w-full object-contain" :class="chat ? 'rounded-2xl' : ''">
        </div>
      </div>

      <!-- Admin chat: like Messenger -->
      <template v-if="chat">
        <div class="absolute inset-x-0 top-0 flex items-center gap-1 px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-[#4b7bff]">
          <button type="button" class="flex h-12 w-12 items-center justify-center rounded-full hover:bg-white/10" aria-label="Close" @click="close">
            <svg viewBox="0 0 24 24" class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
          <p v-if="shown.length > 1" class="flex-1 text-center text-sm tabular-nums text-white/60">{{ index + 1 }} of {{ shown.length }}</p>
          <span v-else class="flex-1" />
          <button type="button" class="flex h-12 w-12 items-center justify-center rounded-full hover:bg-white/10" aria-label="Forward" title="Forward" @click="act('forward')">
            <svg viewBox="0 0 24 24" class="h-7 w-7" fill="currentColor" aria-hidden="true"><path d="M14 9V5l7 7-7 7v-4.1c-5 0-8.5 1.6-11 5.1 1-5 4-10 11-11z" /></svg>
          </button>
          <button type="button" :disabled="saving" class="flex h-12 w-12 items-center justify-center rounded-full hover:bg-white/10" :aria-label="saving ? 'Saving' : 'Save image'" title="Save image" @click="save">
            <svg viewBox="0 0 24 24" class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
          </button>
          <button type="button" class="flex h-12 w-12 items-center justify-center rounded-full hover:bg-white/10" aria-label="More" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen; emojisOpen = false">
            <svg viewBox="0 0 24 24" class="h-7 w-7" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
          </button>
        </div>

        <!-- ⋮ menu -->
        <Transition enter-from-class="opacity-0 scale-95" leave-to-class="opacity-0 scale-95">
          <div v-if="menuOpen" class="absolute right-3 top-[max(3.75rem,calc(env(safe-area-inset-top)+3.25rem))] w-60 origin-top-right overflow-hidden rounded-2xl bg-[#2b2c2e] py-1 shadow-2xl shadow-black/60 transition duration-150">
            <button type="button" class="block w-full px-4 py-3 text-left hover:bg-white/5" @click="act('keep')">
              {{ about?.kept ? 'Stop keeping' : 'Keep picture' }}
              <span class="block text-xs text-[#8a8d91]">Kept pictures are never erased.</span>
            </button>
            <button v-if="about?.mine" type="button" class="block w-full px-4 py-3 text-left text-red-400 hover:bg-white/5" @click="act('delete-everyone')">Delete for everyone</button>
            <button type="button" class="block w-full px-4 py-3 text-left hover:bg-white/5" @click="act('delete-me')">Delete for me</button>
          </div>
        </Transition>

        <!-- Emojis, above the bottom bar -->
        <Transition enter-from-class="opacity-0 translate-y-2 scale-90" leave-to-class="opacity-0 translate-y-2 scale-90">
          <div v-if="emojisOpen" class="absolute bottom-[max(5rem,calc(env(safe-area-inset-bottom)+4.5rem))] left-3 flex origin-bottom-left gap-0.5 rounded-full bg-[#2b2c2e] px-2 py-1.5 shadow-xl shadow-black/50 transition duration-200" role="group" aria-label="React">
            <button
              v-for="e in REACTIONS"
              :key="e"
              type="button"
              class="flex h-11 w-11 items-center justify-center rounded-full text-[28px] leading-none transition hover:scale-125 active:scale-90"
              :class="about?.reaction === e ? 'bg-blue-500/40' : ''"
              :aria-label="`React ${e}`"
              :aria-pressed="about?.reaction === e"
              @click="reactWith(e)"
            >
              {{ e }}
            </button>
          </div>
        </Transition>

        <!-- Bottom bar: react, reply to this picture, or 👍 -->
        <form class="absolute inset-x-0 bottom-0 flex items-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2" @submit.prevent="sendReply()">
          <button type="button" class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#4b7bff] hover:bg-white/10" aria-label="React" :aria-expanded="emojisOpen" @click="emojisOpen = !emojisOpen; menuOpen = false">
            <svg viewBox="0 0 24 24" class="h-7 w-7" fill="currentColor" aria-hidden="true"><path d="M11 3a8 8 0 1 0 8 8h-2a6 6 0 1 1-6-6zM8 9.5a1.3 1.3 0 1 0 0 .01zm5 0a1.3 1.3 0 1 0 0 .01zM7 13h8a4 4 0 0 1-8 0zM18 1h2v3h3v2h-3v3h-2V6h-3V4h3z" /></svg>
          </button>
          <input
            v-model="reply"
            type="text"
            enterkeyhint="send"
            placeholder="Message"
            aria-label="Reply to this picture"
            class="h-11 min-w-0 flex-1 rounded-full bg-[#3a3b3c] px-4 text-base text-white outline-none placeholder:text-[#b0b3b8] focus:ring-2 focus:ring-[#4b7bff]/60"
            @focus="emojisOpen = menuOpen = false"
          >
          <button v-if="reply.trim()" type="submit" class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#4b7bff] hover:bg-white/10" aria-label="Send">
            <svg viewBox="0 0 24 24" class="h-7 w-7" fill="currentColor" aria-hidden="true"><path d="M3 20.5 21 12 3 3.5 3 10l12 2-12 2z" /></svg>
          </button>
          <button v-else type="button" class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#4b7bff] transition hover:bg-white/10 active:scale-90" aria-label="Send a like" @click="sendReply('👍')">
            <svg viewBox="0 0 24 24" class="h-7 w-7" fill="currentColor" aria-hidden="true"><path d="M2 21h4V9H2zm20-11a2 2 0 0 0-2-2h-6.3l1-4.6v-.3a1.5 1.5 0 0 0-.5-1L13.1 1 7.6 6.6A2 2 0 0 0 7 8v11a2 2 0 0 0 2 2h9a2 2 0 0 0 1.8-1.2l3-7.1c.1-.2.2-.5.2-.7z" /></svg>
          </button>
        </form>

        <Transition enter-from-class="opacity-0 scale-90" leave-to-class="opacity-0">
          <p v-if="toast" class="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/75 px-4 py-2 text-sm font-medium transition duration-200" role="status">{{ toast }}</p>
        </Transition>
      </template>

      <!-- Everywhere else: counter, Save and ✕ -->
      <div v-else class="absolute inset-x-0 top-0 flex items-center gap-2 bg-gradient-to-b from-black/60 to-transparent px-3 pb-8 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <p class="flex-1 px-1 text-sm tabular-nums">{{ index + 1 }} of {{ shown.length }}</p>
        <button type="button" :disabled="saving" class="flex h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-medium backdrop-blur hover:bg-white/25" @click="save">
          <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
          {{ saved ? 'Saved' : saving ? 'Saving…' : 'Save' }}
        </button>
        <button type="button" class="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25" aria-label="Close" @click="close">
          <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>

      <button
        v-for="step in [-1, 1]"
        v-show="shown[index + step]"
        :key="step"
        type="button"
        class="absolute top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25 sm:flex"
        :class="step < 0 ? 'left-4' : 'right-4'"
        :aria-label="step < 0 ? 'Previous picture' : 'Next picture'"
        @click="go(step)"
      >
        <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path :d="step < 0 ? 'm15 5-7 7 7 7' : 'm9 5 7 7-7 7'" /></svg>
      </button>
    </template>
  </dialog>
</template>
