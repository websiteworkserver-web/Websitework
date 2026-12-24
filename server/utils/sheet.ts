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

export function addToSheet(event: H3Event, row: SheetRow) {
  const url = String(useRuntimeConfig(event).sheetUrl || '')
  if (!url) return
  const job = $fetch(url, { method: 'POST', body: row, timeout: 15_000 })
    .then(() => console.log(`Google Sheet: added ${row.username}`))
    .catch(err => console.error(`Google Sheet: could not add ${row.username}:`, (err as Error).message))
  event.waitUntil(job)
}
