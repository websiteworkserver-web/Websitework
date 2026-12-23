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

// The steps to install by hand, for browsers that have no Install box we can open (such as iPhone).
export function useInstallSteps(appName: string) {
  const { browser } = useInstallApp()
  const done = `${appName} now opens from its own icon, like any app.`
  return computed(() => {
    switch (browser.value) {
      case 'ios':
        return [
          { icon: 'share', text: 'Tap the Share button in your browser’s toolbar.' },
          { icon: 'plus', text: 'Scroll down and tap “Add to Home Screen”.' },
          { icon: 'check', text: `Tap “Add”. ${done}` }
        ]
      case 'mac-safari':
        return [
          { icon: 'share', text: 'Click the Share button in Safari’s toolbar, or open the File menu.' },
          { icon: 'dock', text: 'Choose “Add to Dock”.' },
          { icon: 'check', text: `Click “Add”. ${done}` }
        ]
      case 'android':
        return [
          { icon: 'menu', text: 'Tap the ⋮ menu at the top right of your browser.' },
          { icon: 'plus', text: 'Tap “Install app” or “Add to Home screen”.' },
          { icon: 'check', text: `Tap “Install”. ${done}` }
        ]
      case 'edge':
        return [
          { icon: 'install', text: 'Click the install icon at the right end of the address bar.' },
          { icon: 'menu', text: 'No icon? Open the ⋯ menu, then Apps, then “Install this site as an app”.' },
          { icon: 'check', text: `Click “Install”. ${done}` }
        ]
      case 'chrome':
        return [
          { icon: 'install', text: 'Click the install icon at the right end of the address bar.' },
          { icon: 'menu', text: 'No icon? Open the ⋮ menu, then “Cast, save and share”, then “Install page as app”.' },
          { icon: 'check', text: `Click “Install”. ${done}` }
        ]
      default:
        return [
          { icon: 'menu', text: 'Open your browser’s menu and look for “Install” or “Add to Home Screen”.' },
          { icon: 'install', text: 'Don’t see it? Open this page in Chrome, Edge or Safari instead.' },
          { icon: 'check', text: `Confirm, and ${done.charAt(0).toLowerCase()}${done.slice(1)}` }
        ]
    }
  })
}
