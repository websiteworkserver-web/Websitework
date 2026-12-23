<script setup lang="ts">
// A popup that asks once per visit: first "Install the app", then (once logged in) "Turn on notifications".
// "Not now" hides that question for 3 days on this device.
// Notifications always need the person's own tap on the browser's Allow box: no site can turn them on by itself.
const route = useRoute()
const { loggedIn } = useUserSession()
const { canInstall, browser, install } = useInstallApp()
const { state: notifyState, turnOn } = useNotifications()

const isAdmin = computed(() => route.path.startsWith('/admin'))
const appName = computed(() => isAdmin.value ? 'Kylie Admin' : 'Kylie Chat')

type Mode = 'install' | 'steps' | 'notify' | null
const mode = ref<Mode>(null)
const busy = ref(false)
const failed = ref(false)

const SNOOZE_DAYS = 3
const snoozed = (kind: string) => Number(localStorage.getItem(`popup-snooze-${kind}`) ?? 0) > Date.now()
const askedThisVisit = (kind: string) => sessionStorage.getItem(`popup-asked-${kind}`) === '1'

function open(kind: 'install' | 'notify') {
  sessionStorage.setItem(`popup-asked-${kind}`, '1')
  failed.value = false
  mode.value = kind
}

function pick() {
  if (mode.value) return
  if (canInstall.value && !snoozed('install') && !askedThisVisit('install')) return open('install')
  // On iPhone, notifications only work in the installed app, so the install question covers it.
  const inChat = loggedIn.value && (route.path === '/chat' || route.path === '/admin')
  if (inChat && notifyState.value === 'ask' && !snoozed('notify') && !askedThisVisit('notify')) open('notify')
}

let timer: ReturnType<typeof setTimeout> | undefined
function pickSoon() {
  clearTimeout(timer)
  timer = setTimeout(pick, 1500) // let the page appear first
}
onMounted(pickSoon)
watch(() => route.path, pickSoon)
onBeforeUnmount(() => clearTimeout(timer))

function notNow() {
  const kind = mode.value === 'notify' ? 'notify' : 'install'
  localStorage.setItem(`popup-snooze-${kind}`, String(Date.now() + SNOOZE_DAYS * 864e5))
  mode.value = null
}

async function onInstall() {
  const shown = await install()
  if (shown) mode.value = null
  else mode.value = 'steps'
}

async function onAllow() {
  busy.value = true
  failed.value = false
  try {
    await turnOn()
    mode.value = null
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}

const iosNote = computed(() => browser.value === 'ios' && mode.value === 'install')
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
        <div class="flex items-center gap-3">
          <img v-if="mode !== 'notify'" src="/icon-192.png" alt="" class="h-12 w-12 rounded-xl">
          <span v-else class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
          </span>
          <div>
            <h2 id="popup-title" class="font-semibold text-slate-900">
              <template v-if="mode === 'notify'">Turn on notifications?</template>
              <template v-else>Get the {{ appName }} app</template>
            </h2>
            <p class="text-sm text-slate-500">
              <template v-if="mode === 'notify'">{{ isAdmin ? 'Know the moment a visitor writes.' : 'Know the moment you get a reply.' }}</template>
              <template v-else>Free, and it opens from your home screen.</template>
            </p>
          </div>
        </div>

        <template v-if="mode === 'steps'">
          <InstallSteps :app-name="appName" class="mt-5" />
          <button type="button" class="mt-6 w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700" @click="mode = null">
            Got it
          </button>
        </template>

        <template v-else>
          <p v-if="iosNote" class="mt-4 text-sm text-slate-600">On iPhone, the app is also how you get notifications.</p>
          <p v-if="failed" class="mt-4 text-sm text-red-600">Couldn’t turn on notifications. Please try again, or use another browser.</p>
          <button
            type="button"
            :disabled="busy"
            class="mt-6 w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            @click="mode === 'notify' ? onAllow() : onInstall()"
          >
            <template v-if="busy">Please wait…</template>
            <template v-else-if="mode === 'notify'">Allow notifications</template>
            <template v-else>Install</template>
          </button>
          <button type="button" class="mt-2 w-full rounded-xl py-3 font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800" @click="notNow">
            Not now
          </button>
        </template>
      </div>
    </div>
  </Teleport>
</template>
