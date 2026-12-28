const MAX_SIDE = 1600 // pixels
const QUALITY = 0.8
const SENDABLE = ['image/jpeg', 'image/png', 'image/webp']

// Makes a picture smaller before it is sent, to save hosting space.
// GIFs are left alone (shrinking would stop the animation). If anything goes wrong, the original is sent.
export async function shrinkImage(file: File): Promise<File> {
  if (file.type === 'image/gif') return file
  try {
    const picture = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(picture.width * scale))
    canvas.height = Math.max(1, Math.round(picture.height * scale))

    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff' // JPEG has no see-through parts
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(picture, 0, 0, canvas.width, canvas.height)
    picture.close()

    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', QUALITY))
    // Keep the original if it was already smaller (and is a kind the server takes).
    if (!blob || (blob.size >= file.size && SENDABLE.includes(file.type))) return file
    return new File([blob], 'picture.jpg', { type: 'image/jpeg' })
  } catch {
    return file
  }
}

// A profile photo: the middle square of the picture, 512 pixels wide, as a small JPEG (about 50–100 KB).
export async function squarePhoto(file: File, side = 512): Promise<File> {
  const picture = await createImageBitmap(file)
  const crop = Math.min(picture.width, picture.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = Math.min(side, crop)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(picture, (picture.width - crop) / 2, (picture.height - crop) / 2, crop, crop, 0, 0, canvas.width, canvas.height)
  picture.close()
  const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', 0.85))
  if (!blob) throw new Error('Couldn’t read that picture. Try another one.')
  return new File([blob], 'photo.jpg', { type: 'image/jpeg' })
}
