<script lang="ts">
// Only one voice message plays at a time, like Messenger: starting one pauses the others.
let playing: HTMLAudioElement | null = null
</script>

<script setup lang="ts">
// A voice message in the chat: play button, waveform that fills as it plays, time, and speed.
const props = defineProps<{
  src: string
  ms: number // how long it is, measured while recording
  wave?: number[] // loudness bars, 0-9
  mine: boolean // on a blue bubble
}>()

const BARS = 40
const bars = computed(() => {
  const w = props.wave?.length ? props.wave : []
  if (!w.length) return Array.from({ length: BARS }, (_, i) => 2 + ((i * 7) % 5)) // a gentle shape if none was saved
  return w
})

const audio = shallowRef<HTMLAudioElement>()
const isPlaying = ref(false)
const position = ref(0) // seconds played
const speed = ref(1)
const failed = ref(false)
const started = ref(false)
let frame = 0

// Recordings made in some browsers don't know their own length, so we use the one saved with the message.
const total = computed(() => {
  const d = audio.value?.duration
  return d && Number.isFinite(d) ? d : props.ms / 1000
})
const progress = computed(() => total.value ? Math.min(1, position.value / total.value) : 0)
const shownTime = computed(() => voiceTime((started.value ? position.value : total.value) * 1000))

function follow() {
  if (audio.value) position.value = audio.value.currentTime
  if (isPlaying.value) frame = requestAnimationFrame(follow)
}

function make() {
  if (audio.value) return audio.value
  const a = new Audio(props.src)
  a.preload = 'auto'
  a.playbackRate = speed.value
  a.addEventListener('play', () => {
    isPlaying.value = true
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(follow)
  })
  a.addEventListener('pause', () => { isPlaying.value = false })
  a.addEventListener('ended', () => {
    isPlaying.value = false
    started.value = false
    position.value = 0
  })
  a.addEventListener('error', () => {
    failed.value = true
    isPlaying.value = false
  })
  audio.value = a
  return a
}

async function toggle() {
  const a = make()
  if (isPlaying.value) {
    a.pause()
    return
  }
  if (playing && playing !== a) playing.pause()
  playing = a
  started.value = true
  failed.value = false
  try {
    await a.play()
  } catch (err) {
    if ((err as { name?: string }).name !== 'AbortError') failed.value = true
  }
}

// Tap the waveform to jump to that spot.
function seek(e: MouseEvent) {
  const el = e.currentTarget as HTMLElement
  const rect = el.getBoundingClientRect()
  const part = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
  const a = make()
  try {
    a.currentTime = part * total.value
    position.value = a.currentTime
    started.value = true
  } catch {
    // some recordings can't jump; it just plays from where it is
  }
}

function nextSpeed() {
  speed.value = speed.value === 1 ? 1.5 : speed.value === 1.5 ? 2 : 1
  if (audio.value) audio.value.playbackRate = speed.value
}

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  audio.value?.pause()
  if (playing === audio.value) playing = null
})
</script>

<template>
  <div class="flex w-60 max-w-full items-center gap-2.5 sm:w-64">
    <button
      type="button"
      class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition active:scale-95"
      :class="mine ? 'bg-white text-blue-600 hover:bg-blue-50' : 'bg-blue-600 text-white hover:bg-blue-700'"
      :aria-label="isPlaying ? 'Pause voice message' : 'Play voice message'"
      @click.stop="toggle"
    >
      <svg v-if="isPlaying" viewBox="0 0 24 24" class="h-4 w-4" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2" /><rect x="14" y="5" width="4" height="14" rx="1.2" /></svg>
      <svg v-else viewBox="0 0 24 24" class="ml-0.5 h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M7 4.8v14.4a1 1 0 0 0 1.5.86l11.6-7.2a1 1 0 0 0 0-1.72L8.5 3.94A1 1 0 0 0 7 4.8z" /></svg>
    </button>

    <div class="min-w-0 flex-1">
      <button
        type="button"
        class="flex h-8 w-full items-center gap-[2px]"
        aria-label="Jump to a spot in the voice message"
        @click.stop="seek"
      >
        <span
          v-for="(b, i) in bars"
          :key="i"
          class="min-w-[2px] flex-1 rounded-full transition-colors duration-100"
          :class="(i + 0.5) / bars.length <= progress
            ? (mine ? 'bg-white' : 'bg-blue-600')
            : (mine ? 'bg-white/40' : 'bg-slate-300')"
          :style="{ height: `${18 + b * 9}%` }"
        />
      </button>
      <div class="mt-0.5 flex items-center justify-between text-[11px] tabular-nums" :class="mine ? 'text-blue-100' : 'text-slate-500'">
        <span v-if="failed">Can’t play on this device</span>
        <span v-else>{{ shownTime }}</span>
        <button
          v-if="started || speed !== 1"
          type="button"
          class="rounded-full px-1.5 font-semibold"
          :class="mine ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'"
          aria-label="Playback speed"
          @click.stop="nextSpeed"
        >
          {{ speed }}×
        </button>
      </div>
    </div>
  </div>
</template>
