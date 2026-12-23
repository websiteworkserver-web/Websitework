import type { H3Event } from 'h3'
// Who is typing right now, like Messenger's "typing…". Kept in memory only: it lasts a few seconds anyway.
// Key: conversation (the visitor's id) + side ('user' or 'admin').
const typingAt = new Map<string, number>()
const SHOWS_FOR_MS = 6000

export function setTyping(userId: number, side: 'user' | 'admin', typing: boolean) {
  const key = `${userId}:${side}`
  if (typing) typingAt.set(key, Date.now())
  else typingAt.delete(key)
  if (typingAt.size > 5000) typingAt.clear() // keep memory small
}

export function isTyping(userId: number, side: 'user' | 'admin') {
  return Date.now() - (typingAt.get(`${userId}:${side}`) ?? 0) < SHOWS_FOR_MS
}

// Tells the page (in a header) whether the other side is typing.
export function sendTypingHeader(event: H3Event, userId: number, side: 'user' | 'admin') {
  setResponseHeader(event, 'x-typing', isTyping(userId, side) ? '1' : '0')
}
