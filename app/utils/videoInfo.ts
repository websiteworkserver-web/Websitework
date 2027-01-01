// Everything about a video the chat needs before sending it: how long it is, its shape,
// and a still of its first moment to show in the bubble. Nothing is uploaded here.
export const MAX_VIDEO_MB = 50
export const MAX_VIDEO_BYTES = MAX_VIDEO_MB * 1024 * 1024

export interface VideoInfo {
  poster: Blob | null // JPG still, or null if this browser can't open the video (it can still be sent)
  ms: number
  ratio: number // width ÷ height
}

// Some phones leave the type empty; the file name still says what it is.
export function videoType(file: File) {
  if (file.type) return file.type === 'video/x-m4v' ? 'video/mp4' : file.type
  const ext = file.name.split('.').pop()?.toLowerCase()
  return ext === 'mov' ? 'video/quicktime' : ext === 'webm' ? 'video/webm' : ext === 'mp4' || ext === 'm4v' ? 'video/mp4' : ''
}

export const isVideo = (file: File) => videoType(file).startsWith('video/')

export function readVideo(file: File): Promise<VideoInfo> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    let done = false
    const finish = (poster: Blob | null) => {
      if (done) return
      done = true
      clearTimeout(timer)
      const ms = Number.isFinite(video.duration) ? Math.round(video.duration * 1000) : 0
      const ratio = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 9 / 16
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(url)
      resolve({ poster, ms, ratio })
    }
    const timer = setTimeout(() => finish(null), 8000)
    video.onerror = () => finish(null)
    video.onloadeddata = () => {
      // A moment in, so the still isn't a black first frame.
      video.currentTime = Math.min(0.5, (video.duration || 1) / 2)
    }
    video.onseeked = () => {
      try {
        const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
        canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height)
        canvas.toBlob(b => finish(b), 'image/jpeg', 0.8)
      } catch {
        finish(null)
      }
    }
    video.src = url
    video.load()
  })
}

export const sizeMb = (bytes: number) => Math.round(bytes / 1024 / 1024)
