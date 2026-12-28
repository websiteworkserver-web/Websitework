<script setup lang="ts">
// The player's app: one card with the page on top and the Chat, Friends and Me tabs at the bottom.
const route = useRoute()

const tabs = [
  { to: '/chat', label: 'Chat', icon: 'chat' },
  { to: '/friends', label: 'Friends', icon: 'friends' },
  { to: '/me', label: 'Me', icon: 'me' }
] as const

// A gold dot on Friends when someone joined with your link since you last looked.
const newFriend = ref(false)
async function checkFriends() {
  if (route.path === '/friends') {
    newFriend.value = false
    return
  }
  try {
    const { friends } = await $fetch<{ friends: { joinedAt: number }[] }>('/api/invite')
    const seen = Number(localStorage.getItem('friends-seen-at') ?? 0)
    newFriend.value = friends.some(f => f.joinedAt > seen)
  } catch {
    newFriend.value = false
  }
}
onMounted(checkFriends)
watch(() => route.path, checkFriends)
</script>

<template>
  <div class="flex h-[var(--app-height,100dvh)] justify-center bg-gradient-to-br from-blue-100 via-slate-100 to-sky-100 sm:p-6">
    <div class="flex w-full max-w-2xl flex-col overflow-hidden bg-white sm:rounded-3xl sm:shadow-2xl sm:shadow-blue-950/15">
      <div class="flex min-h-0 flex-1 flex-col">
        <slot />
      </div>

      <nav class="grid shrink-0 grid-cols-3 border-t border-slate-200 bg-white pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5" aria-label="Main">
        <NuxtLink
          v-for="t in tabs"
          :key="t.to"
          :to="t.to"
          class="relative flex flex-col items-center gap-0.5 rounded-xl py-1 text-xs font-medium transition"
          :class="route.path === t.to ? 'text-blue-600' : 'text-slate-500 hover:text-slate-700'"
          :aria-current="route.path === t.to ? 'page' : undefined"
        >
          <svg v-if="t.icon === 'chat'" viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
          <svg v-else-if="t.icon === 'friends'" viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1" /><path d="M19 8v6M16 11h6" /></svg>
          <svg v-else viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
          <span v-if="t.icon === 'friends' && newFriend" class="absolute left-1/2 top-0.5 ml-2 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white" aria-label="A friend joined" />
          {{ t.label }}
        </NuxtLink>
      </nav>
    </div>
  </div>
</template>
