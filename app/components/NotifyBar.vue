<script setup lang="ts">
// "Turn on notifications" bar, shown to both the admin and visitors until it's on.
const { state, turnOn } = useNotifications()
const closed = ref(false)
const busy = ref(false)
const failed = ref(false)

async function onClick() {
  busy.value = true
  failed.value = false
  try {
    await turnOn()
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div v-if="state !== 'hidden' && !closed" class="flex items-center gap-3 border-b border-blue-100 bg-blue-50 px-4 py-2 text-sm text-slate-700">
    <p class="min-w-0 flex-1">
      <template v-if="failed">Couldn’t turn on notifications. Please try again, or use another browser.</template>
      <template v-else-if="state === 'ask'">Get told when a new message arrives.</template>
      <template v-else-if="state === 'install'">To get notifications on iPhone, tap Share, then “Add to Home Screen”, and open the app from there.</template>
      <template v-else>Notifications are blocked. Allow them for this site in your browser’s settings.</template>
    </p>
    <button
      v-if="state === 'ask'"
      type="button"
      :disabled="busy"
      class="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-700 disabled:opacity-60"
      @click="onClick"
    >
      {{ busy ? 'Please wait…' : 'Turn on' }}
    </button>
    <button type="button" class="shrink-0 px-1 text-slate-500 hover:text-slate-800" aria-label="Close" @click="closed = true">✕</button>
  </div>
</template>
