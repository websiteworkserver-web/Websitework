<script setup lang="ts">
// Materials: the admin's important or often-sent pictures, up to 10, kept ready to drop into any chat.
// `pick` mode is the chooser in the chat box: tapping a picture adds it to the message.
import type { Material } from '#shared/types/chat'

const props = defineProps<{ pick?: boolean }>()
const emit = defineEmits<{ pick: [m: Material] }>()

const { items, max, loaded, busy, error, load, add, remove } = useMaterials()
const fileInput = ref<HTMLInputElement>()
const viewer = ref<{ open: (picture: string) => void }>()
const confirming = ref<number | null>(null)
const full = computed(() => items.value.length >= max.value)

onMounted(() => { if (!loaded.value) load() })

function onPick(e: Event) {
  const input = e.target as HTMLInputElement
  add(input.files ?? [])
  input.value = ''
}

function tap(m: Material) {
  if (props.pick) emit('pick', m)
  else viewer.value?.open(m.image)
}

async function confirmRemove(m: Material) {
  if (confirming.value !== m.id) {
    confirming.value = m.id
    return
  }
  confirming.value = null
  await remove(m)
}
</script>

<template>
  <div>
    <div class="flex items-center justify-between gap-3">
      <p class="text-sm text-slate-500">
        {{ pick ? 'Tap a picture to add it to your message.' : 'Your important or often-sent pictures, ready for any chat.' }}
      </p>
      <span class="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold" :class="full ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'">
        {{ items.length }} / {{ max }}
      </span>
    </div>
    <p v-if="error" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error }}</p>

    <input ref="fileInput" type="file" multiple accept="image/jpeg,image/png,image/gif,image/webp" class="hidden" @change="onPick">
    <div class="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4" :class="pick ? '' : 'md:grid-cols-3'">
      <div v-for="m in items" :key="m.id" class="group relative aspect-square">
        <button type="button" class="block h-full w-full overflow-hidden rounded-xl bg-slate-100" :aria-label="pick ? 'Add this picture to the message' : 'Open picture'" @click="tap(m)">
          <img :src="m.image" alt="Saved picture" draggable="false" class="h-full w-full object-cover transition group-hover:opacity-90">
        </button>
        <button
          type="button"
          class="absolute right-1 top-1 flex h-7 items-center justify-center rounded-full px-2 text-xs font-semibold text-white shadow ring-2 ring-white transition"
          :class="confirming === m.id ? 'bg-red-600' : 'w-7 bg-slate-900/80 hover:bg-slate-900'"
          :aria-label="confirming === m.id ? 'Tap again to delete' : 'Delete picture'"
          @click.stop="confirmRemove(m)"
          @blur="confirming = null"
        >
          {{ confirming === m.id ? 'Delete?' : '✕' }}
        </button>
      </div>
      <button
        v-if="!full"
        type="button"
        :disabled="busy"
        class="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 text-slate-500 transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-60"
        @click="fileInput?.click()"
      >
        <svg v-if="busy" viewBox="0 0 24 24" class="h-6 w-6 animate-spin" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 3a9 9 0 1 1-9 9" /></svg>
        <svg v-else viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        <span class="text-xs font-medium">{{ busy ? 'Adding…' : 'Add' }}</span>
      </button>
    </div>
    <p v-if="loaded && !items.length" class="mt-4 text-center text-sm text-slate-500">
      No pictures yet. Add the ones you send often, like price lists or forms.
    </p>
    <PictureViewer v-if="!pick" ref="viewer" :pictures="items.map(m => m.image)" />
  </div>
</template>
