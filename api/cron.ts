/**
 * GET /api/cron
 *
 * Vercel Cron 入口(每日 7:00 / 20:00 触发,见 vercel.json)
 *
 * 由于 PWA 端无后端可写,这里仅做"预热":主动调用 /api/feed 让 Edge 缓存
 * 与 DeepSeek 加工的结果在用户打开应用前就准备好。
 *
 * 也用于将来扩展:
 * - 通过 Web Push 推送(需用户授权 + 增加 KV 存订阅)
 * - 邮件推送 TOP 3 速递
 */
import { jsonResponse } from './_lib/deepseek'

export const config = { runtime: 'edge' }

export default async function handler(req: Request) {
  const url = new URL(req.url)
  const origin = url.origin
  const startedAt = Date.now()

  const r = await fetch(origin + '/api/feed', { headers: { 'X-Cron': '1' } })
  const ok = r.ok
  const data = ok ? await r.json().catch(() => null) : null

  return jsonResponse({
    ok,
    triggeredAt: startedAt,
    cost: Date.now() - startedAt,
    items: data?.count ?? 0
  })
}
