// Turns phone / computer notifications on and off for this device.

// on = working; ask = can be turned on; install = iPhone needs the app installed first;
// blocked = refused in the browser; unsupported = this browser can't get notifications at all.
// hidden = not decided yet (still checking, or not in a browser).
export type NotifyState = 'hidden' | 'on' | 'ask' | 'install' | 'blocked' | 'unsupported'

function toBytes(key: string) {
  const text = atob(key.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(text, c => c.charCodeAt(0))
}

// The admin pages get their own background script, covering only /admin like the Kylie Admin app.
// Android only shows a notification as coming from an installed app when the script's area
// fits inside the app's area; with one script for the whole site, admin notifications reached Chrome only.
export function workerScope() {
  return location.pathname.startsWith('/admin') ? '/admin' : '/'
}

// Registers this side's background script and waits until it's running.
export async function registerWorker() {
  const registration = await navigator.serviceWorker.register('/sw.js', { scope: workerScope() })
  if (registration.active) return registration
  const worker = registration.installing ?? registration.waiting
  await new Promise<void>((resolve) => {
    if (!worker) return resolve()
    worker.addEventListener('statechange', () => { if (worker.state === 'activated') resolve() })
  })
  return registration
}

// The background script for the page that's open now.
const currentWorker = () => navigator.serviceWorker.getRegistration(workerScope())

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

// Each step fails with a message a person can act on.
async function saveDevice() {
  let key: string
  try {
    key = (await $fetch<{ key: string }>('/api/push/key')).key
  } catch {
    throw new Error('Couldn’t reach the server. Check your internet and try again.')
  }
  const bytes = toBytes(key)

  let pushManager: PushManager
  try {
    pushManager = (await withTimeout(registerWorker(), 10_000)).pushManager
  } catch {
    throw new Error('This browser didn’t finish setting up. Reload the page and try again.')
  }

  let device: PushSubscription | null
  try {
    device = await pushManager.getSubscription()
    const current = device?.options.applicationServerKey
    if (device && current && new Uint8Array(current).join() !== bytes.join()) {
      await device.unsubscribe() // made with an older key of this site
      device = null
    }
    device ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes })
  } catch {
    throw new Error('This browser can’t get notifications. Open the site in Chrome or Safari, or turn on push messaging in this browser’s settings.')
  }

  try {
    await $fetch('/api/push/device', { method: 'POST', body: device.toJSON() })
  } catch {
    throw new Error('Couldn’t save this device. Check your internet and try again.')
  }

  // The admin used to share the whole-site script. Drop that old address, or the phone gets everything twice.
  if (workerScope() === '/admin') await forgetSiteWideDevice()
}

async function forgetSiteWideDevice() {
  try {
    const old = await (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription()
    if (old) await $fetch('/api/push/device', { method: 'DELETE', body: { endpoint: old.endpoint } })
  } catch {
    // not important
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number) {
  return Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))])
}

// Shared, so the popup and the bar agree.
const state = ref<NotifyState>('hidden')
const error = ref('')
let checking: Promise<void> | null = null

// Works out where this device stands, and quietly re-saves it when already allowed
// (devices sometimes get a new address, and this keeps the server up to date).
async function check(loggedIn: boolean, isIos: boolean, installed: boolean) {
  if (!supported()) {
    state.value = isIos && !installed ? 'install' : 'unsupported'
    return
  }
  if (Notification.permission === 'denied') {
    state.value = 'blocked'
    return
  }
  if (Notification.permission === 'default' || !loggedIn) {
    state.value = 'ask'
    return
  }
  // Already allowed: no need to ask again, just make sure the server has this device.
  // Stay quiet while that happens, so the popup doesn't flash up for a moment.
  if (state.value !== 'on') state.value = 'hidden'
  try {
    await saveDevice()
    state.value = 'on'
    error.value = ''
  } catch (err) {
    state.value = 'ask'
    error.value = (err as Error).message
  }
}

export function useNotifications() {
  const { browser, canInstall } = useInstallApp()
  const { loggedIn } = useUserSession()

  onMounted(() => {
    checking ??= check(loggedIn.value, browser.value === 'ios', !canInstall.value).finally(() => { checking = null })
  })

  // Must run from a tap: browsers only show their question then.
  async function turnOn() {
    error.value = ''
    if (!supported()) return
    const answer = await Notification.requestPermission()
    if (answer === 'denied') {
      state.value = 'blocked'
      return
    }
    if (answer !== 'granted') return // closed the question without answering
    try {
      await saveDevice()
      state.value = 'on'
    } catch (err) {
      error.value = (err as Error).message
    }
  }

  // Starts this device over: drops its old notification address and makes a fresh one.
  // Fixes a phone that says notifications are on but never gets them.
  async function reset() {
    error.value = ''
    try {
      const registration = await currentWorker()
      const old = await registration?.pushManager.getSubscription()
      if (old) {
        await $fetch('/api/push/device', { method: 'DELETE', body: { endpoint: old.endpoint } }).catch(() => {})
        await old.unsubscribe()
      }
      await registration?.update().catch(() => {}) // also pick up the newest background script
    } catch {
      // carry on and make a new one anyway
    }
    await turnOn()
  }

  return { state: readonly(state), error: readonly(error), turnOn, reset }
}

// What this device reports, shown under "Details" so problems can be spotted.
export async function notifyDetails() {
  const rows: { label: string, value: string, ok: boolean }[] = []
  const installed = window.matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
  rows.push({ label: 'Opened as', value: installed ? 'Installed app' : 'Browser', ok: true })
  if (!supported()) {
    rows.push({ label: 'Notifications', value: 'Not supported here', ok: false })
    return rows
  }
  const permission = Notification.permission
  rows.push({ label: 'Permission', value: { granted: 'Allowed', denied: 'Blocked', default: 'Not asked yet' }[permission], ok: permission === 'granted' })
  const registration = await currentWorker()
  rows.push({ label: 'Background worker', value: registration?.active ? 'Running' : 'Missing', ok: !!registration?.active })
  const device = await registration?.pushManager.getSubscription()
  rows.push({ label: 'Push address', value: device ? 'Yes' : 'None', ok: !!device })
  try {
    const { saved, devices } = await $fetch<{ saved: boolean, devices: number }>('/api/push/check', { method: 'POST', body: { endpoint: device?.endpoint ?? '' } })
    rows.push({ label: 'Saved on server', value: saved ? 'Yes' : 'No', ok: saved })
    rows.push({ label: 'Your devices with notifications', value: String(devices), ok: devices > 0 })
  } catch {
    rows.push({ label: 'Saved on server', value: 'Couldn’t check', ok: false })
  }
  return rows
}

// How to un-block notifications, for the browser this is.
export function unblockSteps(browser: string, installed: boolean) {
  if (browser === 'ios') return 'Open your iPhone’s Settings, tap Notifications, find this app, and turn on Allow Notifications.'
  if (browser === 'android' && installed) return 'Press and hold the app icon, tap App info, then Notifications, and turn them on.'
  if (browser === 'android') return 'Tap the icon left of the web address, then Permissions or Notifications, and choose Allow. Then reload.'
  if (browser === 'mac-safari') return 'Open Safari’s Settings, then Websites, then Notifications, and set this site to Allow. Then reload.'
  return 'Click the icon left of the web address, set Notifications to Allow, then reload the page.'
}

// On log out, so the next person on this device doesn't get someone else's notifications.
// Only this person's link to the device is removed: the phone keeps its permission,
// so the next login turns notifications back on without asking again.
export async function stopNotifications() {
  try {
    if (!supported()) return
    const registration = await currentWorker()
    const device = await registration?.pushManager.getSubscription()
    if (device) await $fetch('/api/push/device', { method: 'DELETE', body: { endpoint: device.endpoint } })
    if (workerScope() === '/admin') await forgetSiteWideDevice()
  } catch {
    // logging out matters more
  }
  state.value = 'hidden'
}

// When the chat is on screen, clear its notifications and the number on the app icon (like Messenger).
export function useClearOnOpen() {
  if (import.meta.server) return
  function clear() {
    if (document.visibilityState !== 'visible' || !('serviceWorker' in navigator)) return
    currentWorker().then(r => r?.active?.postMessage('chat-opened')).catch(() => {})
    if ('clearAppBadge' in navigator) navigator.clearAppBadge().catch(() => {})
  }
  onMounted(() => {
    clear()
    document.addEventListener('visibilitychange', clear)
  })
  onBeforeUnmount(() => document.removeEventListener('visibilitychange', clear))
}
