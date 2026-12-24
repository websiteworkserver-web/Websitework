<script setup lang="ts">
// Materials: the admin's important or often-sent pictures, up to 10, kept ready to drop into any chat.
// `pick` mode is the chooser in the chat box: tapping a picture adds it to the message.
// Deleting: tap the bin on a picture, then tap "Delete" to be sure.
import type { MaterialTile } from '~/composables/useMaterials'

const props = defineProps<{ pick?: boolean }>()
const emit = defineEmits<{ pick: [m: MaterialTile] }>()

const { items, max, loaded, busy, error, load, add, remove } = useMaterials()
const fileInput = ref<HTMLInputElement>()
const viewer = ref<{ open: (picture: string) => void }>()
const confirming = ref<string | null>(null)
const shownPictures = ref<Set<string>>(new Set()) // pictures that finished loading, so they fade in instead of popping
const full = computed(() => items.value.length >= max.value)

onMounted(() => load())

function onPick(e: Event) {
  const input = e.target as HTMLInputElement
  add(input.files ?? [])
  input.value = ''
}

function tap(m: MaterialTile) {
  if (confirming.value) {
    confirming.value = null
    return
  }
  if (m.uploading) return
  if (props.pick) emit('pick', m)
  else viewer.value?.open(m.image)
}

function askDelete(m: MaterialTile) {
  confirming.value = confirming.value === m.key ? null : m.key
}

function doDelete(m: MaterialTile) {
  confirming.value = null
  remove(m)
}

// A deleted picture keeps its spot while it fades, so the others can slide over smoothly.
function holdPlace(el: Element) {
  const box = el as HTMLElement
  Object.assign(box.style, {
    position: 'absolute',
    left: `${box.offsetLeft}px`,
    top: `${box.offsetTop}px`,
    width: `${box.offsetWidth}px`,
    height: `${box.offsetHeight}px`
  })
}

function pictureLoaded(key: string) {
  shownPictures.value = new Set(shownPictures.value).add(key)
}
</script>

<template>
  <div>
    <div class="flex items-center justify-between gap-3">
      <p class="text-sm text-slate-500">
        {{ pick ? 'Tap a picture to add it to your message.' : 'Your important or often-sent pictures, ready for any chat.' }}
      </p>
      <span class="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors duration-200" :class="full ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'">
        {{ items.length }} / {{ max }}
      </span>
    </div>
    <Transition name="mat-msg">
      <p v-if="error" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error }}</p>
    </Transition>

    <input ref="fileInput" type="file" multiple accept="image/jpeg,image/png,image/gif,image/webp" class="hidden" @change="onPick">

    <!-- Grey tiles while the list loads the very first time -->
    <div v-if="!loaded" class="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4" :class="pick ? '' : 'md:grid-cols-3'" aria-hidden="true">
      <div v-for="n in 3" :key="n" class="aspect-square animate-pulse rounded-xl bg-slate-100" />
    </div>

    <TransitionGroup v-else tag="div" name="mat" @before-leave="holdPlace" class="relative mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4" :class="pick ? '' : 'md:grid-cols-3'">
      <div v-for="m in items" :key="m.key" class="group relative aspect-square">
        <button
          type="button"
          class="block h-full w-full overflow-hidden rounded-xl bg-slate-100 transition active:scale-95"
          :aria-label="pick ? 'Add this picture to the message' : 'Open picture'"
          @click="tap(m)"
        >
          <img
            :src="m.image"
            alt="Saved picture"
            draggable="false"
            class="h-full w-full object-cover transition duration-300 group-hover:opacity-90"
            :class="[shownPictures.has(m.key) ? 'opacity-100' : 'opacity-0', m.uploading ? 'opacity-60' : '', confirming === m.key ? 'brightness-50' : '']"
            @load="pictureLoaded(m.key)"
          >
        </button>

        <!-- Uploading -->
        <div v-if="m.uploading" class="pointer-events-none absolute inset-0 flex items-center justify-center">
          <svg viewBox="0 0 24 24" class="h-7 w-7 animate-spin text-white drop-shadow" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 3a9 9 0 1 1-9 9" /></svg>
        </div>

        <!-- Delete: the bin, then a clear "Delete" button to be sure -->
        <template v-else>
          <Transition name="mat-msg">
            <div v-if="confirming === m.key" class="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-2">
              <button type="button" class="w-full max-w-24 rounded-full bg-red-600 py-1.5 text-xs font-semibold text-white shadow-lg transition hover:bg-red-700 active:scale-95" @click.stop="doDelete(m)">
                Delete
              </button>
              <button type="button" class="w-full max-w-24 rounded-full bg-white/90 py-1.5 text-xs font-medium text-slate-700 shadow transition hover:bg-white active:scale-95" @click.stop="confirming = null">
                Cancel
              </button>
            </div>
          </Transition>
          <button
            v-if="confirming !== m.key"
            type="button"
            class="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/70 text-white shadow ring-2 ring-white/80 backdrop-blur-sm transition hover:bg-red-600 active:scale-90"
            aria-label="Delete picture"
            title="Delete"
            @click.stop="askDelete(m)"
          >
            <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" />
            </svg>
          </button>
        </template>
      </div>

      <button
        v-if="!full"
        key="add"
        type="button"
        class="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 text-slate-500 transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 active:scale-95"
        @click="fileInput?.click()"
      >
        <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        <span class="text-xs font-medium">{{ busy ? 'Add more' : 'Add' }}</span>
      </button>
    </TransitionGroup>

    <Transition name="mat-msg">
      <p v-if="loaded && !items.length" class="mt-4 text-center text-sm text-slate-500">
        No pictures yet. Add the ones you send often, like price lists or forms.
      </p>
    </Transition>
    <PictureViewer v-if="!pick" ref="viewer" :pictures="items.filter(m => !m.uploading).map(m => m.image)" />
  </div>
</template>

<style scoped>
/* Pictures grow in, shrink out, and the others slide into place. */
.mat-enter-active,
.mat-leave-active { transition: opacity 0.22s ease, transform 0.22s ease; }
.mat-enter-from,
.mat-leave-to { opacity: 0; transform: scale(0.85); }
.mat-move { transition: transform 0.25s ease; }

.mat-msg-enter-active,
.mat-msg-leave-active { transition: opacity 0.15s ease, transform 0.15s ease; }
.mat-msg-enter-from,
.mat-msg-leave-to { opacity: 0; transform: translateY(-2px); }
</style>
