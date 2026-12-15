<script setup lang="ts">
// A visitor's conversation with the admin.
definePageMeta({ middleware: 'visitor' })

const { user, clear } = useUserSession()

async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/')
}
</script>

<template>
  <div class="flex h-dvh justify-center sm:p-6">
    <div class="flex w-full max-w-2xl flex-col overflow-hidden bg-white sm:rounded-2xl sm:shadow-xl sm:ring-1 sm:ring-slate-200">
      <header class="flex items-center gap-3 bg-blue-600 px-4 py-3 text-white">
        <div class="relative">
          <div class="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 font-semibold">A</div>
          <span class="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-blue-600" />
        </div>
        <div class="min-w-0 flex-1">
          <p class="font-semibold leading-tight">Admin</p>
          <p class="truncate text-xs text-blue-100">Chatting as {{ user?.name }}{{ user?.guest ? ' (guest)' : '' }}</p>
        </div>
        <button class="rounded-lg px-3 py-1.5 text-sm text-blue-50 hover:bg-white/15" @click="logout">
          {{ user?.guest ? 'Leave' : 'Log out' }}
        </button>
      </header>

      <ChatThread url="/api/messages" me="user" empty-text="Say hello 👋 — your message goes straight to the admin." />
    </div>
  </div>
</template>
