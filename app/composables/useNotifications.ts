// Turns phone / computer notifications on and off for this device.

// ask = can be turned on, install = iPhone needs the app installed first, blocked = refused in the browser
export type NotifyState = 'hidden' | 'ask' | 'install' | 'blocked'

function toBytes(key: string) {
  const text = atob(key.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(text, c => c.charCodeAt(0))
}

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function saveDevice() {
  const { key } = await $fetch<{ key: string }>('/api/push/key')
  const bytes = toBytes(key)
  const { pushManager } = await navigator.serviceWorker.ready

  let device = await pushManager.getSubscription()
  const current = device?.options.applicationServerKey
  if (device && current && new Uint8Array(current).join() !== bytes.join()) {
    await device.unsubscribe() // made with an older key of this site
    device = null
  }
  device ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes })
  await $fetch('/api/push/device', { method: 'POST', body: device.toJSON() })
}

// Shared, so the popup and the bar agree once notifications are on.
const state = ref<NotifyState>('hidden')

export function useNotifications() {
  const { browser, canInstall } = useInstallApp()
  const { loggedIn } = useUserSession()

  onMounted(async () => {
    if (!supported()) {
      if (browser.value === 'ios' && canInstall.value) state.value = 'install'
      return
    }
    if (Notification.permission === 'denied') state.value = 'blocked'
    else if (Notification.permission === 'default') state.value = 'ask'
    else if (loggedIn.value) await saveDevice().catch(() => { state.value = 'ask' }) // only a logged-in device can be saved
  })

  // Must run from a click: browsers only show their question then.
  async function turnOn() {
    const answer = await Notification.requestPermission()
    if (answer === 'denied') state.value = 'blocked'
    if (answer !== 'granted') return
    await saveDevice()
    state.value = 'hidden'
  }

  return { state, turnOn }
}

// On log out, so the next person on this device doesn't get someone else's notifications.
export async function stopNotifications() {
  try {
    if (!supported()) return
    const registration = await navigator.serviceWorker.getRegistration()
    const device = await registration?.pushManager.getSubscription()
    if (!device) return
    await $fetch('/api/push/device', { method: 'DELETE', body: { endpoint: device.endpoint } })
    await device.unsubscribe()
  } catch {
    // logging out matters more
  }
}
