<script setup lang="ts">
// Notification settings, opened from the bell in the header (visitors and admin).
// Shows whether notifications are on, the in-app sound switch, a test button,
// and how to make the phone itself pop up and play a sound.
const open = defineModel<boolean>({ default: false })

const route = useRoute()
const { state, error, turnOn, reset } = useNotifications()
const { soundOn, setSound } = useSound()
const { browser, canInstall } = useInstallApp()
const popup = usePopup()

const isAdmin = computed(() => route.path.startsWith('/admin'))
const appName = computed(() => isAdmin.value ? 'Kylie Admin' : 'Kylie Chat')
const installed = computed(() => !canInstall.value)
const busy = ref(false)
const testResult = ref('')

const status = computed(() => ({
  on: { text: 'On', tone: 'text-emerald-700 bg-emerald-50' },
  ask: { text: 'Off', tone: 'text-amber-800 bg-amber-50' },
  install: { text: 'Off', tone: 'text-amber-800 bg-amber-50' },
  blocked: { text: 'Blocked', tone: 'text-red-700 bg-red-50' },
  unsupported: { text: 'Not available', tone: 'text-slate-600 bg-slate-100' },
  hidden: { text: 'Checking…', tone: 'text-slate-600 bg-slate-100' }
}[state.value]))

async function onTurnOn() {
  busy.value = true
  try {
    await turnOn()
  } finally {
    busy.value = false
  }
}

async function sendTest() {
  busy.value = true
  testResult.value = ''
  try {
    const { devices, sent } = await $fetch<{ devices: number, sent: number }>('/api/push/test', { method: 'POST' })
    if (!devices) testResult.value = 'No device has notifications on yet.'
    else if (!sent) testResult.value = 'Couldn’t send. Turn notifications off and on again on this device.'
    else testResult.value = `Sent. It should pop up in a few seconds${sent > 1 ? ` on ${sent} devices` : ''}.`
  } catch {
    testResult.value = 'Couldn’t reach the server. Try again.'
  } finally {
    busy.value = false
  }
}

const details = ref<Awaited<ReturnType<typeof notifyDetails>>>([])
async function loadDetails() {
  details.value = await notifyDetails().catch(() => [])
}
watch(open, (o) => { if (o) loadDetails() })

async function onReset() {
  busy.value = true
  testResult.value = ''
  try {
    await reset()
    await loadDetails()
    if (state.value === 'on') testResult.value = 'Reset done. Now tap “Send me a test notification”.'
  } finally {
    busy.value = false
  }
}

function showHelp() {
  open.value = false
  popup.value = 'notify'
}

// How to make notifications pop up on screen with a sound, for this phone.
const phoneSteps = computed(() => {
  if (browser.value === 'ios') {
    return [
      'Open your iPhone’s Settings, then Notifications.',
      `Tap ${appName.value}.`,
      'Turn on Allow Notifications and Sounds.',
      'Under Alerts, tick Lock Screen, Notification Centre and Banners.',
      'Make sure Focus or Silent mode isn’t on, or you won’t hear it.'
    ]
  }
  if (browser.value === 'android') {
    return installed.value
      ? [
          `Press and hold the ${appName.value} icon, then tap App info.`,
          'Tap Notifications and turn them on.',
          'Tap each type listed there, choose Alert (or Default), and turn on Pop on screen and Sound.',
          'Make sure Do Not Disturb isn’t on.'
        ]
      : [
          'Open your phone’s Settings, then Apps, then Chrome, then Notifications.',
          'Find this site under Sites, choose Alert (or Default), and turn on Pop on screen and Sound.',
          `For the best results, install ${appName.value} on your home screen.`
        ]
  }
  return [
    'Your computer decides how notifications look and sound.',
    'On Mac: System Settings, Notifications, choose your browser, and turn on Alerts and Play sound.',
    'On Windows: Settings, System, Notifications, choose your browser, and turn on sound.'
  ]
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      @click.self="open = false"
    >
      <div class="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div class="flex items-center justify-between">
          <h2 id="settings-title" class="text-lg font-semibold text-slate-900">Notifications</h2>
          <button type="button" class="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Close" @click="open = false">✕</button>
        </div>

        <!-- On or off -->
        <div class="mt-4 rounded-xl border border-slate-200 p-4">
          <div class="flex items-center justify-between gap-3">
            <div>
              <p class="font-medium text-slate-900">Notifications on this device</p>
              <p class="text-sm text-slate-500">New messages show on your phone, even with the app closed.</p>
            </div>
            <span class="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold" :class="status.tone">{{ status.text }}</span>
          </div>
          <p v-if="error" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
          <button
            v-if="state === 'ask'"
            type="button"
            :disabled="busy"
            class="mt-3 w-full rounded-xl bg-blue-600 py-2.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            @click="onTurnOn"
          >
            {{ busy ? 'Please wait…' : 'Turn on notifications' }}
          </button>
          <button
            v-else-if="state === 'install' || state === 'blocked' || state === 'unsupported'"
            type="button"
            class="mt-3 w-full rounded-xl bg-blue-600 py-2.5 font-semibold text-white hover:bg-blue-700"
            @click="showHelp"
          >
            Show me how to turn them on
          </button>
          <template v-else-if="state === 'on'">
            <button
              type="button"
              :disabled="busy"
              class="mt-3 w-full rounded-xl border border-slate-300 py-2.5 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              @click="sendTest"
            >
              {{ busy ? 'Sending…' : 'Send me a test notification' }}
            </button>
            <p v-if="testResult" class="mt-2 text-sm text-slate-600">{{ testResult }}</p>
          </template>
        </div>

        <!-- In-app sound -->
        <label class="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
          <span>
            <span class="block font-medium text-slate-900">Message sound in the app</span>
            <span class="block text-sm text-slate-500">A soft ding when a message arrives while the app is open.</span>
          </span>
          <input
            type="checkbox"
            class="peer sr-only"
            :checked="soundOn"
            @change="setSound(($event.target as HTMLInputElement).checked)"
          >
          <span class="relative h-7 w-12 shrink-0 rounded-full bg-slate-300 transition peer-checked:bg-blue-600 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-400 after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
        </label>

        <!-- What this device reports, to spot problems -->
        <details class="mt-3 rounded-xl border border-slate-200 p-4">
          <summary class="cursor-pointer font-medium text-slate-900">Not getting notifications?</summary>
          <dl class="mt-3 space-y-1.5 text-sm">
            <div v-for="row in details" :key="row.label" class="flex justify-between gap-3">
              <dt class="text-slate-500">{{ row.label }}</dt>
              <dd class="font-medium" :class="row.ok ? 'text-emerald-700' : 'text-red-600'">{{ row.value }}</dd>
            </div>
          </dl>
          <p class="mt-3 text-sm text-slate-500">Anything in red is the problem. Reset gives this device a fresh start.</p>
          <button
            type="button"
            :disabled="busy"
            class="mt-3 w-full rounded-xl border border-slate-300 py-2.5 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
            @click="onReset"
          >
            {{ busy ? 'Please wait…' : 'Reset notifications on this device' }}
          </button>
        </details>

        <!-- Phone settings -->
        <details class="mt-3 rounded-xl border border-slate-200 p-4">
          <summary class="cursor-pointer font-medium text-slate-900">Pop-up and sound on your phone</summary>
          <p class="mt-2 text-sm text-slate-500">When the app is closed, your phone decides the sound and whether it pops up. Websites can’t change this, so set it once here:</p>
          <ol class="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
            <li v-for="(step, i) in phoneSteps" :key="i">{{ step }}</li>
          </ol>
        </details>
      </div>
    </div>
  </Teleport>
</template>
