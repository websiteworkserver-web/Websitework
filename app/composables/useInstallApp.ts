// Lets visitors install the site as an app on their phone or computer.
//
// Chrome, Edge and Android hand us an "install" event we can trigger from our own button.
// iPhone, iPad and Safari on Mac don't, so for those we show the steps instead.

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type ManualSteps = 'ios' | 'mac-safari' | null

// Kept outside the function so every page shares the same state.
const promptEvent = shallowRef<InstallPromptEvent | null>(null)
const installed = ref(false)
const manualSteps = ref<ManualSteps>(null)
let started = false

function detectManualSteps(): ManualSteps {
  const ua = navigator.userAgent
  const isIos = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (isIos) return 'ios'
  const isSafari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/.test(ua)
  if (isSafari && /Macintosh/.test(ua)) return 'mac-safari'
  return null
}

// Runs once when the site loads in the browser (see plugins/install.client.ts).
export function startInstallApp() {
  if (started) return
  started = true

  const standalone = window.matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
  installed.value = standalone
  manualSteps.value = detectManualSteps()

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault() // stop the browser's own banner; our button shows instead
    promptEvent.value = event as InstallPromptEvent
  })
  window.addEventListener('appinstalled', () => {
    installed.value = true
    promptEvent.value = null
  })

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  }
}

export function useInstallApp() {
  // Show the button only when installing is actually possible here.
  const canInstall = computed(() => !installed.value && (!!promptEvent.value || !!manualSteps.value))

  // true = the browser's own Install box was shown; false = show our steps instead.
  async function install() {
    const event = promptEvent.value
    if (!event) return false
    await event.prompt()
    const { outcome } = await event.userChoice
    promptEvent.value = null // each event can only be used once
    if (outcome === 'accepted') installed.value = true
    return true
  }

  return { canInstall, manualSteps: readonly(manualSteps), install }
}
