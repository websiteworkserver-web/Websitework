// Profile photos: each player's own, and Kylie's (chosen by management). Kept in .data/photos,
// apart from chat pictures, so the 10-day cleanup never erases them.
import { randomUUID } from 'node:crypto'
import { rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { H3Event } from 'h3'

const PHOTO_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const MAX_PHOTO_BYTES = 2 * 1024 * 1024 // the page makes photos small (about 100 KB); this stops anything big
export const PHOTO_FILE = /^(kylie-)?[0-9a-f-]{36}\.(jpg|png|webp)$/

// Reads one photo from the form a page sends, saves it, and gives back its file name.
export async function savePhotoFromForm(event: H3Event, prefix = '') {
  const parts = (await readMultipartFormData(event)) ?? []
  const file = parts.find(p => p.name === 'photo' && p.data.length > 0)
  if (!file) throw createError({ statusCode: 400, statusMessage: 'Pick a photo' })
  const ext = PHOTO_TYPES[file.type ?? '']
  if (!ext) throw createError({ statusCode: 400, statusMessage: 'Please use a JPG, PNG or WebP photo' })
  if (file.data.length > MAX_PHOTO_BYTES) throw createError({ statusCode: 400, statusMessage: 'That photo is too big. Please pick a smaller one.' })
  await checkDiskSpace(file.data.length)
  const name = `${prefix}${randomUUID()}.${ext}`
  await writeFile(join(photosDir, name), file.data)
  return name
}

export async function removePhotoFile(name: string | null | undefined) {
  if (name && PHOTO_FILE.test(name)) await rm(join(photosDir, name), { force: true })
}

export const photoUrl = (name: string | null | undefined) => name ? `/api/photos/${name}` : null

// Kylie's photo: the one management chose, or the drawn picture that comes with the app.
export function kyliePhotoFile() {
  const row = useDb().prepare(`SELECT value FROM settings WHERE name = 'kylie_photo'`).get() as { value: string } | undefined
  return row?.value || null
}
export const kyliePhoto = () => photoUrl(kyliePhotoFile()) ?? '/kylie.svg'
