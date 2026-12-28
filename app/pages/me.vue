<script setup lang="ts">
// Me tab: the player's photo, notifications, Kylie's hours, password, install and log out.
definePageMeta({ middleware: 'visitor', layout: 'player' })

const { clear, fetch: refreshSession } = useUserSession()
const { data: me, refresh: refreshMe } = await useFetch<{ name: string, username: string, photo: string | null, createdAt: number }>('/api/me', { key: 'me' })

const memberSince = computed(() => me.value ? new Date(me.value.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : '')

// ---- Photo ----
const photoOpen = ref(false)
const photoBusy = ref(false)
const photoError = ref('')
const cameraInput = ref<HTMLInputElement>()
const libraryInput = ref<HTMLInputElement>()

function openPhoto() {
  photoError.value = ''
  photoOpen.value = true
}

async function onPhotoPicked(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = '' // so picking the same picture again still works
  if (!file) return
  photoBusy.value = true
  photoError.value = ''
  try {
    const form = new FormData()
    form.append('photo', await squarePhoto(file))
    await $fetch('/api/me/photo', { method: 'POST', body: form })
    await refreshMe()
    photoOpen.value = false
  } catch (err) {
    photoError.value = err instanceof Error && !('data' in err) ? err.message : errorText(err)
  } finally {
    photoBusy.value = false
  }
}

async function removePhoto() {
  photoBusy.value = true
  photoError.value = ''
  try {
    await $fetch('/api/me/photo', { method: 'DELETE' })
    await refreshMe()
    photoOpen.value = false
  } catch (err) {
    photoError.value = errorText(err)
  } finally {
    photoBusy.value = false
  }
}

// ---- Notifications ----
const settingsOpen = ref(false)
const { state: notifyState } = useNotifications()
const { soundOn, setSound } = useSound()
const notifyText = computed(() => ({
  on: 'On for this phone',
  ask: 'Off. Tap to turn on',
  install: 'Off. Tap to see how to turn on',
  blocked: 'Blocked. Tap to see how to fix it',
  unsupported: 'Not available in this browser',
  hidden: 'Checking…'
}[notifyState.value]))

const testBusy = ref(false)
const testResult = ref('')
async function sendTest() {
  testBusy.value = true
  testResult.value = ''
  try {
    const { devices, sent } = await $fetch<{ devices: number, sent: number }>('/api/push/test', { method: 'POST' })
    if (!devices) testResult.value = 'Notifications aren’t on yet. Tap Notifications above to turn them on.'
    else if (!sent) testResult.value = 'Couldn’t send. Tap Notifications above and choose Reset.'
    else testResult.value = `Sent. It should pop up in a few seconds${sent > 1 ? ` on ${sent} devices` : ''}.`
  } catch {
    testResult.value = 'Couldn’t reach the server. Try again.'
  } finally {
    testBusy.value = false
  }
}

// ---- Change password ----
const passwordOpen = ref(false)
const current = ref('')
const password = ref('')
const confirm = ref('')
const passwordBusy = ref(false)
const passwordError = ref('')
const passwordDone = ref(false)

function openPassword() {
  current.value = password.value = confirm.value = ''
  passwordError.value = ''
  passwordDone.value = false
  passwordOpen.value = true
}

async function savePassword() {
  passwordError.value = ''
  if (password.value !== confirm.value) {
    passwordError.value = 'The two new passwords don’t match. Type the same new password twice.'
    return
  }
  passwordBusy.value = true
  try {
    await $fetch('/api/me/password', { method: 'POST', body: { current: current.value, password: password.value } })
    await refreshSession()
    passwordDone.value = true
  } catch (err) {
    passwordError.value = errorText(err)
  } finally {
    passwordBusy.value = false
  }
}

// ---- Install ----
const { canInstall, install } = useInstallApp()
const popup = usePopup()
async function onInstall() {
  const shown = await install()
  if (!shown) popup.value = 'steps'
}

// ---- Log out ----
async function logout() {
  await stopNotifications()
  await $fetch('/api/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/')
}

useHead({ title: 'Me · Kylie Chat' })
</script>

<template>
  <div class="min-h-0 flex-1 overflow-y-auto bg-slate-50">
    <!-- Profile -->
    <div class="flex items-center gap-4 px-5 pb-2 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <button type="button" class="relative shrink-0 rounded-full" aria-label="Change your photo" @click="openPhoto">
        <Avatar :name="me?.name ?? '?'" :photo="me?.photo" size="h-20 w-20 text-2xl" />
        <span class="absolute -bottom-0.5 -right-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white ring-[3px] ring-slate-50">
          <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
        </span>
      </button>
      <div class="min-w-0">
        <h1 class="truncate text-xl font-semibold text-slate-900">{{ me?.name }}</h1>
        <p class="truncate text-[15px] text-slate-500">@{{ me?.username }}</p>
        <p class="text-[13px] text-slate-500">Member since {{ memberSince }}</p>
      </div>
    </div>

    <section class="px-4 pb-8">
      <!-- Notifications -->
      <h2 class="mb-2 mt-6 px-1 text-sm font-semibold uppercase tracking-wide text-slate-500">Notifications</h2>
      <div class="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <button type="button" class="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-slate-50" @click="settingsOpen = true">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
          </span>
          <span class="min-w-0 flex-1">
            <span class="block font-medium text-slate-900">Notifications</span>
            <ClientOnly><span class="block text-[13px]" :class="notifyState === 'on' ? 'text-emerald-700' : notifyState === 'blocked' ? 'text-red-700' : 'text-slate-500'">{{ notifyText }}</span></ClientOnly>
          </span>
          <span class="text-xl text-slate-400" aria-hidden="true">›</span>
        </button>

        <div class="flex items-center gap-3 px-4 py-3.5">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /></svg>
          </span>
          <span id="sound-label" class="min-w-0 flex-1">
            <span class="block font-medium text-slate-900">Message sound</span>
            <span class="block text-[13px] text-slate-500">A ding when Kylie replies while the app is open</span>
          </span>
          <ClientOnly>
            <button
              type="button"
              role="switch"
              :aria-checked="soundOn"
              aria-labelledby="sound-label"
              class="relative h-8 w-[52px] shrink-0 rounded-full transition"
              :class="soundOn ? 'bg-blue-600' : 'bg-slate-300'"
              @click="setSound(!soundOn)"
            >
              <span class="absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all" :class="soundOn ? 'left-[24px]' : 'left-1'" />
            </button>
          </ClientOnly>
        </div>

        <button type="button" :disabled="testBusy" class="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-slate-50 disabled:opacity-60" @click="sendTest">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
          </span>
          <span class="min-w-0 flex-1">
            <span class="block font-medium text-slate-900">{{ testBusy ? 'Sending…' : 'Send me a test notification' }}</span>
            <span v-if="testResult" class="block text-[13px] text-slate-600" role="status">{{ testResult }}</span>
          </span>
          <span class="text-xl text-slate-400" aria-hidden="true">›</span>
        </button>
      </div>

      <!-- Kylie's hours -->
      <h2 class="mb-2 mt-6 px-1 text-sm font-semibold uppercase tracking-wide text-slate-500">Kylie’s hours</h2>
      <div class="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5">
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
          <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
        </span>
        <div>
          <p class="font-semibold text-emerald-900">Open 24/7</p>
          <p class="text-sm text-emerald-900/80">Kylie is here any time, day or night, every day of the week.</p>
        </div>
      </div>

      <!-- Account -->
      <h2 class="mb-2 mt-6 px-1 text-sm font-semibold uppercase tracking-wide text-slate-500">Account</h2>
      <div class="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <button type="button" class="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-slate-50" @click="openPassword">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          </span>
          <span class="min-w-0 flex-1 font-medium text-slate-900">Change password</span>
          <span class="text-xl text-slate-400" aria-hidden="true">›</span>
        </button>
        <ClientOnly>
          <button v-if="canInstall" type="button" class="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-slate-50" @click="onInstall">
            <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></svg>
            </span>
            <span class="min-w-0 flex-1">
              <span class="block font-medium text-slate-900">Add to home screen</span>
              <span class="block text-[13px] text-slate-500">Open Kylie Chat like an app</span>
            </span>
            <span class="text-xl text-slate-400" aria-hidden="true">›</span>
          </button>
        </ClientOnly>
      </div>

      <button type="button" class="mt-6 w-full rounded-2xl border border-slate-200 bg-white py-3.5 font-semibold text-red-600 hover:bg-red-50" @click="logout">
        Log out
      </button>
    </section>
  </div>

  <ClientOnly><NotifySettings v-model="settingsOpen" /></ClientOnly>

  <!-- Photo: take one, choose one, or remove it -->
  <Teleport to="body">
    <div
      v-if="photoOpen"
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-title"
      @click.self="photoOpen = false"
      @keydown.esc="photoOpen = false"
    >
      <div class="w-full max-w-sm rounded-3xl bg-white p-5 text-center shadow-2xl">
        <Avatar :name="me?.name ?? '?'" :photo="me?.photo" size="mx-auto h-24 w-24 text-3xl" />
        <h2 id="photo-title" class="mt-3 text-lg font-semibold text-slate-900">Your photo</h2>
        <p class="text-sm text-slate-500">Only you and Kylie’s team can see it.</p>

        <p v-if="photoError" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-left text-sm text-red-700">{{ photoError }}</p>
        <p v-if="photoBusy" class="mt-3 text-sm text-slate-500" role="status">Saving…</p>

        <input ref="cameraInput" type="file" accept="image/*" capture="user" class="hidden" @change="onPhotoPicked">
        <input ref="libraryInput" type="file" accept="image/*" class="hidden" @change="onPhotoPicked">

        <div class="mt-4 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 text-left">
          <button type="button" :disabled="photoBusy" class="flex w-full items-center gap-3 px-4 py-3.5 hover:bg-slate-50 disabled:opacity-60" @click="cameraInput?.click()">
            <svg viewBox="0 0 24 24" class="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
            <span class="font-medium text-slate-900">Take a photo</span>
          </button>
          <button type="button" :disabled="photoBusy" class="flex w-full items-center gap-3 px-4 py-3.5 hover:bg-slate-50 disabled:opacity-60" @click="libraryInput?.click()">
            <svg viewBox="0 0 24 24" class="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></svg>
            <span class="font-medium text-slate-900">Choose from your photos</span>
          </button>
          <button v-if="me?.photo" type="button" :disabled="photoBusy" class="flex w-full items-center gap-3 px-4 py-3.5 hover:bg-red-50 disabled:opacity-60" @click="removePhoto">
            <svg viewBox="0 0 24 24" class="h-5 w-5 text-red-600" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></svg>
            <span class="font-medium text-red-600">Remove photo</span>
          </button>
        </div>

        <button type="button" class="mt-3 w-full rounded-xl py-3 font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800" @click="photoOpen = false">Cancel</button>
      </div>
    </div>
  </Teleport>

  <!-- Change password -->
  <Teleport to="body">
    <div
      v-if="passwordOpen"
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="password-title"
      @click.self="passwordOpen = false"
      @keydown.esc="passwordOpen = false"
    >
      <div class="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
        <template v-if="passwordDone">
          <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
          </span>
          <h2 id="password-title" class="mt-3 text-center text-lg font-semibold text-slate-900">Password changed</h2>
          <p class="mt-1 text-center text-sm text-slate-500">Use your new password next time. Any other phones logged in to your account were logged out.</p>
          <button type="button" class="mt-5 w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700" @click="passwordOpen = false">Done</button>
        </template>
        <form v-else class="space-y-4" @submit.prevent="savePassword">
          <h2 id="password-title" class="text-lg font-semibold text-slate-900">Change password</h2>
          <TextField v-model="current" label="Current password" type="password" autocomplete="current-password" />
          <TextField v-model="password" label="New password" type="password" autocomplete="new-password" hint="At least 6 characters" />
          <TextField v-model="confirm" label="Confirm new password" type="password" autocomplete="new-password" />
          <p v-if="passwordError" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ passwordError }}</p>
          <button type="submit" :disabled="passwordBusy" class="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
            {{ passwordBusy ? 'Saving…' : 'Save new password' }}
          </button>
          <button type="button" class="w-full rounded-xl py-2.5 font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800" @click="passwordOpen = false">Cancel</button>
        </form>
      </div>
    </div>
  </Teleport>
</template>
