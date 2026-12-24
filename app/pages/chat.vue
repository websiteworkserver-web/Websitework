<script setup lang="ts">
// A visitor's conversation with the admin, who visitors know as Kylie.
definePageMeta({ middleware: 'visitor' })

const { user, clear } = useUserSession()

const { data: days } = await useFetch('/api/erase-days')
const notice = computed(() => {
  const { pictures = 0, messages = 0 } = days.value ?? {}
  // A picture goes with its message, so it never outlives the message.
  const pictureDays = pictures && messages ? Math.min(pictures, messages) : pictures || messages
  if (!pictureDays) return ''
  const rest = messages ? ` and messages after ${messages} days` : ''
  return `Pictures and voice messages are normally erased after ${pictureDays} days${rest}. Save anything you need.`
})

const settingsOpen = ref(false)
const inviteOpen = ref(false)
useClearOnOpen()

async function logout() {
  await stopNotifications()
  await $fetch('/api/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/')
}
</script>

<template>
  <div class="flex h-[var(--app-height,100dvh)] justify-center bg-gradient-to-br from-blue-100 via-slate-100 to-sky-100 sm:p-6">
    <div class="flex w-full max-w-2xl flex-col overflow-hidden bg-white sm:rounded-3xl sm:shadow-2xl sm:shadow-blue-950/15">
      <header class="flex items-center gap-3 bg-blue-600 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
        <div class="relative">
          <div class="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 font-semibold">K</div>
          <span class="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-blue-600" />
        </div>
        <div class="min-w-0 flex-1">
          <p class="font-semibold leading-tight">Kylie</p>
          <p class="truncate text-xs text-blue-100">Chatting as {{ user?.name }}</p>
        </div>
        <button class="flex items-center gap-1.5 rounded-full bg-white/15 p-2.5 text-sm font-medium text-white hover:bg-white/25 sm:px-3.5 sm:py-2" aria-label="Invite a friend" @click="inviteOpen = true">
          <svg viewBox="0 0 24 24" class="h-5 w-5 sm:h-[18px] sm:w-[18px]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1" /><path d="M19 8v6M16 11h6" /></svg>
          <span class="hidden sm:inline">Invite</span>
        </button>
        <button class="rounded-full p-2.5 text-blue-50 hover:bg-white/15" aria-label="Notification settings" @click="settingsOpen = true">
          <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
        </button>
        <button class="rounded-full px-4 py-2.5 text-sm text-blue-50 hover:bg-white/15" @click="logout">
          Log out
        </button>
      </header>

      <NotifyBar />
      <ClientOnly><NotifySettings v-model="settingsOpen" /></ClientOnly>
      <ClientOnly><InviteFriend v-model="inviteOpen" /></ClientOnly>
      <p v-if="notice" class="border-b border-slate-100 bg-white px-4 py-2 text-balance text-center text-xs text-slate-500">{{ notice }}</p>
      <ChatThread url="/api/messages" me="user" other-name="Kylie" empty-title="Say hello" empty-text="Only you and Kylie can see this chat." />
    </div>
  </div>
</template>
