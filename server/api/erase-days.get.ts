// How long things are kept, so the chat page can tell people. 0 = never erased.
export default defineEventHandler((event) => {
  const { pictureDays, videoDays, messageDays } = useRuntimeConfig(event)
  return { pictures: Number(pictureDays) || 0, videos: Number(videoDays) || 0, messages: Number(messageDays) || 0 }
})
