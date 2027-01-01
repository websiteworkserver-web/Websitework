// Saves a chat picture or video to the phone or computer.
// Phones get their own share sheet, which has "Save image" (iPhone) or "Save to Photos"/"Download".
// That also works in the installed app, where a plain download link can't open a save box.
// Computers download the file straight away.
export function useSavePicture() {
  async function savePicture(url: string): Promise<'saved' | 'shared' | 'cancelled'> {
    const blob = await (await fetch(url)).blob()
    const ext = (blob.type.split('/')[1] ?? 'jpg').replace('jpeg', 'jpg').replace('quicktime', 'mov')
    const name = `kylie-chat-${Date.now()}.${ext}`
    const file = new File([blob], name, { type: blob.type })

    const phone = matchMedia('(pointer: coarse)').matches
    if (phone && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return 'shared'
      } catch (err) {
        if ((err as Error).name === 'AbortError') return 'cancelled'
        // Sharing failed for another reason: fall back to downloading.
      }
    }

    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = name
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
    return 'saved'
  }

  return { savePicture }
}
