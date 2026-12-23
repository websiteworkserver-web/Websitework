// Records a voice message with the phone's or computer's microphone.
// While recording it keeps the time and how loud each moment is, so the chat can draw moving bars,
// and the finished message gets a small waveform (like Messenger and WhatsApp).

export interface Recording {
  blob: Blob
  ms: number
  wave: number[] // 40 bars, 0-9
}

// Formats every phone can play come first: MP4 (AAC), then WebM (Opus) for browsers that can't make MP4.
const FORMATS = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus']
const WAVE_BARS = 40

export function useVoiceRecorder(maxMs: number, onLimit: () => void) {
  const recording = ref(false)
  const elapsed = ref(0) // milliseconds recorded so far
  const live = ref<number[]>([]) // loudness of the last moments, 0-1, for the moving bars

  let recorder: MediaRecorder | undefined
  let stream: MediaStream | undefined
  let audioCtx: AudioContext | undefined
  let analyser: AnalyserNode | undefined
  let frame = 0
  let startedAt = 0
  let lastSample = 0
  let chunks: Blob[] = []
  let samples: number[] = []
  let finished: ((r: Recording | null) => void) | undefined
  let keep = false // false when cancelled: throw the recording away

  const supported = () => typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'

  function loudness() {
    if (!analyser) return 0
    const data = new Uint8Array(analyser.fftSize)
    analyser.getByteTimeDomainData(data)
    let sum = 0
    for (const v of data) sum += ((v - 128) / 128) ** 2
    return Math.min(1, Math.sqrt(sum / data.length) * 3.2)
  }

  function tick() {
    const now = performance.now()
    elapsed.value = now - startedAt
    if (now - lastSample > 80) {
      lastSample = now
      const level = loudness()
      samples.push(level)
      live.value = [...live.value.slice(-35), level]
    }
    if (elapsed.value >= maxMs) {
      onLimit()
      return
    }
    frame = requestAnimationFrame(tick)
  }

  // Throws a readable message if the microphone can't be used.
  async function start() {
    if (recording.value) return
    if (!supported()) throw new Error('This browser can’t record voice messages. Try Chrome or Safari.')
    // Made before waiting for the microphone, while the tap still counts (iPhones need that).
    audioCtx = new AudioContext()
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    } catch (err) {
      cleanUp()
      const name = (err as { name?: string }).name
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        throw new Error('Allow the microphone to send voice messages. Check the lock or settings icon next to the address bar, or your phone’s settings.')
      }
      throw new Error('No microphone was found.')
    }

    analyser = audioCtx.createAnalyser()
    analyser.fftSize = 1024
    audioCtx.createMediaStreamSource(stream).connect(analyser)
    audioCtx.resume().catch(() => {})

    const mimeType = FORMATS.find(f => MediaRecorder.isTypeSupported(f))
    recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 32000 })
    chunks = []
    samples = []
    live.value = []
    keep = false
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
    recorder.onstop = () => {
      const ms = Math.round(Math.min(elapsed.value, maxMs))
      const type = (recorder?.mimeType || mimeType || 'audio/webm')
      const result = keep && chunks.length ? { blob: new Blob(chunks, { type }), ms, wave: toWave(samples) } : null
      cleanUp()
      finished?.(result)
      finished = undefined
    }
    recorder.start(250)
    startedAt = performance.now()
    lastSample = 0
    elapsed.value = 0
    recording.value = true
    frame = requestAnimationFrame(tick)
  }

  // Stops and hands back the recording (null if it was too short to be useful).
  function stop(): Promise<Recording | null> {
    if (!recorder || recorder.state === 'inactive') return Promise.resolve(null)
    keep = elapsed.value > 500
    return new Promise((resolve) => {
      finished = resolve
      recorder!.stop()
    })
  }

  function cancel() {
    keep = false
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    else cleanUp()
  }

  function cleanUp() {
    cancelAnimationFrame(frame)
    stream?.getTracks().forEach(t => t.stop()) // turns the phone's microphone light off
    audioCtx?.close().catch(() => {})
    stream = undefined
    audioCtx = undefined
    analyser = undefined
    recorder = undefined
    recording.value = false
  }

  onBeforeUnmount(cancel)

  return { recording, elapsed, live, start, stop, cancel, supported }
}

// Squeezes the loudness of every moment into 40 bars, scaled so the loudest is 9.
function toWave(samples: number[]) {
  if (!samples.length) return Array(WAVE_BARS).fill(2)
  const bars: number[] = []
  for (let i = 0; i < WAVE_BARS; i++) {
    const from = Math.floor(i * samples.length / WAVE_BARS)
    const to = Math.max(from + 1, Math.floor((i + 1) * samples.length / WAVE_BARS))
    const part = samples.slice(from, to)
    bars.push(part.length ? Math.max(...part) : 0)
  }
  const top = Math.max(...bars, 0.05)
  return bars.map(b => Math.max(1, Math.round(b / top * 9)))
}

// "0:07", "1:42"
export function voiceTime(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
