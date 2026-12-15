// Start listening for "this site can be installed" as early as possible,
// because browsers send that signal only once, right after the page loads.
export default defineNuxtPlugin(() => {
  startInstallApp()
})
