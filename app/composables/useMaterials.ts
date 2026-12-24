// The admin's saved pictures (Materials), shared by the inbox section and the picker in the chat box.
// Everything shows at once: a new picture appears straight away while it uploads,
// and a deleted one disappears straight away while the server catches up.
import type { Material } from '#shared/types/chat'

export type MaterialTile = Material & { key: string, uploading?: boolean }

const items = ref<MaterialTile[]>([])
const max = ref(10)
const loaded = ref(false)
const busy = ref(false)
const error = ref('')
let loading: Promise<void> | null = null

const tile = (m: Material): MaterialTile => ({ ...m, key: `m${m.id}` })

// Warms the browser's picture cache, so the grid shows full pictures the moment it opens.
function preloadPictures(list: Material[]) {
  if (typeof Image === 'undefined') return
  for (const m of list) new Image().src = m.image
}

export function useMaterials() {
  // Loads once and shares the answer, so opening Materials again is instant.
  function load(force = false) {
    if (loaded.value && !force) return Promise.resolve()
    loading ??= $fetch<{ items: Material[], max: number }>('/api/admin/materials')
      .then((res) => {
        items.value = [...res.items.map(tile), ...items.value.filter(t => t.uploading)]
        max.value = res.max
        loaded.value = true
        preloadPictures(res.items)
      })
      .catch((err) => { error.value = errorText(err) })
      .finally(() => { loading = null })
    return loading
  }

  // Adds pictures one by one until Materials is full. Each shows at once with a spinner while it uploads.
  async function add(files: Iterable<File>) {
    const room = max.value - items.value.length
    const all = [...files].filter(f => f.type.startsWith('image/'))
    const pictures = all.slice(0, Math.max(0, room))
    error.value = all.length > pictures.length ? `Materials holds ${max.value} pictures. Delete one to add another.` : ''
    if (!pictures.length) return

    const waiting = pictures.map((file, i): MaterialTile => ({
      id: -Date.now() - i,
      key: `new${Date.now()}-${i}`,
      image: URL.createObjectURL(file),
      createdAt: Date.now(),
      uploading: true
    }))
    items.value = [...items.value, ...waiting]
    busy.value = true
    try {
      for (const [i, file] of pictures.entries()) {
        const temp = waiting[i]!
        try {
          const form = new FormData()
          form.append('image', await shrinkImage(file))
          const res = await $fetch<{ items: Material[], max: number }>('/api/admin/materials', { method: 'POST', body: form })
          // Keep the same tile in place (no flash): swap in the saved picture once it has loaded.
          const saved = res.items.at(-1)!
          await new Promise<void>((done) => {
            const img = new Image()
            img.onload = img.onerror = () => done()
            img.src = saved.image
          })
          items.value = items.value.map(t => t.key === temp.key ? { ...saved, key: temp.key } : t)
        } catch (err) {
          items.value = items.value.filter(t => t.key !== temp.key)
          error.value = errorText(err)
        } finally {
          URL.revokeObjectURL(temp.image)
        }
      }
    } finally {
      busy.value = false
    }
  }

  // Gone from the grid at once. If the server says no, it comes back with a message.
  async function remove(m: MaterialTile) {
    if (m.uploading) return
    error.value = ''
    const before = items.value
    items.value = items.value.filter(t => t.key !== m.key)
    try {
      await $fetch(`/api/admin/materials/${m.id}`, { method: 'DELETE' })
    } catch (err) {
      items.value = before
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
