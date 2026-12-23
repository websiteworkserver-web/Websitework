// Phone and computer notifications ("web push").
// Each device that turns them on is saved in push_devices; user 0 is the admin.
import type { H3Event } from 'h3'
import { generateVAPIDKeys, sendNotification } from 'web-push'

// The site's own key pair for sending notifications. Made once, then kept in the database.
export function pushKeys() {
  const db = useDb()
  const saved = db.prepare(`SELECT value FROM settings WHERE name = 'push_keys'`).get() as { value: string } | undefined
  if (saved) return JSON.parse(saved.value) as { publicKey: string, privateKey: string }
  const keys = generateVAPIDKeys()
  db.prepare(`INSERT INTO settings (name, value) VALUES ('push_keys', ?)`).run(JSON.stringify(keys))
  return keys
}

// Only the browsers' real notification services, so nobody can make our server call other addresses.
const PUSH_HOSTS = ['fcm.googleapis.com', '.push.services.mozilla.com', '.push.apple.com', '.notify.windows.com']

export function isPushAddress(address: string) {
  try {
    const url = new URL(address)
    return url.protocol === 'https:' && !url.port
      && PUSH_HOSTS.some(h => h.startsWith('.') ? url.hostname.endsWith(h) : url.hostname === h)
  } catch {
    return false
  }
}

interface Device { endpoint: string, p256dh: string, auth: string }

// Several pictures sent together should buzz once, not once each.
const lastSent = new Map<string, number>()

// Sends in the background, so the person writing never waits for it.
export function notify(event: H3Event, userId: number, note: { title: string, body: string, url: string, id?: number }) {
  const now = Date.now()
  const same = `${userId}:${note.title}:${note.body}`
  if (now - (lastSent.get(same) ?? 0) < 5000) return
  if (lastSent.size > 1000) lastSent.clear()
  lastSent.set(same, now)
  event.waitUntil(sendToDevices(event, userId, note))
}

// Sends to every device of one person and says how many got it. The test button waits for this.
export async function sendToDevices(event: H3Event, userId: number, note: { title: string, body: string, url: string, id?: number, test?: boolean }) {
  const devices = useDb()
    .prepare('SELECT endpoint, p256dh, auth FROM push_devices WHERE user_id = ?')
    .all(userId) as unknown as Device[]

  // Notification services (Apple's especially) want a real contact for the sender: the site's own https address.
  // Railway answers on https but passes the request on as http, so read the original address from its headers.
  const origin = getRequestURL(event, { xForwardedHost: true, xForwardedProto: true }).origin
  const vapidDetails = { subject: origin.startsWith('https:') ? origin : 'mailto:admin@example.com', ...pushKeys() }

  let sent = 0
  await Promise.all(devices.map(async (d) => {
    try {
      await sendNotification(
        { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
        JSON.stringify(note),
        { vapidDetails, TTL: 24 * 60 * 60, urgency: 'high', timeout: 10_000 }
      )
      sent++
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) {
        // That device turned notifications off or removed the app.
        useDb().prepare('DELETE FROM push_devices WHERE endpoint = ?').run(d.endpoint)
      } else {
        console.error('Could not send a notification', status ?? err, (err as { body?: string }).body ?? '')
      }
    }
  }))
  if (devices.length) console.log(`Notification "${note.title}" sent to ${sent} of ${devices.length} device(s)`)
  return { devices: devices.length, sent }
}

// What a notification says about a message, like Messenger: the text itself, cut short, or "📷 Photo".
export function messagePreview(message: { text?: string, body?: string, image?: string | null, audio?: string | null }) {
  if (message.audio) return '🎤 Voice message'
  const text = (message.text ?? message.body ?? '').replace(/\s+/g, ' ').trim()
  const short = text.length > 120 ? `${text.slice(0, 117)}…` : text
  if (message.image) return short ? `📷 ${short}` : '📷 Photo'
  return short || 'New message'
}
