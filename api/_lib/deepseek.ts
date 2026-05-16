/**
 * 光阴 · DeepSeek 通用调用工具 (Vercel Edge Runtime)
 * 在 Vercel 项目环境变量中配置:
 *   DEEPSEEK_API_KEY = sk-xxxx
 *   DEEPSEEK_MODEL   = deepseek-chat (可选)
 */

export const DS_API   = 'https://api.deepseek.com/chat/completions'

export interface DSMessage { role: 'system' | 'user' | 'assistant'; content: string }

/**
 * 跨运行时读取环境变量
 * - Vercel Edge Runtime: 推荐 process.env (Vercel 已 polyfill)
 * - Cloudflare Workers / Deno: process 不存在,fallback 到 globalThis
 */
function readEnv(key: string): string | undefined {
  const g: any = globalThis as any
  if (g.process?.env?.[key]) return g.process.env[key]
  if (g.Deno?.env?.get) return g.Deno.env.get(key)
  return undefined
}

export async function callDeepSeek(messages: DSMessage[], opts?: {
  temperature?: number
  maxTokens?: number
  json?: boolean
}): Promise<string> {
  const key = readEnv('DEEPSEEK_API_KEY')
  if (!key) throw new Error('DEEPSEEK_API_KEY 未配置')
  const model = readEnv('DEEPSEEK_MODEL') || 'deepseek-chat'

  const body: any = {
    model,
    messages,
    temperature: opts?.temperature ?? 0.4,
    max_tokens: opts?.maxTokens ?? 1024,
    stream: false
  }
  if (opts?.json) body.response_format = { type: 'json_object' }

  const r = await fetch(DS_API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`
    },
    body: JSON.stringify(body)
  })
  if (!r.ok) {
    const t = await r.text().catch(() => '')
    throw new Error(`DeepSeek ${r.status}: ${t.slice(0, 200)}`)
  }
  const data: any = await r.json()
  return data?.choices?.[0]?.message?.content || ''
}

export function jsonResponse(obj: any, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  })
}

export function errorResponse(msg: string, status = 500) {
  return jsonResponse({ error: msg }, status)
}

export function tryParseJSON<T = any>(s: string): T | null {
  try {
    // 容错: 提取首个 { ... }
    const m = s.match(/\{[\s\S]*\}/)
    return JSON.parse(m ? m[0] : s) as T
  } catch { return null }
}

export function rateLimitHeaders(extra: Record<string, string> = {}) {
  return {
    'Cache-Control': 'no-store',
    ...extra
  }
}
