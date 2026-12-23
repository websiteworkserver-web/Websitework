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
    const windows = await self.clients.matchAll({ type: 'window' })
    if (!isSafari && !note.test && windows.some(w => w.focused)) return // already looking at the chat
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
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = event.notification.data.url
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window' })
    const open = windows.find(w => new URL(w.url).pathname === url)
    if (open) await open.focus()
    else await self.clients.openWindow(url)
  })())
})
