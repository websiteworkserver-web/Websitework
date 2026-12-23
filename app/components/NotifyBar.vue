<script setup lang="ts">
// The notifications bar on the chat page and the admin inbox.
// It can't be closed until notifications are on, because they matter: it's how people hear about new messages.
// Once on, the admin sees a slim green bar with a "Send a test" button.
const route = useRoute()
const { state, error, turnOn } = useNotifications()
const popup = usePopup()
const isAdmin = computed(() => route.path.startsWith('/admin'))
const busy = ref(false)
const testResult = ref('')

async function onTurnOn() {
  busy.value = true
  try {
    await turnOn()
  } finally {
    busy.value = false
  }
}

function openHelp() {
  popup.value = 'notify'
}

async function sendTest() {
  busy.value = true
  testResult.value = ''
  try {
    const { devices, sent } = await $fetch<{ devices: number, sent: number }>('/api/push/test', { method: 'POST' })
    if (!devices) testResult.value = 'No device has notifications on yet.'
    else if (!sent) testResult.value = 'Couldn’t send. Try turning notifications off and on again on this device.'
    else testResult.value = `Sent to ${sent} device${sent === 1 ? '' : 's'}. It should pop up in a few seconds.`
  } catch {
    testResult.value = 'Couldn’t reach the server. Try again.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div v-if="state === 'on' && isAdmin" class="flex items-center gap-3 border-b border-emerald-100 bg-emerald-50 px-4 py-2 text-sm text-emerald-900">
    <p class="min-w-0 flex-1">{{ testResult || 'Notifications are on for this device.' }}</p>
    <button type="button" :disabled="busy" class="shrink-0 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-60" @click="sendTest">
      {{ busy ? 'Sending…' : 'Send a test' }}
    </button>
  </div>

  <div v-else-if="state !== 'on' && state !== 'hidden'" class="flex items-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-950" role="alert">
    <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-amber-600" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
    <p class="min-w-0 flex-1">
      <template v-if="error">{{ error }}</template>
      <template v-else-if="state === 'ask'">
        <strong class="font-semibold">Notifications are off.</strong>
        {{ isAdmin ? 'Turn them on so you never miss a visitor.' : 'Turn them on so you never miss a reply.' }}
      </template>
      <template v-else-if="state === 'install'"><strong class="font-semibold">Notifications are off.</strong> On iPhone, add this app to your Home Screen first.</template>
      <template v-else-if="state === 'blocked'"><strong class="font-semibold">Notifications are blocked</strong> for this site.</template>
      <template v-else><strong class="font-semibold">This browser can’t get notifications.</strong> Open the site in Chrome or Safari.</template>
    </p>
    <button
      v-if="state === 'ask'"
      type="button"
      :disabled="busy"
      class="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-700 disabled:opacity-60"
      @click="onTurnOn"
    >
      {{ busy ? 'Please wait…' : 'Turn on' }}
    </button>
    <button
      v-else-if="state === 'install' || state === 'blocked'"
      type="button"
      class="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-700"
      @click="openHelp"
    >
      Show me how
    </button>
  </div>
</template>
