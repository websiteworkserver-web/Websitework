import type { Material } from '#shared/types/chat'

export const MAX_MATERIALS = 10
export const MATERIAL_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp'
}

export function listMaterials(): Material[] {
  const rows = useDb().prepare('SELECT id, file, created_at FROM materials ORDER BY id').all() as unknown as { id: number, file: string, created_at: number }[]
  return rows.map(r => ({ id: r.id, image: `/api/admin/materials/file/${r.file}`, createdAt: r.created_at }))
}
