<script setup lang="ts">
// Full-screen pictures: swipe or use the arrow keys to move, Esc or ✕ to close.
const props = defineProps<{ pictures: string[] }>()

const dialog = ref<HTMLDialogElement>()
const strip = ref<HTMLElement>()
const isOpen = ref(false)
const shown = ref<string[]>([]) // fixed while open, so a new message can't move the picture you're looking at
const index = ref(0)

async function open(picture: string) {
  shown.value = [...props.pictures]
  index.value = Math.max(0, shown.value.indexOf(picture))
  isOpen.value = true
  await nextTick()
  dialog.value?.showModal()
  strip.value?.scrollTo({ left: index.value * strip.value.clientWidth, behavior: 'instant' })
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

// Save: the phone's share sheet (Save image / Save to Photos), or a download on computers.
const { savePicture } = useSavePicture()
const saving = ref(false)
const saved = ref(false)
async function save() {
  const picture = shown.value[index.value]
  if (!picture || saving.value) return
  saving.value = true
  try {
    if (await savePicture(picture) !== 'cancelled') {
      saved.value = true
      setTimeout(() => { saved.value = false }, 1800)
    }
  } finally {
    saving.value = false
  }
}

defineExpose({ open })
</script>

<template>
  <dialog
    ref="dialog"
    aria-label="Pictures"
    class="m-0 h-dvh max-h-none w-screen max-w-none bg-slate-950 text-white"
    @close="isOpen = false"
    @keydown.left.prevent="go(-1)"
    @keydown.right.prevent="go(1)"
  >
    <template v-if="isOpen">
      <div ref="strip" class="flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden [scrollbar-width:none]" @scroll.passive="onScroll">
        <div v-for="p in shown" :key="p" class="flex h-full w-full shrink-0 snap-center snap-always items-center justify-center" @click.self="dialog?.close()">
          <img :src="p" alt="Shared picture" loading="lazy" class="max-h-full max-w-full object-contain">
        </div>
      </div>

      <div class="absolute inset-x-0 top-0 flex items-center gap-2 bg-gradient-to-b from-black/60 to-transparent px-3 pb-8 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <p class="flex-1 px-1 text-sm tabular-nums">{{ index + 1 }} of {{ shown.length }}</p>
        <button type="button" :disabled="saving" class="flex h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-medium backdrop-blur hover:bg-white/25" @click="save">
          <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
          {{ saved ? 'Saved' : saving ? 'Saving…' : 'Save' }}
        </button>
        <button type="button" class="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25" aria-label="Close" @click="dialog?.close()">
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
