/**
 * GET /api/feed
 *
 * 拉取多源 RSS，按需调用 DeepSeek 做摘要/分类/评分/标签。
 * 命中用户关键词的内容会被额外加权并优先返回。
 */
import { jsonResponse, callDeepSeek, tryParseJSON } from './_lib/deepseek'
import { SOURCES, fetchRSS, regionOf, type RawItem } from './_lib/rss'

export const config = { runtime: 'edge' }

const PROCESS_LIMIT = 70
const RETURN_LIMIT = 60
const CN_RATIO = 0.6
const TIME_WINDOW = 3 * 24 * 3600 * 1000
const SCORE_GATE = 6
const SCORE_GATE_KW = 5

const SYSTEM = `你是 AI × 高等教育资讯编辑。请为每条资讯输出 JSON，字段：
- summary: 不超过 50 字的中文摘要，客观，不重复标题
- category: policy/case/tool/research/opinion 之一
- score: 1-10 整数，衡量“对一名高校计算机/AI 教师的实用价值”
- tags: 不超过 4 个中文短标签
- topReason: 不超过 30 字的“我为什么应该看这条”
请严格输出 JSON 对象 {"items":[{...}] }，顺序与输入一致。`

const AI_WORDS = [
  'ai', '人工智能', '大模型', 'llm', 'gpt', 'claude', 'deepseek',
  '通义', '文心', '智谱', '豆包', 'gemini', 'llama', 'qwen',
  '生成式', 'aigc', '多模态', '智能体', 'agent', 'rag',
  'prompt', '微调', 'fine-tun', '深度学习', '机器学习',
  'chatgpt', 'sora', 'copilot', 'cursor', 'stable diffusion', 'midjourney',
  '大语言模型', '开源模型', '推理模型'
]

const EDU_WORDS = [
  '教育', '高校', '大学', '学院', '课程', '课堂', '教学', '教师',
  '学生', '专业', '学科', '思政', '智慧教育', '教育信息化',
  '教学改革', '慕课', 'mooc', '混合式教学', '双一流', '新工科',
  '专业认证', '教学评价', '人才培养', '本科', '研究生', '职教',
  '学习通', '超星', '雨课堂', '智慧校园', '课件', '作业', '考试',
  '学期', '学校', '教学设计', '教育部'
]

const STRONG_WORDS = [
  'ai教育', 'ai+教育', 'ai赋能教育', 'aigc教育', '智能教育',
  '大模型教育', '大模型教学', '智慧课堂', '智能体教育',
  '教育大模型', 'edtech', '教育科技', '教育智能体',
  '课堂ai', '教学ai', '智能ai助教', 'ai助手', '护航ai',
  '教育大会', '教育峰会', 'ai教育论坛', '教育创新峰会',
  'gai教学', '生成式教育', '数智教育', '泛在学习'
]

const BLACKLIST = [
  '招聘', '内推', '面试题', '简历', '招生章程',
  '培训班', '报名入口', '限时优惠', '折扣', '抽奖',
  '福利社', '补贴', '广告', '推广', '分销', '转发抽奖',
  '中奖', '红包', '游戏充值', '跨年演唱会', '明星',
  '星座', '股票频道', '每日一荐',
  '育儿', '准爸爸', '孕期', '家庭教育', '亲子', '母婴', '宝宝'
]

export default async function handler(req: Request) {
  const url = new URL(req.url)
  const force = url.searchParams.get('force') === '1'
  const userKeywords = (url.searchParams.get('keywords') || '')
    .split(/[\n,，、;；]+/)
    .map(keyword => keyword.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 20)

  const all: RawItem[] = []
  const settled = await Promise.allSettled(
    SOURCES.map(source => fetchRSS(source.url, source.name, source.cat, regionOf(source.name, source.url)))
  )
  for (const result of settled) {
    if (result.status === 'fulfilled') all.push(...result.value)
  }

  const seen = new Set<string>()
  const cutoff = Date.now() - TIME_WINDOW
  const filtered = all
    .filter(item => {
      if (seen.has(item.id)) return false
      seen.add(item.id)
      return item.publishedAt >= cutoff
    })
    .filter((item: RawItem & { _userMatched?: string[] }) => {
      const text = `${item.title} ${item.excerpt || ''}`.toLowerCase()
      const matched = userKeywords.filter(keyword => text.includes(keyword))
      if (matched.length) {
        item._userMatched = matched
        return true
      }
      return isRelevant(item)
    })

  const byTime = (a: RawItem, b: RawItem) => b.publishedAt - a.publishedAt
  const userMatched = filtered
    .filter((item: RawItem & { _userMatched?: string[] }) => item._userMatched?.length)
    .sort(byTime)
    .slice(0, 30)
  const others = filtered.filter((item: RawItem & { _userMatched?: string[] }) => !item._userMatched?.length)
  const remainSlots = Math.max(20, PROCESS_LIMIT - userMatched.length)
  const cnQuota = Math.floor(remainSlots * CN_RATIO)
  const worldQuota = remainSlots - cnQuota
  const cnItems = others.filter(item => item.region === 'cn').sort(byTime).slice(0, cnQuota)
  const worldItems = others.filter(item => item.region === 'world').sort(byTime).slice(0, worldQuota)
  const fresh = [...userMatched, ...cnItems, ...worldItems]

  let processed: any[] = []
  const dsKey = ((globalThis as any).process?.env?.DEEPSEEK_API_KEY) ||
    ((globalThis as any).Deno?.env?.get?.('DEEPSEEK_API_KEY'))

  if (dsKey && fresh.length) {
    try {
      const userHint = userKeywords.length
        ? `\n\n【用户兴趣画像】用户特别关注：${userKeywords.join('、')}\n- 凡涉及这些主题的资讯，score 可以在原判断基础上上调 1-2 分；topReason 里要点明关联。\n- 仅泛泛提及 AI/教育而无这些关键词关联的资讯，score 不超过 6。`
        : ''
      const body = fresh.map((item, index) =>
        `[${index + 1}] 标题：${item.title}\n来源：${item.source}\n摘要原文：${item.excerpt || '(无)'}\n类别提示：${item.defaultCategory}`
      ).join('\n---\n')

      const raw = await callDeepSeek(
        [
          { role: 'system', content: SYSTEM + userHint },
          { role: 'user', content: body }
        ],
        { temperature: 0.3, maxTokens: 2400, json: true }
      )
      processed = tryParseJSON<{ items: any[] }>(raw)?.items || []
    } catch {
      processed = []
    }
  }

  const items = fresh.map((item: RawItem & { _userMatched?: string[] }, index) => {
    const ai = processed[index] || {}
    const matchedKeywords = item._userMatched || []
    const baseScore = Number(ai.score) || 6
    return {
      id: item.id,
      title: item.title,
      summary: String(ai.summary || item.excerpt || '').slice(0, 80),
      url: item.url,
      source: item.source,
      category: normCategory(ai.category || item.defaultCategory),
      score: Math.min(10, baseScore + (matchedKeywords.length ? 3 : 0)),
      tags: Array.isArray(ai.tags) ? ai.tags.slice(0, 4).map(String) : [],
      publishedAt: item.publishedAt,
      fetchedAt: Date.now(),
      topReason: String(ai.topReason || '').slice(0, 40),
      matchedKeywords,
      region: item.region,
      force
    }
  })

  const quality = items
    .filter(item =>
      (item.matchedKeywords?.length && item.score >= SCORE_GATE_KW) ||
      item.score >= SCORE_GATE
    )
    .sort((a, b) => b.score - a.score)

  return jsonResponse({
    fetchedAt: Date.now(),
    count: quality.length,
    items: quality.slice(0, RETURN_LIMIT)
  })
}

function containsAny(text: string, words: string[]) {
  return words.some(word => text.includes(word))
}

function isRelevant(item: { title: string; excerpt?: string; defaultCategory?: string }) {
  const text = `${item.title} ${item.excerpt || ''}`.toLowerCase()

  if (containsAny(text, BLACKLIST)) return false
  if (containsAny(text, STRONG_WORDS)) return true

  const hasAI = containsAny(text, AI_WORDS)
  const hasEdu = containsAny(text, EDU_WORDS)
  if (hasAI && hasEdu) return true
  if (hasAI && item.defaultCategory === 'research') return true
  if (hasEdu && item.defaultCategory === 'policy') return true

  return false
}

function normCategory(category: any): 'policy' | 'case' | 'tool' | 'research' | 'opinion' {
  const value = String(category || '').toLowerCase()
  if (['policy', 'case', 'tool', 'research', 'opinion'].includes(value)) return value as any
  return 'opinion'
}
