// Kylie Chat → Google Sheet. Paste this into the Sheet: Extensions → Apps Script.
// Then Deploy → New deployment → Web app, "Execute as: Me", "Who has access: Anyone".
// Copy the web app address into Railway as NUXT_SHEET_URL.
// The app sends one new account at a time; passwords are never sent.

const HEADERS = ['Date', 'Name', 'Email', 'Phone', 'Username', 'Invited by', 'Made by']

function doPost(e) {
  const row = JSON.parse(e.postData.contents)
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0]
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS)
  // Phone numbers are kept as text, so a leading + or 0 is never lost.
  sheet.appendRow([
    new Date(row.date),
    row.name,
    row.email,
    "'" + row.phone,
    row.username,
    row.invitedBy,
    row.madeBy
  ])
  return ContentService.createTextOutput('ok')
}
