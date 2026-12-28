<script setup lang="ts">
// Management only: the photo every player sees for Kylie, next to her messages and on the welcome page.
const open = defineModel<boolean>({ default: false })

const { photo, refresh } = useKyliePhoto()
const isDrawn = computed(() => photo.value === '/kylie.svg')
const busy = ref(false)
const error = ref('')
const input = ref<HTMLInputElement>()

watch(open, (isOpen) => { if (isOpen) error.value = '' })

async function picked(event: Event) {
  const el = event.target as HTMLInputElement
  const file = el.files?.[0]
  el.value = '' // so picking the same picture again still works
  if (!file) return
  busy.value = true
  error.value = ''
  try {
    const form = new FormData()
    form.append('photo', await squarePhoto(file))
    await $fetch('/api/admin/kylie-photo', { method: 'POST', body: form })
    await refresh()
    open.value = false
  } catch (err) {
    error.value = err instanceof Error && !('data' in err) ? err.message : errorText(err)
  } finally {
    busy.value = false
  }
}

async function useDrawn() {
  busy.value = true
  error.value = ''
  try {
    await $fetch('/api/admin/kylie-photo', { method: 'DELETE' })
    await refresh()
    open.value = false
  } catch (err) {
    error.value = errorText(err)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kylie-photo-title"
      @keydown.esc="open = false"
    >
      <div class="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
        <img :src="photo" alt="Kylie" class="mx-auto h-24 w-24 rounded-full bg-amber-100 object-cover">
        <h2 id="kylie-photo-title" class="mt-3 text-lg font-semibold text-slate-900">Kylie’s photo</h2>
        <p class="mt-1 text-sm text-slate-500">Every player sees this photo next to Kylie’s messages. Only the management login can change it.</p>

        <p v-if="error" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-left text-sm text-red-700">{{ error }}</p>
        <input ref="input" type="file" accept="image/*" class="hidden" @change="picked">

        <button type="button" :disabled="busy" class="mt-5 w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60" @click="input?.click()">
          {{ busy ? 'Saving…' : 'Choose a new photo' }}
        </button>
        <button v-if="!isDrawn" type="button" :disabled="busy" class="mt-2 w-full rounded-xl py-3 font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-60" @click="useDrawn">
          Use the drawn picture
        </button>
        <button type="button" class="mt-2 w-full rounded-xl py-3 font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800" @click="open = false">Cancel</button>
      </div>
    </div>
  </Teleport>
</template>
