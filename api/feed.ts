/**
 * GET /api/feed
 *
 * 拉取多源 RSS,按需调用 DeepSeek 加工(摘要/分类/打分/标签/topReason),
 * 命中订阅关键词加权,按 score 排序后返回前 30 条。
 *
 * 客户端会做自身的 IndexedDB 去重 / 用户字段保留。
 */
import { jsonResponse, errorResponse, callDeepSeek, tryParseJSON } from './_lib/deepseek'
import { SOURCES, fetchRSS, regionOf, type RawItem } from './_lib/rss'

export const config = { runtime: 'edge' }

const PROCESS_LIMIT = 70      // AI 加工上限
const RETURN_LIMIT  = 60      // 返回上限 (从 100 降到 60,精选高分)
const CN_RATIO      = 0.6     // 国内/国外配额 6:4
const TIME_WINDOW   = 3 * 24 * 3600 * 1000   // 3 天 (从 7 天收紧)
const SCORE_GATE    = 6       // 通用阈值: AI 打分 < 6 直接丢
const SCORE_GATE_KW = 5       // 用户关键词命中可放宽到 5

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

  // 用户自定义关键词(逗号分隔,最多 20 个)
  const userKws = (url.searchParams.get('keywords') || '')
    .split(/[,，\s]+/)
    .map(s => s.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 20)

  // 1. 并行抓 RSS (注入 region 字段)
  const all: RawItem[] = []
  const settled = await Promise.allSettled(
    SOURCES.map(s => fetchRSS(s.url, s.name, s.cat, regionOf(s.name, s.url)))
  )
  for (const r of settled) {
    if (r.status === 'fulfilled') all.push(...r.value)
  }

  // 2. 去重 + 过滤近 3 天
  const seen = new Set<string>()
  const cut = Date.now() - TIME_WINDOW
  const filtered = all
    .filter(it => {
      if (seen.has(it.id)) return false
      seen.add(it.id)
      return it.publishedAt >= cut
    })
    // 关键词过滤: 命中用户自定义关键词 绝对优先(绕过通用过滤) → 打 _userMatched 标记
    .filter((it: any) => {
      const text = (it.title + ' ' + (it.excerpt || '')).toLowerCase()
      const matched = userKws.filter(k => text.includes(k))
      if (matched.length) {
        it._userMatched = matched
        return true
      }
      return isRelevant(it)
    })

  // 2.5 【修 Bug】用户关键词命中 → 全部入选,不参与配额裁剪
  const byTime = (a: RawItem, b: RawItem) => b.publishedAt - a.publishedAt
  const userMatched = filtered
    .filter((it: any) => it._userMatched && it._userMatched.length)
    .sort(byTime)
    .slice(0, 30)
  const others = filtered.filter((it: any) => !(it._userMatched && it._userMatched.length))
  const remainSlots = Math.max(20, PROCESS_LIMIT - userMatched.length)
  const cnQuota    = Math.floor(remainSlots * CN_RATIO)
  const worldQuota = remainSlots - cnQuota
  const cnArr    = others.filter(it => it.region === 'cn').sort(byTime).slice(0, cnQuota)
  const worldArr = others.filter(it => it.region === 'world').sort(byTime).slice(0, worldQuota)
  const fresh = [...userMatched, ...cnArr, ...worldArr]

  // 3. 调用 DeepSeek 批量加工 【修 Bug】把用户关键词作为提示注入
  let processed: any[] = []
  const dsKey = ((globalThis as any).process?.env?.DEEPSEEK_API_KEY) ||
                ((globalThis as any).Deno?.env?.get?.('DEEPSEEK_API_KEY'))
  if (dsKey && fresh.length) {
    try {
      const userKwHint = userKws.length
        ? `\n\n【用户兴趣画像】用户特别关注:${userKws.join('、')}\n— 凡涉及任一话题的资讯,score 应额外 +1 到 +2;topReason 中明确点出与哪个关键词的关联。\n— 仅泛泛"AI/教育"而无用户关键词关联的资讯,score 不超过 6。`
        : ''
      const userBody = fresh.map((it, i) =>
        `[${i + 1}] 标题: ${it.title}\n来源: ${it.source}\n摘要原文: ${it.excerpt || '(无)'}\n类别提示: ${it.defaultCategory}`
      ).join('\n---\n')
      const raw = await callDeepSeek(
        [
          { role: 'system', content: SYSTEM + userKwHint },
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

  // 4. 合并 (即使 AI 失败也兌底返回原始数据); 命中用户关键词的东西分数 +3 置顶
  const items = fresh.map((it: any, i) => {
    const ai = processed[i] || {}
    const userMatchedKws: string[] = it._userMatched || []
    const baseScore = Number(ai.score) || 6
    return {
      id: it.id,
      title: it.title,
      summary: String(ai.summary || it.excerpt || '').slice(0, 80),
      url: it.url,
      source: it.source,
      category: normCategory(ai.category || it.defaultCategory),
      score: Math.min(10, baseScore + (userMatchedKws.length ? 3 : 0)),
      tags: Array.isArray(ai.tags) ? ai.tags.slice(0, 4).map(String) : [],
      publishedAt: it.publishedAt,
      fetchedAt: Date.now(),
      topReason: String(ai.topReason || '').slice(0, 40),
      matchedKeywords: userMatchedKws,
      region: it.region
    }
  })

  // 5. 质量阈值: 用户词命中保留(>=5),其余必须 score>=6
  const quality = items.filter(it =>
    (it.matchedKeywords && it.matchedKeywords.length && it.score >= SCORE_GATE_KW) ||
    it.score >= SCORE_GATE
  )
  quality.sort((a, b) => b.score - a.score)

  return jsonResponse({
    fetchedAt: Date.now(),
    count: quality.length,
    items: quality.slice(0, RETURN_LIMIT)
  })
}

/* ============================================================
 *  严格化过滤策略 (v3)
 *  原调: 任一词命中即放行 → 奞送严重
 *  新调:
 *    1. 黑名单命中 → 直接驳回(招聘/广告/抽奖等)
 *    2. 强信号词(AI×教育复合词) → 单命中即放行
 *    3. AI词 + 教育词 双命中 → 放行
 *    4. AI单命中 + research 类源 → 放行 (arXiv/HF 之类天然对教师有价值)
 *    5. 教育单命中 + policy 类源 → 放行 (教育部之类天然是教育内容)
 *    6. 其他单词命中 → 驳回
 * ============================================================ */

// AI / 技术大类词
const AI_WORDS = [
  'ai', '人工智能', '大模型', 'llm', 'gpt', 'claude', 'deepseek',
  '通义', '文心', '智谱', '豆包', 'gemini', 'llama', 'qwen',
  '生成式', 'aigc', '多模态', '智能体', 'agent', 'rag',
  'prompt', '微调', 'fine-tun', '深度学习', '机器学习',
  'chatgpt', 'sora', 'copilot', 'cursor', 'stable diffusion', 'midjourney',
  '大语言模型', '开源模型', '推理模型'
]

// 高教 / 教学大类词
const EDU_WORDS = [
  '教育', '高校', '大学', '学院', '课程', '课堂', '教学', '教师',
  '学生', '专业', '学科', '思政', '智慧教育', '教育信息化',
  '教学改革', '慕课', 'mooc', '混合式教学', '双一流', '新工科',
  '专业认证', '教学评价', '人才培养', '本科', '研究生', '职教',
  '学习通', '超星', '雨课堂', '智慧树', '课件', '作业', '考试',
  '学期', '学校', '教学设计', '教育部'
]

// 强信号 (AI×教育 复合词 / 会议热点 / 平台新功能) — 单命中即收
const STRONG_WORDS = [
  'ai教育', 'ai+教育', 'ai赋能教育', 'aigc教育', '智能教育',
  '大模型教育', '大模型教学', '智慧课堂', '智能体教育',
  '教育大模型', 'edtech', '教育科技', '教育智能体',
  '课堂ai', '教学ai', '智能ai助教', 'ai助手', '护航ai',
  // 会议 / 事件
  '教育大会', '教育峰会', 'ai教育论坛', '教育创新峰会',
  'gai教学', '生成式教育', '数智教育', '泛在学习'
]

// 黑名单 — 命中即驳回
const BLACKLIST = [
  '招聘', '内推', '面试题', '简历', '招生章程',
  '培训班', '报名入口', '限时优惠', '折扣', '抽奖',
  '福利社', '补薪', '广告', '推广', '分销', '转发抽奖',
  '中奖', '红包', '游戏充值', '跨年演唱会', '明星',
  '星座', '星鲜', '股票涵道', '每日一讯'
]

function containsAny(text: string, words: string[]): boolean {
  for (const w of words) if (text.includes(w)) return true
  return false
}

function isRelevant(item: { title: string; excerpt?: string; defaultCategory: string }): boolean {
  const text = (item.title + ' ' + (item.excerpt || '')).toLowerCase()

  // 1. 黑名单手起刀落
  if (containsAny(text, BLACKLIST)) return false

  // 2. 强信号词 — 单命中即收
  if (containsAny(text, STRONG_WORDS)) return true

  // 3. 双维词命中判断
  const hasAI  = containsAny(text, AI_WORDS)
  const hasEdu = containsAny(text, EDU_WORDS)
  if (hasAI && hasEdu) return true

  // 4. 源类型优待: research 源只要谈 AI 就收, policy 源只要谈教育就收
  if (hasAI  && item.defaultCategory === 'research') return true
  if (hasEdu && item.defaultCategory === 'policy')   return true

  return false
}

function normCategory(c: any): 'policy'|'case'|'tool'|'research'|'opinion' {
  const v = String(c || '').toLowerCase()
  if (['policy','case','tool','research','opinion'].includes(v)) return v as any
  return 'opinion'
}
