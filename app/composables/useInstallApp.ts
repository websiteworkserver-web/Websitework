// Lets visitors install the site as an app on their phone or computer.
//
// Chrome, Edge and Android hand us an "install" event we can trigger from our own button,
// but only after the visitor has clicked on the page and stayed a little while.
// Until then (and on iPhone, iPad, Safari and others) the button shows the steps instead.

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallBrowser = 'ios' | 'mac-safari' | 'android' | 'edge' | 'chrome' | 'other'

// Kept outside the function so every page shares the same state.
const promptEvent = shallowRef<InstallPromptEvent | null>(null)
const installed = ref(false)
const browser = ref<InstallBrowser>('other')
let started = false

function detectBrowser(): InstallBrowser {
  const ua = navigator.userAgent
  const isIos = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (isIos) return 'ios'
  if (/Android/.test(ua)) return 'android'
  if (/Edg\//.test(ua)) return 'edge'
  if (/Chrome|Chromium/.test(ua) && !/OPR|Firefox/.test(ua)) return 'chrome'
  if (/Safari/.test(ua) && /Macintosh/.test(ua) && !/Firefox/.test(ua)) return 'mac-safari'
  return 'other'
}

// Runs once when the site loads in the browser (see plugins/install.client.ts).
export function startInstallApp() {
  if (started) return
  started = true

  const standalone = window.matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
  installed.value = standalone
  browser.value = detectBrowser()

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
  // Show the button everywhere except inside the installed app itself.
  const canInstall = computed(() => !installed.value)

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

  return { canInstall, browser: readonly(browser), install }
}
