// Refuses giant requests before reading them, so one request can't use up the server's memory.
// The biggest real one is a message with a 5 MB picture or a 5 MB voice message.
// Videos go to their own address, which writes them to disk as they arrive and stops at 50 MB.
const MAX_BYTES = 12 * 1024 * 1024

export default defineEventHandler((event) => {
  if (event.method === 'POST' && event.path.split('?')[0] === '/api/uploads/video') return
  const size = Number(getRequestHeader(event, 'content-length') ?? 0)
  if (size > MAX_BYTES) {
    throw createError({ statusCode: 413, statusMessage: 'This is too big to send. Pictures and voice messages must be under 5 MB.' })
  }
})
