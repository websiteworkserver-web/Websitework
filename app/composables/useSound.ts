// The little "ding" when a new message arrives while the app is open, like Messenger.
// When the app is closed or in the background, the phone's own notification sound plays instead.
const soundOn = ref(true)
let loaded = false
let audio: AudioContext | null = null
let lastPlayed = 0

function load() {
  if (loaded || import.meta.server) return
  loaded = true
  soundOn.value = localStorage.getItem('message-sound') !== 'off'
  // Browsers only allow sound after the person has tapped the page once.
  const unlock = () => {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume().catch(() => {})
  }
  window.addEventListener('pointerdown', unlock, { passive: true })
  window.addEventListener('keydown', unlock)
}

function tone(ctx: AudioContext, freq: number, start: number, length: number) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  osc.connect(gain).connect(ctx.destination)
  osc.start(start)
  osc.stop(start + length)
}

export function useSound() {
  load()

  function setSound(on: boolean) {
    soundOn.value = on
    localStorage.setItem('message-sound', on ? 'on' : 'off')
    if (on) playDing(true)
  }

  // A soft two-note ding. Only while the page is on screen; several messages at once ding once.
  function playDing(force = false) {
    if (!force && (!soundOn.value || document.visibilityState !== 'visible')) return
    const now = Date.now()
    if (!force && now - lastPlayed < 1500) return
    lastPlayed = now
    try {
      audio ??= new AudioContext()
      const t = audio.currentTime
      tone(audio, 880, t, 0.18)
      tone(audio, 1320, t + 0.12, 0.25)
    } catch {
      // no sound available: never break the chat over it
    }
  }

  return { soundOn: readonly(soundOn), setSound, playDing }
}
