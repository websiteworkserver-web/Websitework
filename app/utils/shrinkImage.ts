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
