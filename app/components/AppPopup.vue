<script setup lang="ts">
// Popups that ask people to install the app and turn on notifications.
// Notifications: asked on every visit until they're on ("Later" only closes it for this visit),
// on the chat page and the admin inbox. No site can turn them on by itself: the person must tap Allow.
// Install: asked once per visit; "Not now" hides it for 3 days.
const route = useRoute()
const { loggedIn } = useUserSession()
const { canInstall, browser, install } = useInstallApp()
const { state: notifyState, error, turnOn } = useNotifications()
const mode = usePopup()

const isAdmin = computed(() => route.path.startsWith('/admin'))
const appName = computed(() => isAdmin.value ? 'Kylie Admin' : 'Kylie Chat')
const inChat = computed(() => loggedIn.value && (route.path === '/chat' || route.path === '/admin'))
const busy = ref(false)

const SNOOZE_DAYS = 3
const snoozed = (kind: string) => Number(localStorage.getItem(`popup-snooze-${kind}`) ?? 0) > Date.now()
const askedThisVisit = (kind: string) => sessionStorage.getItem(`popup-asked-${kind}`) === '1'

function open(kind: 'install' | 'notify') {
  sessionStorage.setItem(`popup-asked-${kind}`, '1')
  mode.value = kind
}

function pick() {
  if (mode.value) return
  const needsNotify = !['on', 'hidden'].includes(notifyState.value)
  if (inChat.value && needsNotify && !askedThisVisit('notify')) return open('notify')
  // On iPhone the notifications popup already asks for the install.
  if (canInstall.value && notifyState.value !== 'install' && !snoozed('install') && !askedThisVisit('install')) open('install')
}

let timer: ReturnType<typeof setTimeout> | undefined
function pickSoon() {
  clearTimeout(timer)
  timer = setTimeout(pick, 1200) // let the page appear first
}
onMounted(pickSoon)
watch([() => route.path, notifyState, loggedIn], pickSoon)
onBeforeUnmount(() => clearTimeout(timer))

// Close the notifications popup by itself once they're on.
watch(notifyState, (s) => {
  if (s === 'on' && mode.value === 'notify') mode.value = null
})

function notNow() {
  localStorage.setItem('popup-snooze-install', String(Date.now() + SNOOZE_DAYS * 864e5))
  mode.value = null
}

async function onInstall() {
  const shown = await install()
  mode.value = shown ? null : 'steps'
}

async function onAllow() {
  busy.value = true
  try {
    await turnOn()
  } finally {
    busy.value = false
  }
}

const installed = computed(() => !canInstall.value)
</script>

<template>
  <Teleport to="body">
    <div
      v-if="mode"
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="popup-title"
    >
      <div class="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <!-- Notifications -->
        <template v-if="mode === 'notify'">
          <div class="flex items-center gap-3">
            <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
            </span>
            <div>
              <h2 id="popup-title" class="font-semibold text-slate-900">
                <template v-if="notifyState === 'blocked'">Notifications are blocked</template>
                <template v-else-if="notifyState === 'unsupported'">No notifications in this browser</template>
                <template v-else>Turn on notifications</template>
              </h2>
              <p class="text-sm text-slate-500">{{ isAdmin ? 'So you never miss a visitor.' : 'So you never miss a reply.' }}</p>
            </div>
          </div>

          <template v-if="notifyState === 'install'">
            <p class="mt-4 text-sm text-slate-700">On iPhone, notifications only work in the app. Add it to your Home Screen, open it from there, and tap Allow.</p>
            <InstallSteps :app-name="appName" class="mt-4" />
          </template>
          <p v-else-if="notifyState === 'blocked'" class="mt-4 text-sm text-slate-700">{{ unblockSteps(browser, installed) }}</p>
          <p v-else-if="notifyState === 'unsupported'" class="mt-4 text-sm text-slate-700">
            This browser can’t show notifications. If you opened the link inside another app (like Instagram or Facebook), open it in Chrome or Safari instead.
          </p>
          <p v-else class="mt-4 text-sm text-slate-700">Tap the button, then choose <strong>Allow</strong> when your phone asks.</p>

          <p v-if="error" class="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>

          <button
            v-if="notifyState === 'ask'"
            type="button"
            :disabled="busy"
            class="mt-6 w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            @click="onAllow"
          >
            {{ busy ? 'Please wait…' : 'Allow notifications' }}
          </button>
          <button type="button" class="mt-2 w-full rounded-xl py-3 font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800" @click="mode = null">
            {{ notifyState === 'ask' ? 'Later' : 'Got it' }}
          </button>
        </template>

        <!-- Install -->
        <template v-else>
          <div class="flex items-center gap-3">
            <img src="/icon-192.png" alt="" class="h-12 w-12 rounded-xl">
            <div>
              <h2 id="popup-title" class="font-semibold text-slate-900">Get the {{ appName }} app</h2>
              <p class="text-sm text-slate-500">Free, and it opens from your home screen.</p>
            </div>
          </div>

          <template v-if="mode === 'steps'">
            <InstallSteps :app-name="appName" class="mt-5" />
            <button type="button" class="mt-6 w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700" @click="mode = null">
              Got it
            </button>
          </template>
          <template v-else>
            <button type="button" class="mt-6 w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700" @click="onInstall">
              Install
            </button>
            <button type="button" class="mt-2 w-full rounded-xl py-3 font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800" @click="notNow">
              Not now
            </button>
          </template>
        </template>
      </div>
    </div>
  </Teleport>
</template>
