<script setup lang="ts">
// Staff and management write the "News from Kylie" card that players see at the top of their chat.
const open = defineModel<boolean>({ default: false })

const MAX = 300
const text = ref('')
const hasNews = ref(false)
const busy = ref(false)
const error = ref('')

watch(open, async (isOpen) => {
  if (!isOpen) return
  error.value = ''
  try {
    const news = await $fetch<{ text: string }>('/api/news')
    text.value = news.text
    hasNews.value = !!news.text
  } catch (err) {
    error.value = errorText(err)
  }
})

async function save(value: string) {
  busy.value = true
  error.value = ''
  try {
    await $fetch('/api/admin/news', { method: 'POST', body: { text: value } })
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
      aria-labelledby="news-title"
      @keydown.esc="open = false"
    >
      <div class="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div class="flex items-center gap-3">
          <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
            <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l18-8-8 18-2-8z" /></svg>
          </span>
          <div class="min-w-0">
            <h2 id="news-title" class="font-semibold text-slate-900">News for players</h2>
            <p class="text-sm text-slate-500">Shown at the top of every player’s chat until they close it.</p>
          </div>
        </div>

        <form class="mt-5 space-y-3" @submit.prevent="save(text)">
          <label for="news-text" class="block text-sm font-medium text-slate-700">Message</label>
          <textarea
            id="news-text"
            v-model="text"
            rows="4"
            :maxlength="MAX"
            placeholder="e.g. Happy holidays! Kylie is here all week, day and night."
            class="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-base outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
          />
          <p class="text-right text-xs text-slate-500">{{ text.length }} / {{ MAX }}</p>
          <p v-if="error" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
          <button type="submit" :disabled="busy || !text.trim()" class="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
            {{ busy ? 'Saving…' : hasNews ? 'Save changes' : 'Show to players' }}
          </button>
          <button
            v-if="hasNews"
            type="button"
            :disabled="busy"
            class="w-full rounded-xl py-3 font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
            @click="save('')"
          >
            Remove news
          </button>
          <button type="button" class="w-full rounded-xl py-3 font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800" @click="open = false">Cancel</button>
        </form>
      </div>
    </div>
  </Teleport>
</template>
