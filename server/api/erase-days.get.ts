// How long things are kept, so the chat page can tell people. 0 = never erased.
export default defineEventHandler((event) => {
  const { pictureDays, messageDays } = useRuntimeConfig(event)
  return { pictures: Number(pictureDays) || 0, messages: Number(messageDays) || 0 }
})
