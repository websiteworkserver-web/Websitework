// "News from Kylie": one short note staff write, shown at the top of every player's chat.
export interface News { text: string, at: number }

export function readNews(): News {
  const row = useDb().prepare(`SELECT value FROM settings WHERE name = 'news'`).get() as { value: string } | undefined
  try {
    return row ? JSON.parse(row.value) as News : { text: '', at: 0 }
  } catch {
    return { text: '', at: 0 }
  }
}
