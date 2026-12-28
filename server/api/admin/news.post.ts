// Staff or management write the News card, or clear it (empty text).
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody<{ text?: string }>(event)
  const text = String(body?.text ?? '').trim().slice(0, 300)
  const db = useDb()
  if (!text) {
    db.prepare(`DELETE FROM settings WHERE name = 'news'`).run()
    return { text: '', at: 0 }
  }
  const news = { text, at: Date.now() }
  db.prepare(`INSERT INTO settings (name, value) VALUES ('news', ?) ON CONFLICT (name) DO UPDATE SET value = excluded.value`).run(JSON.stringify(news))
  return news
})
