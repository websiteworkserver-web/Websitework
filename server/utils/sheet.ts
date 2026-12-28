// Adds a row to the admin's Google Sheet for every new account, through the small script in google-sheet.gs.
// It runs in the background: if Google is slow or down, the account is still made and kept in the app.
import type { H3Event } from 'h3'

export interface SheetRow {
  date: string
  name: string
  email: string
  phone: string
  username: string
  invitedBy: string
  madeBy: string
}

// Google Sheets runs anything starting with = + - or @ as a formula. A sneaky "name" could then send
// other rows (emails, phones) to someone's website. The ' in front makes the sheet keep it as plain text.
function plainText(value: string) {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

export function addToSheet(event: H3Event, row: SheetRow) {
  const url = String(useRuntimeConfig(event).sheetUrl || '')
  if (!url) return
  // The phone number already gets its ' in google-sheet.gs.
  const safe: SheetRow = { ...row, name: plainText(row.name), email: plainText(row.email), username: plainText(row.username), invitedBy: plainText(row.invitedBy) }
  const job = $fetch(url, { method: 'POST', body: safe, timeout: 15_000 })
    .then(() => console.log(`Google Sheet: added ${row.username}`))
    .catch(err => console.error(`Google Sheet: could not add ${row.username}:`, (err as Error).message))
  event.waitUntil(job)
}
