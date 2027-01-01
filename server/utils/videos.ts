// Videos go up in two steps, so a big file never has to sit in the server's memory:
// 1. The page sends the video file by itself (POST /api/uploads/video). It is written straight to disk.
// 2. The page then sends the message as usual, naming that file. Only the person who uploaded it can use it.
// A video that is never sent in a message is erased after an hour.
import { randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import type { H3Event } from 'h3'

export const MAX_VIDEO_BYTES = 50 * 1024 * 1024 // 50 MB, about a minute of phone video
export const MAX_VIDEO_MB = MAX_VIDEO_BYTES / 1024 / 1024

// iPhones save MOV or MP4, Android phones MP4, some computers WebM.
const VIDEO_TYPES: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
  'video/x-m4v': 'mp4'
}
export const VIDEO_CONTENT_TYPES: Record<string, string> = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm'
}

const waiting = new Map<string, { owner: string, timer: ReturnType<typeof setTimeout> }>()
const ownerOf = (user: { id: number, role?: string }) => `${user.role === 'admin' ? 'admin' : 'user'}:${user.id}`

const tooBig = () => createError({
  statusCode: 413,
  statusMessage: `This video is too long to send. Videos can be up to ${MAX_VIDEO_MB} MB, about 1 minute. Try a shorter clip.`
})

export async function receiveVideo(event: H3Event, user: { id: number, role?: string }) {
  const type = (getRequestHeader(event, 'content-type') ?? '').split(';')[0]!.trim().toLowerCase()
  const ext = VIDEO_TYPES[type]
  if (!ext) throw createError({ statusCode: 400, statusMessage: 'Please send an MP4, MOV or WebM video' })
  const size = Number(getRequestHeader(event, 'content-length') ?? 0)
  if (size > MAX_VIDEO_BYTES) throw tooBig()
  await checkDiskSpace(size || MAX_VIDEO_BYTES)

  const name = `${randomUUID()}.${ext}`
  const path = join(uploadsDir, name)
  const req = event.node.req
  // Written piece by piece as it arrives; stops as soon as it goes over the limit.
  await new Promise<void>((resolve, reject) => {
    const out = createWriteStream(path)
    let got = 0
    const fail = (err: unknown) => {
      req.unpipe(out)
      out.destroy()
      rm(path, { force: true }).catch(() => {})
      reject(err)
    }
    req.on('data', (chunk: Buffer) => {
      got += chunk.length
      if (got > MAX_VIDEO_BYTES) fail(tooBig())
    })
    req.on('aborted', () => fail(createError({ statusCode: 400, statusMessage: 'The video stopped sending. Try again.' })))
    req.on('error', fail)
    out.on('error', fail)
    out.on('finish', () => got ? resolve() : fail(createError({ statusCode: 400, statusMessage: 'That video is empty' })))
    req.pipe(out)
  })

  const timer = setTimeout(() => {
    waiting.delete(name)
    rm(path, { force: true }).catch(() => {})
  }, 60 * 60 * 1000)
  timer.unref?.()
  waiting.set(name, { owner: ownerOf(user), timer })
  return { video: name }
}

// Step 2: the message names the video it came with. Returns the file name once it belongs to the message.
export function claimVideo(name: string, userId: number, sender: 'user' | 'admin') {
  const found = waiting.get(name)
  // A visitor can only use a video they uploaded. The admin (staff and management are both id 0) uses their own.
  const owner = sender === 'admin' ? 'admin:0' : `user:${userId}`
  if (!found || found.owner !== owner) throw createError({ statusCode: 400, statusMessage: 'The video didn’t finish sending. Try again.' })
  clearTimeout(found.timer)
  waiting.delete(name)
  return name
}
