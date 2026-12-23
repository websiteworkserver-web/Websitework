<script setup lang="ts">
// Visitor: their own invite link, to send to friends. Friends who open it can ask for an account.
const open = defineModel<boolean>({ default: false })

const code = ref('')
const joined = ref(0)
const error = ref('')
const copied = ref(false)

const link = computed(() => code.value && import.meta.client ? `${window.location.origin}/i/${code.value}` : '')
const shownLink = computed(() => link.value.replace(/^https?:\/\//, ''))
const shareText = computed(() => `Join me on Kylie Chat: ${link.value}`)
const canShare = computed(() => import.meta.client && typeof navigator.share === 'function')

watch(open, async (isOpen) => {
  if (!isOpen) return
  error.value = ''
  copied.value = false
  try {
    const result = await $fetch<{ code: string, joined: number }>('/api/invite')
    code.value = result.code
    joined.value = result.joined
  } catch (err) {
    error.value = errorText(err)
  }
})

async function copy() {
  try {
    await navigator.clipboard.writeText(link.value)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch {
    error.value = 'Couldn’t copy. Press and hold the link to copy it.'
  }
}

async function share() {
  try {
    await navigator.share({ title: 'Kylie Chat', text: 'Join me on Kylie Chat', url: link.value })
  } catch {
    // they closed the share menu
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
      aria-labelledby="invite-title"
      @click.self="open = false"
      @keydown.esc="open = false"
    >
      <div class="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div class="flex items-center gap-3">
          <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1" /><path d="M19 8v6M16 11h6" /></svg>
          </span>
          <div>
            <h2 id="invite-title" class="font-semibold text-slate-900">Invite a friend</h2>
            <p class="text-sm text-slate-500">Send them your link. We’ll set up their account.</p>
          </div>
        </div>

        <p v-if="error" class="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>

        <template v-if="link">
          <div class="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-3.5 pr-1.5">
            <span class="min-w-0 flex-1 select-all truncate text-sm text-slate-700">{{ shownLink }}</span>
            <button type="button" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50" @click="copy">
              {{ copied ? 'Copied' : 'Copy' }}
            </button>
          </div>

          <div class="mt-4 grid gap-2" :class="canShare ? 'grid-cols-3' : 'grid-cols-2'">
            <a :href="`https://wa.me/?text=${encodeURIComponent(shareText)}`" target="_blank" rel="noopener" class="flex flex-col items-center gap-1.5 rounded-xl bg-slate-50 px-1 py-3 text-[13px] text-slate-700 hover:bg-slate-100">
              <span class="flex h-10 w-10 items-center justify-center rounded-full bg-[#25a35a] text-white">
                <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
              </span>
              WhatsApp
            </a>
            <a :href="`fb-messenger://share/?link=${encodeURIComponent(link)}`" class="flex flex-col items-center gap-1.5 rounded-xl bg-slate-50 px-1 py-3 text-[13px] text-slate-700 hover:bg-slate-100">
              <span class="flex h-10 w-10 items-center justify-center rounded-full bg-[#0a7cff] text-white">
                <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3C7 3 3 6.7 3 11.3c0 2.6 1.3 4.9 3.3 6.4V21l3-1.7c.9.3 1.8.4 2.7.4 5 0 9-3.7 9-8.3S17 3 12 3z" /></svg>
              </span>
              Messenger
            </a>
            <button v-if="canShare" type="button" class="flex flex-col items-center gap-1.5 rounded-xl bg-slate-50 px-1 py-3 text-[13px] text-slate-700 hover:bg-slate-100" @click="share">
              <span class="flex h-10 w-10 items-center justify-center rounded-full bg-slate-600 text-white">
                <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
              </span>
              More
            </button>
          </div>

          <p class="mt-4 text-center text-sm text-slate-500">
            {{ joined === 1 ? '1 friend' : `${joined} friends` }} joined with your link
          </p>
        </template>
        <p v-else-if="!error" class="mt-6 text-center text-sm text-slate-500">Loading your link…</p>

        <button type="button" class="mt-2 w-full rounded-xl py-3 font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800" @click="open = false">Close</button>
      </div>
    </div>
  </Teleport>
</template>
