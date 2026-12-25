<script setup lang="ts">
// Admin: tapping a picture in the chat, like Messenger.
// The chat goes dark, the picture grows out of its spot into the middle, emojis pop in above it,
// and a bar with Reply, Forward, Save image and More slides up from the bottom.
// Closing plays it backwards: the picture shrinks back into the chat.
import { REACTIONS, type ChatMessage } from '#shared/types/chat'

export type PictureAction =
  | { kind: 'react', emoji: string }
  | { kind: 'reply' | 'forward' | 'save' | 'full' | 'keep' | 'copy' | 'delete-everyone' | 'delete-me' }

const props = defineProps<{
  message: ChatMessage
  source: HTMLElement // the picture in the chat it grows out of
  me: 'user' | 'admin'
  otherName?: string
}>()

const emit = defineEmits<{
  action: [PictureAction] // fired at once, so saving and sharing still count as a tap on the phone
  closed: [] // after the closing animation, so the picture can show in the chat again
}>()

const SPEED = 260
const on = ref(false)
const more = ref(false)
type Box = { left: number, top: number, width: number, height: number }
const box = ref<Box>()
const target = ref<Box>()

function rectOf(el: HTMLElement): Box {
  const r = el.getBoundingClientRect()
  return { left: r.left, top: r.top, width: r.width, height: r.height }
}

// Where the picture sits while the menu is open: as big as fits between the emojis and the bottom bar,
// with room on its right for the round Forward button.
function place(): Box {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const img = props.source as HTMLImageElement
  const from = rectOf(props.source)
  const ratio = (img.naturalWidth && img.naturalHeight) ? img.naturalWidth / img.naturalHeight : from.width / from.height
  const above = 120 // the emoji bar
  const below = 150 // the bottom bar
  const maxW = Math.min(vw - 32 - 56, 420)
  const maxH = Math.max(160, vh - above - below)
  const width = Math.min(maxW, maxH * ratio)
  const height = width / ratio
  return { left: (vw - width - 56) / 2, top: above + (maxH - height) / 2, width, height }
}

onMounted(() => {
  box.value = rectOf(props.source)
  target.value = place()
  // Two frames: the browser draws the picture where it was first, then moves it.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    on.value = true
    box.value = target.value
  }))
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

// Pressing and holding opens this menu under the finger. Letting go must not tap whatever is now
// under it (the picture would open full screen), so only taps that start inside the menu count.
let armed = false
function onClickCapture(e: MouseEvent) {
  if (armed) return
  e.stopPropagation()
  e.preventDefault()
}

let closing = false
function close() {
  if (closing) return
  closing = true
  more.value = false
  on.value = false
  // Back into the chat, wherever the picture is now.
  if (props.source.isConnected) box.value = rectOf(props.source)
  setTimeout(() => emit('closed'), SPEED)
}

function pick(a: PictureAction) {
  emit('action', a)
  close()
}

function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  if (more.value) more.value = false
  else close()
}

const mine = computed(() => props.message.sender === props.me)
const myReaction = computed(() => props.message.reactions?.[props.me])
const fade = `opacity ${SPEED}ms cubic-bezier(.2,.85,.25,1), transform ${SPEED}ms cubic-bezier(.2,.85,.25,1)`
</script>

<template>
  <div
    class="fixed inset-0 z-50 select-none [-webkit-touch-callout:none]"
    role="dialog"
    aria-modal="true"
    aria-label="Picture options"
    @pointerdown.capture="armed = true"
    @keydown.capture="armed = true"
    @click.capture="onClickCapture"
    @contextmenu.prevent
  >
    <!-- The chat goes dark -->
    <div
      class="absolute inset-0 transition-[background-color,backdrop-filter]"
      :class="on ? 'bg-black/90 backdrop-blur-sm' : 'bg-black/0'"
      :style="{ transitionDuration: `${SPEED}ms` }"
      @click="close"
    />

    <!-- The picture, growing out of the chat -->
    <img
      v-if="box"
      :src="message.image!"
      alt="Shared picture"
      draggable="false"
      class="absolute cursor-zoom-in object-cover shadow-2xl shadow-black/50"
      :style="{
        left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
        borderRadius: on ? '14px' : '20px',
        transition: `left ${SPEED}ms, top ${SPEED}ms, width ${SPEED}ms, height ${SPEED}ms, border-radius ${SPEED}ms`,
        transitionTimingFunction: 'cubic-bezier(.2,.85,.25,1)'
      }"
      title="See it full screen"
      @click="pick({ kind: 'full' })"
    >

    <template v-if="target">
      <!-- Emojis, popping in one after another -->
      <div
        class="absolute left-1/2 flex origin-bottom items-center gap-0.5 rounded-full bg-[#2b2c2e] px-2 py-1.5 shadow-xl shadow-black/40"
        :style="{
          top: `${Math.max(12, target.top - 72)}px`,
          transform: `translateX(-50%) scale(${on ? 1 : 0.6})`,
          opacity: on ? 1 : 0,
          transition: fade
        }"
        role="group"
        aria-label="React"
      >
        <button
          v-for="(e, i) in REACTIONS"
          :key="e"
          type="button"
          class="flex h-11 w-11 items-center justify-center rounded-full text-[28px] leading-none hover:scale-125 active:scale-90"
          :class="myReaction === e ? 'bg-blue-500/40' : ''"
          :style="{
            opacity: on ? 1 : 0,
            transform: on ? 'none' : 'translateY(10px) scale(.5)',
            transition: `opacity 220ms cubic-bezier(.2,.85,.25,1) ${on ? 40 + i * 30 : 0}ms, transform 220ms cubic-bezier(.2,.85,.25,1) ${on ? 40 + i * 30 : 0}ms`
          }"
          :aria-label="`React ${e}`"
          :aria-pressed="myReaction === e"
          @click="pick({ kind: 'react', emoji: e })"
        >
          {{ e }}
        </button>
      </div>

      <!-- Round Forward button beside the picture -->
      <button
        type="button"
        class="absolute flex h-11 w-11 items-center justify-center rounded-full bg-[#2b2c2e] text-white hover:bg-[#3a3b3d]"
        :style="{
          left: `${target.left + target.width + 12}px`,
          top: `${target.top + target.height / 2 - 22}px`,
          opacity: on ? 1 : 0,
          transform: on ? 'none' : 'scale(.5)',
          transition: fade
        }"
        aria-label="Forward"
        @click="pick({ kind: 'forward' })"
      >
        <svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor" aria-hidden="true"><path d="M14 9V5l7 7-7 7v-4.1c-5 0-8.5 1.6-11 5.1 1-5 4-10 11-11z" /></svg>
      </button>
    </template>

    <!-- Bottom bar: Reply, Forward, Save image, More -->
    <div
      class="absolute inset-x-0 bottom-0 bg-[#242526] pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4"
      :style="{ transform: on ? 'none' : 'translateY(100%)', transition: fade }"
    >
      <div class="mx-auto grid max-w-md grid-cols-4 px-2">
        <button type="button" class="flex flex-col items-center gap-2 rounded-xl py-2 text-sm text-[#e4e6eb] active:bg-white/10" @click="pick({ kind: 'reply' })">
          <svg viewBox="0 0 24 24" class="h-7 w-7 text-[#4b7bff]" fill="currentColor" aria-hidden="true"><path d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z" /></svg>
          Reply
        </button>
        <button type="button" class="flex flex-col items-center gap-2 rounded-xl py-2 text-sm text-[#e4e6eb] active:bg-white/10" @click="pick({ kind: 'forward' })">
          <svg viewBox="0 0 24 24" class="h-7 w-7 text-[#4b7bff]" fill="currentColor" aria-hidden="true"><path d="M14 9V5l7 7-7 7v-4.1c-5 0-8.5 1.6-11 5.1 1-5 4-10 11-11z" /></svg>
          Forward
        </button>
        <button type="button" class="flex flex-col items-center gap-2 rounded-xl py-2 text-sm text-[#e4e6eb] active:bg-white/10" @click="pick({ kind: 'save' })">
          <svg viewBox="0 0 24 24" class="h-7 w-7 text-[#4b7bff]" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
          Save image
        </button>
        <button type="button" class="flex flex-col items-center gap-2 rounded-xl py-2 text-sm text-[#e4e6eb] active:bg-white/10" :aria-expanded="more" @click="more = true">
          <svg viewBox="0 0 24 24" class="h-7 w-7 text-[#4b7bff]" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          More
        </button>
      </div>
    </div>

    <!-- More: full screen, keep, copy, delete -->
    <div v-if="more" class="absolute inset-0" @click="more = false" />
    <div
      class="absolute inset-x-0 bottom-0 mx-auto max-w-md rounded-t-2xl bg-[#242526] pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2 text-[#e4e6eb] shadow-2xl shadow-black/60"
      :style="{ transform: more ? 'none' : 'translateY(100%)', transition: fade }"
      :aria-hidden="!more"
      :inert="!more"
    >
      <div class="mx-auto mb-2 mt-1 h-1 w-9 rounded-full bg-[#4b4c4f]" />
      <button type="button" class="flex w-full items-center gap-3.5 px-5 py-3.5 text-left active:bg-white/5" @click="pick({ kind: 'full' })">
        <svg viewBox="0 0 24 24" class="h-[22px] w-[22px] shrink-0 text-[#b0b3b8]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
        View full screen
      </button>
      <button v-if="me === 'admin'" type="button" class="flex w-full items-center gap-3.5 px-5 py-3.5 text-left active:bg-white/5" @click="pick({ kind: 'keep' })">
        <svg viewBox="0 0 24 24" class="h-[22px] w-[22px] shrink-0 text-[#b0b3b8]" :fill="message.kept ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z" /></svg>
        <span>
          <span class="block">{{ message.kept ? 'Stop keeping' : 'Keep picture' }}</span>
          <span class="block text-xs text-[#8a8d91]">Kept pictures are never erased.</span>
        </span>
      </button>
      <button v-if="message.text" type="button" class="flex w-full items-center gap-3.5 px-5 py-3.5 text-left active:bg-white/5" @click="pick({ kind: 'copy' })">
        <svg viewBox="0 0 24 24" class="h-[22px] w-[22px] shrink-0 text-[#b0b3b8]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
        Copy text
      </button>
      <button v-if="mine" type="button" class="flex w-full items-center gap-3.5 px-5 py-3.5 text-left text-red-400 active:bg-white/5" @click="pick({ kind: 'delete-everyone' })">
        <svg viewBox="0 0 24 24" class="h-[22px] w-[22px] shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
        <span>
          <span class="block">Delete for everyone</span>
          <span class="block text-xs text-[#8a8d91]">Removed for you and {{ otherName ?? 'them' }}.</span>
        </span>
      </button>
      <button type="button" class="flex w-full items-center gap-3.5 px-5 py-3.5 text-left active:bg-white/5" @click="pick({ kind: 'delete-me' })">
        <svg viewBox="0 0 24 24" class="h-[22px] w-[22px] shrink-0 text-[#b0b3b8]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
        <span>
          <span class="block">Delete for me</span>
          <span class="block text-xs text-[#8a8d91]">{{ otherName ?? 'They' }} can still see it.</span>
        </span>
      </button>
    </div>
  </div>
</template>
