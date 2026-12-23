// Background script: browsers need it before they offer "Install", and it shows notifications.
// It doesn't save anything offline: every request goes straight to the server,
// so chats are always live.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', () => {})

// Safari turns notifications off for sites that receive one without showing it, so there we always show it.
const isSafari = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium/.test(navigator.userAgent)

self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    const note = event.data ? event.data.json() : { title: 'Kylie Chat', body: 'New message', url: '/' }
    // Tell the server this phone got the message, so the sender sees "Delivered".
    // Waited for below, so the phone doesn't stop the script before it's sent.
    const told = note.id
      ? fetch('/api/push/delivered', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: note.id }) }).catch(() => {})
      : Promise.resolve()
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    // Skip it only if that exact chat is open and on screen right now (like Messenger).
    // Any other page of the site being open, e.g. the visitor side in Chrome, must not hide the admin's notification.
    const watching = windows.some(w => w.focused && w.visibilityState === 'visible' && new URL(w.url).pathname === note.url)
    if (!isSafari && !note.test && watching) return told
    await self.registration.showNotification(note.title, {
      body: note.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      vibrate: [200, 100, 200], // buzz on Android, like a chat app
      silent: false, // play the phone's notification sound
      timestamp: Date.now(),
      tag: note.title, // a newer message from the same person replaces the older one
      renotify: true,
      data: { url: note.url }
    })
    await updateBadge()
    await told
  })())
})

// The number on the app icon, like Messenger: how many notifications are waiting.
async function updateBadge() {
  if (!('setAppBadge' in navigator)) return
  const waiting = (await self.registration.getNotifications()).length
  if (waiting) await navigator.setAppBadge(waiting).catch(() => {})
  else await navigator.clearAppBadge().catch(() => {})
}

// The page tells us when the chat is open: clear its notifications and the badge.
self.addEventListener('message', (event) => {
  if (event.data !== 'chat-opened') return
  event.waitUntil((async () => {
    for (const n of await self.registration.getNotifications()) n.close()
    await updateBadge()
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = event.notification.data.url
  event.waitUntil((async () => {
    await updateBadge()
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const open = windows.find(w => new URL(w.url).pathname === url)
    if (open) await open.focus()
    else await self.clients.openWindow(url)
  })())
})
