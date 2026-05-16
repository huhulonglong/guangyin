/**
 * GET /api/feed
 *
 * 拉取多源 RSS,按需调用 DeepSeek 加工(摘要/分类/打分/标签/topReason),
 * 命中订阅关键词加权,按 score 排序后返回前 30 条。
 *
 * 客户端会做自身的 IndexedDB 去重 / 用户字段保留。
 */
import { jsonResponse, errorResponse, callDeepSeek, tryParseJSON } from './_lib/deepseek'
import { SOURCES, fetchRSS, type RawItem } from './_lib/rss'

export const config = { runtime: 'edge' }

const PROCESS_LIMIT = 24      // AI 加工的上限,控成本
const RETURN_LIMIT  = 30

const SYSTEM = `你是 AI×高等教育 智能编辑。请为每条资讯输出 JSON,字段:
- summary: 不超过 50 字的中文摘要,客观、不重复标题
- category: policy/case/tool/research/opinion 之一
- score: 1-10 整数,衡量"对一名高校计算机/AI 教师的实用价值"
- tags: 不超过 4 个的中文短标签
- topReason: 不超过 30 字的"我为什么应该看这条"
请严格输出 JSON 对象 {"items": [{...},{...}]},顺序与输入一致。`

export default async function handler(req: Request) {
  const url = new URL(req.url)
  const force = url.searchParams.get('force') === '1'

  // 1. 并行抓 RSS
  const all: RawItem[] = []
  const settled = await Promise.allSettled(
    SOURCES.map(s => fetchRSS(s.url, s.name, s.cat))
  )
  for (const r of settled) {
    if (r.status === 'fulfilled') all.push(...r.value)
  }

  // 2. 去重 + 过滤近 7 天
  const seen = new Set<string>()
  const SEVEN_DAYS = 7 * 24 * 3600 * 1000
  const cut = Date.now() - SEVEN_DAYS
  const fresh = all
    .filter(it => {
      if (seen.has(it.id)) return false
      seen.add(it.id)
      return it.publishedAt >= cut
    })
    // 关键词过滤(教育/AI 相关)
    .filter(it => isRelevant(it.title + ' ' + (it.excerpt || '')))
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, PROCESS_LIMIT)

  // 3. 调用 DeepSeek 批量加工
  let processed: any[] = []
  const dsKey = ((globalThis as any).process?.env?.DEEPSEEK_API_KEY) ||
                ((globalThis as any).Deno?.env?.get?.('DEEPSEEK_API_KEY'))
  if (dsKey && fresh.length) {
    try {
      const userBody = fresh.map((it, i) =>
        `[${i + 1}] 标题: ${it.title}\n来源: ${it.source}\n摘要原文: ${it.excerpt || '(无)'}\n类别提示: ${it.defaultCategory}`
      ).join('\n---\n')
      const raw = await callDeepSeek(
        [
          { role: 'system', content: SYSTEM },
          { role: 'user',   content: userBody }
        ],
        { temperature: 0.3, maxTokens: 2400, json: true }
      )
      const parsed = tryParseJSON<{ items: any[] }>(raw)
      processed = parsed?.items || []
    } catch (e) {
      processed = []
    }
  }

  // 4. 合并 (即使 AI 失败也兜底返回原始数据)
  const items = fresh.map((it, i) => {
    const ai = processed[i] || {}
    return {
      id: it.id,
      title: it.title,
      summary: String(ai.summary  || it.excerpt || '').slice(0, 80),
      url: it.url,
      source: it.source,
      category: normCategory(ai.category || it.defaultCategory),
      score: Number(ai.score) || 6,
      tags: Array.isArray(ai.tags) ? ai.tags.slice(0, 4).map(String) : [],
      publishedAt: it.publishedAt,
      fetchedAt: Date.now(),
      topReason: String(ai.topReason || '').slice(0, 40)
    }
  })

  items.sort((a, b) => b.score - a.score)
  return jsonResponse({
    fetchedAt: Date.now(),
    count: items.length,
    items: items.slice(0, RETURN_LIMIT)
  })
}

const KEYWORDS = ['AI', '人工智能', '大模型', 'LLM', 'GPT', '教育', '高校', '大学', '课程', '课堂', '教学', '教师', '学生',
                  '思政', '智慧教育', '数字化', '智能体', 'Agent', '科研', 'DeepSeek', '通义', '文心', 'Claude', 'GitHub']

function isRelevant(text: string): boolean {
  const t = text.toLowerCase()
  let hit = 0
  for (const k of KEYWORDS) if (t.includes(k.toLowerCase())) { hit++; if (hit >= 1) return true }
  return false
}

function normCategory(c: any): 'policy'|'case'|'tool'|'research'|'opinion' {
  const v = String(c || '').toLowerCase()
  if (['policy','case','tool','research','opinion'].includes(v)) return v as any
  return 'opinion'
}
