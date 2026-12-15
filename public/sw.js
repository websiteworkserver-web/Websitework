// Background script that browsers need before they offer "Install".
// It doesn't save anything offline: every request goes straight to the server,
// so chats are always live.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', () => {})
