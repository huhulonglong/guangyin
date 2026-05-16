# 光阴 · GuangYin

> 一座写给高校教师的小园林。一日之事 · 一念之得 · 一句之省。

为高校教师（以计算机/AI 为主）打造的纯客户端 PWA 工作生活助手：
个人事务管理 + 每日 20 条 AI×教育精选速递 + 灵感库 + 四时辰主题 + 光阴箴言。
**本地优先、不上云、不打扰。**

---

## ✨ 核心功能

| 模块 | 说明 |
| ---- | ---- |
| 今日 | 时辰问候 / 农历节气 / 光阴箴言 / 今日重器 TOP3 / 智教速递头条 |
| 速记 | 一段话即可成事，DeepSeek 解析标题/分类/优先级/标签/截止 |
| 智教速递 | 每日抓取 7+ 信源 RSS，AI 摘要 + 评分 + topReason，Feature/Standard 双形态卡片 |
| 速递详情 | AI 给三条「如何落地到我的课程」建议，可一键存灵感库 |
| 灵感 | Pinterest 式不规则瀑布流，支持化为事务、AI 落地建议 |
| 回顾 | 周/月/年三尺度，类目分布、已成之事、AI 综览 |
| 光阴年轮 | 365 日热力 + 时辰偏好柱，知所从来 |
| 我的 | 关注方向 / 关键词订阅 / 时辰主题 / 字号 / PIN 加锁 / 数据保险栓 |
| 引导 | 4 步开场仪式，从一句箴言开始 |

## 🎨 设计语言

- **配色**：墨黑 `#1A1A1A` × 宣纸白 `#F7F4ED` × 朱砂 `#B8362F`，辅以暗金 / 墨青 / 黛蓝
- **字体**：思源宋体 + 思源黑体 + Inter + Fraunces，中英双语协奏
- **四时辰主题**：晨 / 昼 / 暮 / 夜，按当地时间自动切换，亦可手动选定
- **东方编辑美学**：朱砂句读、印章款识、衬线 Display 大字、克制留白
- **零 AI 感**：杜绝彩虹渐变、紫色系、星星图标与 emoji 叠加

## 🛠 技术栈

- Vue 3 + Vite 5 + TypeScript
- Pinia（状态）/ Dexie.js（IndexedDB）/ vue-router 4
- dayjs + lunar-typescript（农历节气干支）
- vite-plugin-pwa + workbox（离线 / 安装）
- Vercel Edge Functions（DeepSeek 代理 + RSS 聚合 + Cron）

## 📂 目录结构

```
guangyin/
├─ api/                       # Vercel Edge Functions
│  ├─ _lib/{deepseek,rss}.ts
│  ├─ deepseek/{parse,apply,summary}.ts
│  ├─ feed.ts                 # 多源 RSS + AI 加工
│  └─ cron.ts                 # 每日 7:00 / 20:00 预热
├─ public/
│  ├─ favicon.svg / apple-touch-icon.svg
│  └─ icons/{icon,icon-maskable}.svg
├─ src/
│  ├─ assets/styles/{tokens,themes,global}.css   # 设计令牌 + 四时辰
│  ├─ components/             # BrushDate / QuoteCard / TaskCard / FeedCard ...
│  ├─ composables/{useTheme,useDailyQuote}.ts
│  ├─ data/quotes.json        # 90 条光阴箴言
│  ├─ db/{schema,index}.ts    # Dexie 表结构
│  ├─ stores/                 # tasks / feed / inspiration / settings
│  ├─ pages/                  # Today / Capture / Feed / FeedDetail / Inspiration / Review / Stats / Settings / Onboarding
│  ├─ utils/{time,lunar,export}.ts
│  ├─ router/index.ts
│  ├─ App.vue / main.ts
├─ index.html
├─ vite.config.ts             # PWA 配置
├─ vercel.json                # cron + rewrites
├─ tsconfig.json
└─ package.json
```

## 🚀 本地开发

```powershell
# 1. 安装依赖
npm install

# 2. 配置 DeepSeek（开发也可用，否则 AI 接口走兜底）
copy .env.example .env.local
# 在 .env.local 填入 DEEPSEEK_API_KEY=sk-xxxx

# 3. 启动 Vite 开发服务器
npm run dev

# 4. 启动 Edge Functions（推荐用 Vercel CLI 联调）
npm i -g vercel
vercel dev
```

> 直接 `npm run dev` 时 `/api/*` 不可用；联调请用 `vercel dev`，端口 3000。

## ☁️ 部署到 Vercel（推荐）

1. 在 [vercel.com](https://vercel.com) 用邮箱或 GitHub 注册
2. `vercel link` 关联本仓库（或直接拖拽导入）
3. Project Settings → Environment Variables，添加：
   - `DEEPSEEK_API_KEY` = `sk-xxxxxxxx`
   - `DEEPSEEK_MODEL`   = `deepseek-chat`（可选）
4. `vercel --prod` 一键发布
5. Cron 已在 `vercel.json` 配置：每日 07:00 与 20:00 自动预热

> Hobby 套餐每日 Cron 上限 2 次，本项目恰好取「晨」与「暮」两次。

## 🔐 隐私与数据

- 全部数据 **存于浏览器 IndexedDB**，不经任何后端
- 「我的 → 数据保险栓」可一键导出 JSON / Markdown / CSV / ICS
- 「我的 → 隐私 PIN」对私密事务进行 SHA-256 哈希加锁
- DeepSeek API key 只存在 Vercel Edge 环境变量，前端不感知

## 📅 信源（可在 `api/_lib/rss.ts` 增删）

| 类别 | 来源 |
| ---- | ---- |
| 政策 | 教育部 · 通知公告、中国教育新闻网 |
| 案例 | 36氪 · 教育、量子位 |
| 研究 | 机器之心 |
| 工具 | InfoQ · AI、GitHub Trending |

## 🌗 四时辰

| 时段 | 时辰 | 主题感 |
| ---- | ---- | ---- |
| 06:00–11:00 | 晨 DAWN | 宣纸白 + 微暖金 |
| 11:00–17:00 | 昼 DAY | 标准墨白 |
| 17:00–20:00 | 暮 DUSK | 暖夕橙 + 朱砂 |
| 20:00–06:00 | 夜 NIGHT | 深墨青 |

## 📜 光阴箴言

90 条精选东方箴言（庄子、苏轼、王阳明、朱熹、陶渊明……），
按日期种子稳定取一句，同一日内固定不变。

## 📝 开发约定

- 所有页面统一：`AppHeader → container → fade-up sections`
- 字体类：`.serif` `.en` `.en-serif` `.mono`
- 颜色：仅用 CSS 变量（见 `tokens.css`），勿写死十六进制
- 动画：`fade-up / route-fade`，`var(--dur-*)` `var(--ease-out)`
- 任何 AI 接口失败均需有「兜底文案 + 静默」，不阻塞主流程

## 📄 License

MIT © 光阴
