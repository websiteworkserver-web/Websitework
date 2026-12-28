<script setup lang="ts">
// Friends tab: the player's invite link, and the friends who joined with it (first names only).
definePageMeta({ middleware: 'visitor', layout: 'player' })

const { data, error: loadError } = await useFetch<{ code: string, joined: number, friends: { name: string, joinedAt: number }[] }>('/api/invite', { key: 'invite' })

const error = ref('')
const copied = ref(false)

// The link is made on the phone, so it always uses the address the player opened.
const origin = ref('')
onMounted(() => {
  origin.value = window.location.origin
  // Seen: the gold dot on the Friends tab goes away.
  localStorage.setItem('friends-seen-at', String(Date.now()))
})
const link = computed(() => data.value?.code && origin.value ? `${origin.value}/i/${data.value.code}` : '')
const shownLink = computed(() => link.value.replace(/^https?:\/\//, ''))
const shareText = computed(() => `Join me on Kylie Chat: ${link.value}`)
const canShare = ref(false)
onMounted(() => { canShare.value = typeof navigator.share === 'function' })

async function copy() {
  error.value = ''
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

const joined = computed(() => data.value?.joined ?? 0)
const friends = computed(() => data.value?.friends ?? [])
const isNew = (at: number) => Date.now() - at < 2 * 864e5
function joinedOn(at: number) {
  const day = formatDay(at)
  if (day === 'Today' || day === 'Yesterday') return `Joined ${day.toLowerCase()}`
  return `Joined ${new Date(at).toLocaleDateString([], { month: 'short', day: 'numeric' })}`
}

useHead({ title: 'Friends · Kylie Chat' })
</script>

<template>
  <div class="min-h-0 flex-1 overflow-y-auto bg-slate-50">
    <div class="px-5 pb-2 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <h1 class="text-2xl font-semibold text-slate-900">Friends</h1>
      <p class="text-[15px] text-slate-500">Bring your friends to Kylie Chat.</p>
    </div>

    <!-- Invite card -->
    <section class="mx-4 mt-3 rounded-3xl bg-gradient-to-br from-blue-700 via-blue-600 to-sky-500 p-5 text-white shadow-lg shadow-blue-900/15">
      <h2 class="text-lg font-semibold">Invite a friend</h2>
      <p class="mt-0.5 text-[15px] text-blue-50">Send them your link. They can sign up straight away.</p>

      <p v-if="loadError" class="mt-4 rounded-lg bg-white/95 px-3 py-2 text-sm text-red-700">{{ errorText(loadError) }}</p>
      <p v-if="error" class="mt-4 rounded-lg bg-white/95 px-3 py-2 text-sm text-red-700">{{ error }}</p>

      <div class="mt-4 flex items-center gap-2 rounded-2xl bg-white py-1.5 pl-4 pr-1.5">
        <span class="min-w-0 flex-1 select-all truncate text-[15px] text-slate-700">{{ shownLink || 'Loading your link…' }}</span>
        <button type="button" :disabled="!link" class="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60" @click="copy">
          {{ copied ? 'Copied' : 'Copy' }}
        </button>
      </div>

      <div v-if="link" class="mt-4 grid gap-2" :class="canShare ? 'grid-cols-3' : 'grid-cols-2'">
        <a :href="`https://wa.me/?text=${encodeURIComponent(shareText)}`" target="_blank" rel="noopener" class="flex flex-col items-center gap-1.5 rounded-2xl bg-white/15 px-1 py-3 text-[13px] font-medium text-white hover:bg-white/25">
          <span class="flex h-10 w-10 items-center justify-center rounded-full bg-[#25a35a] text-white">
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
          </span>
          WhatsApp
        </a>
        <a :href="`fb-messenger://share/?link=${encodeURIComponent(link)}`" class="flex flex-col items-center gap-1.5 rounded-2xl bg-white/15 px-1 py-3 text-[13px] font-medium text-white hover:bg-white/25">
          <span class="flex h-10 w-10 items-center justify-center rounded-full bg-[#0a7cff] text-white">
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3C7 3 3 6.7 3 11.3c0 2.6 1.3 4.9 3.3 6.4V21l3-1.7c.9.3 1.8.4 2.7.4 5 0 9-3.7 9-8.3S17 3 12 3z" /></svg>
          </span>
          Messenger
        </a>
        <button v-if="canShare" type="button" class="flex flex-col items-center gap-1.5 rounded-2xl bg-white/15 px-1 py-3 text-[13px] font-medium text-white hover:bg-white/25" @click="share">
          <span class="flex h-10 w-10 items-center justify-center rounded-full bg-white/25 text-white">
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
          </span>
          More
        </button>
      </div>
    </section>

    <!-- Friends who joined -->
    <section class="px-4 pb-6 pt-6">
      <h2 class="mb-2 px-1 text-sm font-semibold uppercase tracking-wide text-slate-500">Friends who joined</h2>
      <div class="mb-3 flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4">
        <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-xl font-semibold text-amber-800">{{ joined }}</span>
        <p v-if="joined" class="text-[15px] leading-snug text-slate-600">
          <b class="font-semibold text-slate-900">{{ joined === 1 ? '1 friend' : `${joined} friends` }}</b> joined with your link. Thank you for sharing Kylie Chat!
        </p>
        <p v-else class="text-[15px] leading-snug text-slate-600">No friends yet. Send your link to a friend and they’ll show up here when they join.</p>
      </div>

      <ul v-if="friends.length" class="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <li v-for="(f, i) in friends" :key="`${f.joinedAt}-${i}`" class="flex items-center gap-3 px-4 py-3">
          <Avatar :name="f.name || '?'" size="h-10 w-10" />
          <div class="min-w-0 flex-1">
            <p class="truncate font-medium text-slate-900">{{ f.name || 'A friend' }}</p>
            <ClientOnly><p class="text-[13px] text-slate-500">{{ joinedOn(f.joinedAt) }}</p></ClientOnly>
          </div>
          <ClientOnly>
            <span v-if="isNew(f.joinedAt)" class="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">New</span>
          </ClientOnly>
        </li>
      </ul>
    </section>
  </div>
</template>
