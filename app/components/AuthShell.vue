<script setup lang="ts">
// The blue background + centred white card used on the welcome and admin login pages.
defineProps<{ title: string, subtitle?: string }>()
</script>

<template>
  <div class="flex min-h-full flex-col bg-gradient-to-br from-blue-600 via-blue-500 to-sky-400">
    <!-- Optional bar across the top (the welcome page puts the install button here) -->
    <slot name="top" />

    <div class="flex flex-1 items-center justify-center px-4 py-10">
      <div class="w-full max-w-md">
        <div class="mb-6 flex items-center justify-center gap-2 text-white">
          <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
            <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
            </svg>
          </div>
          <span class="text-xl font-semibold tracking-tight">Kylie Chat</span>
        </div>

        <div class="rounded-2xl bg-white p-6 shadow-xl shadow-blue-900/20 sm:p-8">
          <h1 class="text-xl font-semibold text-slate-900">{{ title }}</h1>
          <p v-if="subtitle" class="mt-1 text-sm text-slate-500">{{ subtitle }}</p>
          <div class="mt-6">
            <slot />
          </div>
        </div>

        <div class="mt-5 text-center text-sm text-white/90">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </div>
</template>
