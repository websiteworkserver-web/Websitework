// Finds web addresses in a message so they can be tapped, like in Messenger.
// Works for "https://…", "www.…" and plain addresses such as "kyliechat.com/i/abc".
const LINK = /\b(?:https?:\/\/[^\s<>"]+|www\.[^\s<>"]+|[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|app|co|me|info|biz|us|uk|np|in|au|ca|gg|tv|ly|link|xyz|dev|ai|site|online|store|shop)(?:\/[^\s<>"]*)?)/gi

export interface TextPart { text: string, href?: string }

export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = []
  let last = 0
  for (const match of text.matchAll(LINK)) {
    let link = match[0]
    // Leave out punctuation at the end of a sentence: "see kyliechat.com." → "kyliechat.com"
    const trailing = /[.,!?;:'")\]]+$/.exec(link)?.[0] ?? ''
    if (trailing) link = link.slice(0, -trailing.length)
    // An email address isn't a link: "sam@gmail.com"
    const start = match.index
    if (start > 0 && text[start - 1] === '@') continue
    if (!link) continue

    if (start > last) parts.push({ text: text.slice(last, start) })
    parts.push({ text: link, href: /^https?:\/\//i.test(link) ? link : `https://${link}` })
    last = start + link.length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}
