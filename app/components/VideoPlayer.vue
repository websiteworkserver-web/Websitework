<script setup lang="ts">
// A video, full screen. The phone's own play bar (play, pause, sound, full screen) works on every phone.
// Under it: React, Reply, Forward, Save, and Keep for the admin. Esc or ✕ closes it.
import type { ChatMessage } from '#shared/types/chat'

export type VideoAction = 'react' | 'reply' | 'forward' | 'save' | 'keep'

const props = defineProps<{
  message: ChatMessage
  from: string // who sent it
  me: 'user' | 'admin'
  canForward: boolean
  videoDays: number // videos are erased this many days after sending (0 = never)
}>()
const emit = defineEmits<{ close: [], action: [VideoAction] }>()

const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())

// "Erased in 2 days" under the name, so nobody is surprised when it's gone. Kept ones stay.
const eraseNote = computed(() => {
  if (!props.videoDays || props.message.kept) return props.message.kept ? 'Kept' : ''
  const left = props.message.createdAt + props.videoDays * 24 * 60 * 60 * 1000 - Date.now()
  if (left <= 0) return 'Erased soon'
  const hours = Math.ceil(left / (60 * 60 * 1000))
  return hours > 24 ? `Erased in ${Math.ceil(hours / 24)} days` : `Erased in ${hours} hour${hours === 1 ? '' : 's'}`
})

function act(kind: VideoAction) {
  if (kind !== 'save' && kind !== 'keep') dialog.value?.close()
  emit('action', kind)
}
</script>

<template>
  <dialog
    ref="dialog"
    class="m-0 h-dvh max-h-none w-screen max-w-none bg-black p-0 text-white backdrop:bg-black"
    aria-label="Video"
    @close="emit('close')"
  >
    <div class="flex h-full flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div class="flex items-center gap-3 px-4 py-3">
        <button type="button" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25" aria-label="Close" @click="dialog?.close()">
          <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <div class="min-w-0">
          <p class="truncate text-[15px] font-semibold">{{ from }}</p>
          <p class="text-xs text-white/70">{{ formatDay(message.createdAt) }} {{ formatTime(message.createdAt) }}<template v-if="eraseNote"> · {{ eraseNote }}</template></p>
        </div>
      </div>

      <div class="flex min-h-0 flex-1 items-center justify-center">
        <video
          :src="message.video!"
          :poster="message.videoPoster ?? undefined"
          class="max-h-full max-w-full"
          controls
          autoplay
          playsinline
          preload="auto"
        />
      </div>

      <p v-if="message.text" class="mx-auto max-w-xl px-5 pt-3 text-center text-sm text-white/90 whitespace-pre-wrap [overflow-wrap:anywhere]">{{ message.text }}</p>

      <div class="mx-auto flex w-full max-w-md justify-around px-3 pb-4 pt-3 text-xs text-white/85">
        <button type="button" class="flex w-16 flex-col items-center gap-1.5 rounded-xl py-1.5 hover:bg-white/10" @click="act('react')">
          <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5s1.3 1.8 3.5 1.8 3.5-1.8 3.5-1.8M9 9.5h.01M15 9.5h.01" /></svg>
          React
        </button>
        <button type="button" class="flex w-16 flex-col items-center gap-1.5 rounded-xl py-1.5 hover:bg-white/10" @click="act('reply')">
          <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5 3 11l6 6M3 11h12a6 6 0 0 1 6 6v2" /></svg>
          Reply
        </button>
        <button v-if="canForward" type="button" class="flex w-16 flex-col items-center gap-1.5 rounded-xl py-1.5 hover:bg-white/10" @click="act('forward')">
          <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l6 6-6 6M21 11H9a6 6 0 0 0-6 6v2" /></svg>
          Forward
        </button>
        <button type="button" class="flex w-16 flex-col items-center gap-1.5 rounded-xl py-1.5 hover:bg-white/10" @click="act('save')">
          <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
          Save
        </button>
        <button v-if="me === 'admin'" type="button" class="flex w-16 flex-col items-center gap-1.5 rounded-xl py-1.5 hover:bg-white/10" :aria-pressed="!!message.kept" @click="act('keep')">
          <svg viewBox="0 0 24 24" class="h-6 w-6" :fill="message.kept ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg>
          {{ message.kept ? 'Kept' : 'Keep' }}
        </button>
      </div>
    </div>
  </dialog>
</template>
