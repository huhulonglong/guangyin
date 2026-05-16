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

/** 内置信息源:聚焦 AI × 高校教育 (22 条,四大分区均衡)
 *  失败的源会被 Promise.allSettled 自动跳过,不阻塞其他源
 */
export const SOURCES = [
  // ============ 官方权威 (policy) ============
  { name: '教育部 · 通知公告',     url: 'https://www.moe.gov.cn/jyb_xwfb/gzdt_gzgg/rss.xml',                    cat: 'policy'   },
  { name: '教育部 · 政策文件',     url: 'https://www.moe.gov.cn/jyb_xxgk/moe_1777/moe_1778/rss.xml',           cat: 'policy'   },
  { name: '中国教育新闻网',          url: 'http://www.jyb.cn/rss/zgjy.xml',                                       cat: 'policy'   },
  { name: '中国教育报',              url: 'http://paper.jyb.cn/rss/index.xml',                                    cat: 'policy'   },
  { name: '科技部 · 资讯动态',     url: 'https://www.most.gov.cn/kjbgz/index_rss.xml',                          cat: 'policy'   },
  { name: 'UNESCO Education',     url: 'https://www.unesco.org/en/articles/feed?topic=education',              cat: 'policy'   },

  // ============ 学术研究 (research) ============
  { name: '机器之心',               url: 'https://www.jiqizhixin.com/rss',                                       cat: 'research' },
  { name: 'arXiv · cs.AI',       url: 'http://export.arxiv.org/rss/cs.AI',                                     cat: 'research' },
  { name: 'arXiv · cs.CY (计算与社会)',url: 'http://export.arxiv.org/rss/cs.CY',                                  cat: 'research' },
  { name: 'Hugging Face Blog',    url: 'https://huggingface.co/blog/feed.xml',                                  cat: 'research' },
  { name: 'Google Research Blog', url: 'https://research.google/blog/rss/',                                     cat: 'research' },
  { name: 'OpenAI Blog',          url: 'https://openai.com/blog/rss.xml',                                       cat: 'research' },

  // ============ 技术社区 (tool) ============
  { name: 'InfoQ · AI',           url: 'https://www.infoq.cn/feed/topic/76',                                    cat: 'tool'     },
  { name: 'GitHub Trending',      url: 'https://mshibanami.github.io/GitHubTrendingRSS/daily/all.xml',          cat: 'tool'     },
  { name: 'Hacker News · 首页',  url: 'https://hnrss.org/frontpage',                                           cat: 'tool'     },
  { name: '阮一峰 · 科技爱好者周刊',url: 'https://www.ruanyifeng.com/blog/atom.xml',                            cat: 'tool'     },
  { name: 'V2EX · 热议',          url: 'https://www.v2ex.com/index.xml',                                        cat: 'tool'     },
  // 哔哩哔哩 (走 RSSHub 公共实例转接,应用侧不需翻墙)
  { name: 'B站 · 知识区热门',     url: 'https://rsshub.app/bilibili/partion/36',                                cat: 'tool'     },
  { name: 'B站 · 科技数码',       url: 'https://rsshub.app/bilibili/partion/188',                               cat: 'tool'     },

  // ============ 媒体观点 (opinion) ============
  { name: '36氪 · 教育',           url: 'https://www.36kr.com/feed-channel/672',                                 cat: 'opinion'  },
  { name: '量子位',                 url: 'https://www.qbitai.com/feed',                                           cat: 'opinion'  },
  { name: '少数派',                 url: 'https://sspai.com/feed',                                                cat: 'opinion'  },
  { name: '虎嗅',                   url: 'https://www.huxiu.com/rss/0.xml',                                       cat: 'opinion'  },
  { name: '知乎日报',               url: 'https://daily.zhihu.com/rss',                                           cat: 'opinion'  },
  { name: '钛媒体',                 url: 'https://www.tmtpost.com/rss.xml',                                       cat: 'opinion'  },
  // 小红书 (RSSHub 转接,实验性:小红书反爬严,可能间歇失败)
  { name: '小红书 · 探索',         url: 'https://rsshub.app/xiaohongshu/discovery',                              cat: 'opinion'  },
  { name: 'MIT Technology Review',url: 'https://www.technologyreview.com/feed/',                                cat: 'opinion'  }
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
