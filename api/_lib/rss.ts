/**
 * RSS / Atom 解析 + 信息源配置
 * 在 Edge 中无依赖,使用纯字符串/正则解析。
 */

export interface RawItem {
  id: string
  title: string
  url: string
  source: string
  publishedAt: number
  excerpt?: string
  defaultCategory?: 'policy' | 'case' | 'tool' | 'research' | 'opinion'
}

/** 内置信息源:聚焦 AI × 高校教育 */
export const SOURCES = [
  // 教育部 / 政策
  { name: '教育部 · 通知公告',    url: 'https://www.moe.gov.cn/jyb_xwfb/gzdt_gzgg/rss.xml', cat: 'policy'   },
  // 高校教育报道(36氪 教育)
  { name: '36氪 · 教育',          url: 'https://www.36kr.com/feed-channel/672',             cat: 'opinion'  },
  // 机器之心(AI 研究/案例)
  { name: '机器之心',              url: 'https://www.jiqizhixin.com/rss',                    cat: 'research' },
  // InfoQ AI
  { name: 'InfoQ · AI',           url: 'https://www.infoq.cn/feed/topic/76',                cat: 'tool'     },
  // 量子位
  { name: '量子位',                url: 'https://www.qbitai.com/feed',                       cat: 'opinion'  },
  // GitHub Trending (Daily 中文翻译镜像)
  { name: 'GitHub Trending',      url: 'https://mshibanami.github.io/GitHubTrendingRSS/daily/python.xml', cat: 'tool' },
  // 高校教学动态
  { name: '中国教育新闻网',        url: 'http://www.jyb.cn/rss/zgjy.xml',                    cat: 'policy'   }
] as const

export async function fetchRSS(url: string, sourceName: string, defaultCategory: any): Promise<RawItem[]> {
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 8000)
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'GuangyinBot/1.0 (+https://guangyin.app)' }
    })
    clearTimeout(t)
    if (!r.ok) return []
    const text = await r.text()
    return parseRSS(text, sourceName, defaultCategory)
  } catch {
    return []
  }
}

/** 极简 RSS / Atom 解析 (容错,不依赖 DOM) */
export function parseRSS(xml: string, source: string, defaultCategory: any): RawItem[] {
  const items: RawItem[] = []
  // RSS 2.0
  const rssBlocks = xml.match(/<item[\s\S]*?<\/item>/g) || []
  for (const b of rssBlocks) {
    const title  = pick(b, 'title')
    const link   = pickLink(b, 'rss')
    const desc   = pick(b, 'description') || pick(b, 'content:encoded')
    const date   = pick(b, 'pubDate') || pick(b, 'dc:date')
    if (!title || !link) continue
    items.push({
      id: hashId(link),
      title: stripHtml(title),
      url: link,
      source,
      publishedAt: parseDate(date),
      excerpt: stripHtml(desc).slice(0, 240),
      defaultCategory
    })
  }
  if (items.length) return items
  // Atom
  const atomBlocks = xml.match(/<entry[\s\S]*?<\/entry>/g) || []
  for (const b of atomBlocks) {
    const title  = pick(b, 'title')
    const link   = pickLink(b, 'atom')
    const desc   = pick(b, 'summary') || pick(b, 'content')
    const date   = pick(b, 'updated') || pick(b, 'published')
    if (!title || !link) continue
    items.push({
      id: hashId(link),
      title: stripHtml(title),
      url: link,
      source,
      publishedAt: parseDate(date),
      excerpt: stripHtml(desc).slice(0, 240),
      defaultCategory
    })
  }
  return items
}

function pick(block: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i')
  const m = block.match(re)
  if (!m) return ''
  let s = m[1]
  s = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  return s.trim()
}

function pickLink(block: string, kind: 'rss' | 'atom'): string {
  if (kind === 'rss') {
    const m = block.match(/<link[^>]*>([^<]+)<\/link>/i)
    if (m) return m[1].trim()
    const g = block.match(/<guid[^>]*>([^<]+)<\/guid>/i)
    if (g && /^https?:/i.test(g[1])) return g[1].trim()
    return ''
  }
  const m1 = block.match(/<link[^>]*href=["']([^"']+)["']/i)
  if (m1) return m1[1]
  return ''
}

function stripHtml(s: string): string {
  return (s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
}

function parseDate(s: string): number {
  if (!s) return Date.now()
  const t = Date.parse(s)
  return isNaN(t) ? Date.now() : t
}

/** 简单字符串哈希 → 短 id */
export function hashId(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h) + s.charCodeAt(i)
  return 'fi_' + (h >>> 0).toString(36)
}
