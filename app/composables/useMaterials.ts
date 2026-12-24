// The admin's saved pictures (Materials), shared by the inbox section and the picker in the chat box.
import type { Material } from '#shared/types/chat'

const items = ref<Material[]>([])
const max = ref(10)
const loaded = ref(false)
const busy = ref(false)
const error = ref('')

export function useMaterials() {
  async function load() {
    try {
      const res = await $fetch<{ items: Material[], max: number }>('/api/admin/materials')
      items.value = res.items
      max.value = res.max
      loaded.value = true
    } catch (err) {
      error.value = errorText(err)
    }
  }

  // Adds pictures one by one until Materials is full. Big photos are made smaller first, like in chats.
  async function add(files: Iterable<File>) {
    const pictures = [...files].filter(f => f.type.startsWith('image/'))
    if (!pictures.length || busy.value) return
    busy.value = true
    error.value = ''
    try {
      for (const file of pictures) {
        if (items.value.length >= max.value) {
          error.value = `Materials is full (${max.value} pictures). Delete one to add another.`
          break
        }
        const form = new FormData()
        form.append('image', await shrinkImage(file))
        const res = await $fetch<{ items: Material[], max: number }>('/api/admin/materials', { method: 'POST', body: form })
        items.value = res.items
      }
    } catch (err) {
      error.value = errorText(err)
    } finally {
      busy.value = false
    }
  }

  async function remove(m: Material) {
    error.value = ''
    try {
      const res = await $fetch<{ items: Material[], max: number }>(`/api/admin/materials/${m.id}`, { method: 'DELETE' })
      items.value = res.items
    } catch (err) {
      error.value = errorText(err)
    }
  }

  // The saved picture as a file, ready to go into a message.
  async function asFile(m: Material) {
    const blob = await (await fetch(m.image)).blob()
    const ext = blob.type.split('/')[1] ?? 'jpg'
    return new File([blob], `material-${m.id}.${ext}`, { type: blob.type })
  }

  return { items, max, loaded, busy, error, load, add, remove, asFile }
}
