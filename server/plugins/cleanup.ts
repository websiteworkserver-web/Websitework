// Erases old pictures and messages when the server starts, then once an hour.
export default defineNitroPlugin((nitro) => {
  const run = () => {
    try {
      eraseOldMessages()
    } catch (err) {
      console.error('Could not erase old messages', err)
    }
  }
  run()
  const timer = setInterval(run, 60 * 60 * 1000)
  nitro.hooks.hook('close', () => clearInterval(timer))
})
