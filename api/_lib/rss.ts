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
  region?: 'cn' | 'world'
}

/** 判断信息源归属: 含 🌍 / 国外主要域名 → world,其余 → cn */
export function regionOf(name: string, url: string): 'cn' | 'world' {
  if (name.includes('🌍')) return 'world'
  const host = url.toLowerCase()
  const FOREIGN = [
    'reddit.com', 'hnrss.org', 'arxiv.org', 'huggingface.co',
    'wired.com', 'techcrunch.com', 'theverge.com', 'venturebeat.com',
    'a16z.com', 'technologyreview.com', 'classcentral.com', 'educause.edu',
    'edsurge.com', 'insidehighered.com', 'lilianweng.github.io',
    'sebastianraschka.com', 'deeplearning.ai', 'producthunt.com',
    'tldr.tech', 'tldrtech', 'rsshub.app/huggingface', 'rsshub.app/tldrtech'
  ]
  for (const d of FOREIGN) if (host.includes(d)) return 'world'
  return 'cn'
}

/** 内置信息源:聚焦 AI × 高校教育 (47 条,四大分区均衡)
 *  失败的源会被 Promise.allSettled 自动跳过,不阻塞其他源
 *  RSSHub 公共实例(rsshub.app)间歇限流属正常现象,下次刷新会重试
 */
export const SOURCES = [
  // ============ 官方权威 / 高教政策 (policy) ============
  { name: '教育部 · 通知公告',     url: 'https://www.moe.gov.cn/jyb_xwfb/gzdt_gzgg/rss.xml',                     cat: 'policy'   },
  { name: '中国教育新闻网',          url: 'http://www.jyb.cn/rss/zgjy.xml',                                        cat: 'policy'   },
  { name: '中国教育报',              url: 'http://paper.jyb.cn/rss/index.xml',                                     cat: 'policy'   },
  { name: '中国教育在线',            url: 'https://news.eol.cn/rss.xml',                                           cat: 'policy'   },
  { name: 'Inside Higher Ed',     url: 'https://www.insidehighered.com/rss.xml',                                cat: 'policy'   },
  { name: 'EdSurge · 教育科技',     url: 'https://www.edsurge.com/articles_rss',                                  cat: 'policy'   },
  { name: 'Educause Review',      url: 'https://er.educause.edu/rss',                                           cat: 'policy'   },
  { name: 'Class Central Report', url: 'https://www.classcentral.com/report/feed/',                             cat: 'policy'   },

  // ============ 学术研究 (research) ============
  { name: '机器之心',               url: 'https://www.jiqizhixin.com/rss',                                        cat: 'research' },
  { name: 'arXiv · cs.AI',        url: 'http://export.arxiv.org/rss/cs.AI',                                     cat: 'research' },
  { name: 'arXiv · cs.CL (计算语言学)',url: 'http://export.arxiv.org/rss/cs.CL',                                  cat: 'research' },
  { name: 'arXiv · cs.LG (机器学习)',url: 'http://export.arxiv.org/rss/cs.LG',                                     cat: 'research' },
  { name: 'arXiv · cs.CY (计算与社会)',url: 'http://export.arxiv.org/rss/cs.CY',                                  cat: 'research' },
  { name: 'arXiv · cs.HC (人机交互)',url: 'http://export.arxiv.org/rss/cs.HC',                                     cat: 'research' },
  { name: 'Hugging Face Blog',    url: 'https://huggingface.co/blog/feed.xml',                                  cat: 'research' },
  { name: 'The Batch · 吴恩达',  url: 'https://www.deeplearning.ai/the-batch/feed/',                           cat: 'research' },
  { name: "Lil'Log",              url: 'https://lilianweng.github.io/index.xml',                                cat: 'research' },
  { name: 'Sebastian Raschka',    url: 'https://sebastianraschka.com/rss_feed.xml',                             cat: 'research' },

  // ============ 技术社区 (tool) ============
  { name: 'InfoQ · AI',           url: 'https://www.infoq.cn/feed/topic/76',                                    cat: 'tool'     },
  { name: 'GitHub Trending',      url: 'https://mshibanami.github.io/GitHubTrendingRSS/daily/all.xml',          cat: 'tool'     },
  { name: 'Hacker News · 首页',  url: 'https://hnrss.org/frontpage',                                           cat: 'tool'     },
  { name: '阮一峰 · 科技周刊',  url: 'https://www.ruanyifeng.com/blog/atom.xml',                              cat: 'tool'     },
  { name: 'V2EX · 热议',          url: 'https://www.v2ex.com/index.xml',                                        cat: 'tool'     },
  { name: 'B站 · 知识区',         url: 'https://rsshub.app/bilibili/partion/36',                                cat: 'tool'     },
  { name: 'B站 · 科技数码',       url: 'https://rsshub.app/bilibili/partion/188',                               cat: 'tool'     },
  { name: '阿里云开发者社区',      url: 'https://developer.aliyun.com/rss/all',                                  cat: 'tool'     },
  { name: '开源中国 · 资讯',     url: 'https://www.oschina.net/news/rss',                                      cat: 'tool'     },
  { name: 'SegmentFault 思否',     url: 'https://segmentfault.com/feeds',                                        cat: 'tool'     },
  { name: '廖雪峰',                url: 'https://www.liaoxuefeng.com/feed',                                      cat: 'tool'     },
  { name: '张鑫旭 · 前端',         url: 'https://www.zhangxinxu.com/wordpress/feed/',                            cat: 'tool'     },
  { name: 'CSDN · 人工智能',       url: 'https://blog.csdn.net/Blog/Articles/Type/AI/feed.xml',                  cat: 'tool'     },

  // ============ 媒体观点 (opinion) ============
  { name: '36氪 · 教育',           url: 'https://www.36kr.com/feed-channel/672',                                 cat: 'opinion'  },
  { name: '量子位',                 url: 'https://www.qbitai.com/feed',                                           cat: 'opinion'  },
  { name: '少数派',                 url: 'https://sspai.com/feed',                                                cat: 'opinion'  },
  { name: '虎嗅',                   url: 'https://www.huxiu.com/rss/0.xml',                                       cat: 'opinion'  },
  { name: '知乎日报',               url: 'https://daily.zhihu.com/rss',                                           cat: 'opinion'  },
  { name: '钛媒体',                 url: 'https://www.tmtpost.com/rss.xml',                                       cat: 'opinion'  },
  { name: '极客公园',               url: 'https://www.geekpark.net/rss',                                          cat: 'opinion'  },
  { name: '爱范儿',                 url: 'https://www.ifanr.com/feed',                                            cat: 'opinion'  },
  { name: '雷锋网',                 url: 'https://www.leiphone.com/feed',                                         cat: 'opinion'  },
  { name: 'PingWest 品玩',          url: 'https://www.pingwest.com/feed',                                         cat: 'opinion'  },
  { name: 'cnBeta',                url: 'https://m.cnbeta.com/wap/rss.xml',                                      cat: 'opinion'  },
  { name: '小红书 · 探索',         url: 'https://rsshub.app/xiaohongshu/discovery',                              cat: 'opinion'  },
  { name: 'MIT Technology Review',url: 'https://www.technologyreview.com/feed/',                                cat: 'opinion'  },
  { name: 'The Verge · AI',       url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',     cat: 'opinion'  },
  { name: 'Wired',                url: 'https://www.wired.com/feed/rss',                                        cat: 'opinion'  },
  { name: 'VentureBeat · AI',     url: 'https://venturebeat.com/category/ai/feed/',                             cat: 'opinion'  },
  { name: 'TechCrunch · AI',      url: 'https://techcrunch.com/category/artificial-intelligence/feed/',         cat: 'opinion'  },
  // ········ 知乎话题 / 热榜 (RSSHub 转接,足够足够鲜活的中文讨论) ········
  { name: '知乎 · 热榜',           url: 'https://rsshub.app/zhihu/hotlist',                                      cat: 'opinion'  },
  { name: '知乎 · 高等教育话题',  url: 'https://rsshub.app/zhihu/topic/19551147',                               cat: 'opinion'  },
  { name: '知乎 · 人工智能话题',  url: 'https://rsshub.app/zhihu/topic/19594415',                               cat: 'opinion'  },
  { name: '知乎 · 在线教育话题',  url: 'https://rsshub.app/zhihu/topic/19551154',                               cat: 'opinion'  },
  // ········ 🔥 每日热榜 (RSSHub 转接,仅供参考 · 不列主推送) ········
  { name: '🔥 微博热搜',         url: 'https://rsshub.app/weibo/search/hot',                                   cat: 'opinion'  },
  { name: '🔥 B站热门',           url: 'https://rsshub.app/bilibili/popular/all',                               cat: 'opinion'  },
  { name: '🔥 36氪 24h热榜',     url: 'https://rsshub.app/36kr/hot-list',                                      cat: 'opinion'  },
  { name: '🔥 IT之家 24h',         url: 'https://rsshub.app/ithome/ranking/24h',                                 cat: 'opinion'  },
  { name: '🔥 百度热搜',         url: 'https://rsshub.app/baidu/realtime',                                     cat: 'opinion'  },
  { name: '🔥 抖音热搜',         url: 'https://rsshub.app/douyin/hot',                                         cat: 'opinion'  },
  // ········ 🌍 国外热榜 与高信息密度源 ········
  { name: '🌍 Hacker News · Best',     url: 'https://hnrss.org/best',                                                cat: 'tool'     },
  { name: '🌍 Hacker News · Front',    url: 'https://hnrss.org/frontpage',                                           cat: 'tool'     },
  { name: '🌍 Product Hunt · Daily',   url: 'https://www.producthunt.com/feed',                                      cat: 'tool'     },
  { name: '🌍 Reddit r/MachineLearning', url: 'https://www.reddit.com/r/MachineLearning/hot.rss',                       cat: 'research' },
  { name: '🌍 Reddit r/LocalLLaMA',      url: 'https://www.reddit.com/r/LocalLLaMA/hot.rss',                            cat: 'research' },
  { name: '🌍 Reddit r/artificial',     url: 'https://www.reddit.com/r/artificial/hot.rss',                            cat: 'opinion'  },
  { name: '🌍 Reddit r/education',      url: 'https://www.reddit.com/r/education/hot.rss',                             cat: 'opinion'  },
  { name: '🌍 The Verge',                url: 'https://www.theverge.com/rss/index.xml',                                 cat: 'opinion'  },
  { name: '🌍 VentureBeat · AI',       url: 'https://venturebeat.com/category/ai/feed/',                              cat: 'opinion'  },
  { name: '🌍 a16z · Blog',            url: 'https://a16z.com/feed/',                                                 cat: 'opinion'  },
  { name: '🌍 HuggingFace · Daily Papers', url: 'https://rsshub.app/huggingface/daily-papers',                       cat: 'research' },
  { name: '🌍 TLDR Tech Newsletter',     url: 'https://rsshub.app/tldrtech',                                            cat: 'tool'     },
  // ········ 🍼 育儿 / 准爸爸专区 (补充家庭领域) ········
  { name: '🍼 知乎 · 育儿话题',     url: 'https://rsshub.app/zhihu/topic/19550874',                                cat: 'opinion'  },
  { name: '🍼 Google News · 育儿',  url: 'https://news.google.com/rss/search?q=%E8%82%B2%E5%84%BF&hl=zh-CN&gl=CN&ceid=CN:zh-Hans', cat: 'opinion'  },
  { name: '🍼 Google News · 准爸爸', url: 'https://news.google.com/rss/search?q=%E5%87%86%E7%88%B8%E7%88%B8&hl=zh-CN&gl=CN&ceid=CN:zh-Hans', cat: 'opinion'  }
] as const

export async function fetchRSS(url: string, sourceName: string, defaultCategory: any, region: 'cn' | 'world' = 'cn'): Promise<RawItem[]> {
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
    return parseRSS(text, sourceName, defaultCategory, region)
  } catch {
    return []
  }
}

/** 极简 RSS / Atom 解析 (容错,不依赖 DOM) */
export function parseRSS(xml: string, source: string, defaultCategory: any, region: 'cn' | 'world' = 'cn'): RawItem[] {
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
      defaultCategory,
      region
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
      defaultCategory,
      region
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
