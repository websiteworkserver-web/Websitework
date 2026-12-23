// Fits the chat to the part of the screen you can really see.
// Some Android phones (Samsung especially) report a taller screen to installed apps than they show,
// which pushed the typing box below the bottom edge. The keyboard also covers part of the screen.
// So we measure the visible height ourselves and the chat pages use it (--app-height).
export default defineNuxtPlugin(() => {
  const view = window.visualViewport
  const set = () => {
    const height = Math.round(view?.height ?? window.innerHeight)
    document.documentElement.style.setProperty('--app-height', `${height}px`)
  }
  set()
  view?.addEventListener('resize', set)
  window.addEventListener('resize', set)
  window.addEventListener('orientationchange', set)
})
