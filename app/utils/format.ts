export function formatTime(ms: number) {
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

// "Today", "Yesterday", otherwise "Monday, December 3"
export function formatDay(ms: number) {
  const d = new Date(ms)
  const day = new Date()
  if (d.toDateString() === day.toDateString()) return 'Today'
  day.setDate(day.getDate() - 1)
  if (d.toDateString() === day.toDateString()) return 'Yesterday'
  return d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })
}

// "10:42 AM" today, "Mon" this week, otherwise "12/3"
export function formatShort(ms: number) {
  const d = new Date(ms)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) return formatTime(ms)
  if (now.getTime() - ms < 6 * 864e5) return d.toLocaleDateString([], { weekday: 'short' })
  return d.toLocaleDateString([], { month: 'numeric', day: 'numeric' })
}

// Whole letters, so an emoji in a nickname is never cut in half.
export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => Array.from(w)[0]!.toUpperCase()).join('') || '?'
}

// Pulls the readable message out of a failed $fetch call.
export function errorText(err: unknown) {
  const e = err as { data?: { statusMessage?: string, message?: string }, statusMessage?: string }
  return e?.data?.statusMessage || e?.data?.message || e?.statusMessage || 'Something went wrong. Please try again.'
}
