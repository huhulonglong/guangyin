/**
 * 光阴 · 数据模型 (Dexie / IndexedDB Schema)
 * 所有数据本地存储,不上云
 */

export type TaskStatus = 'pending' | 'done' | 'archived' | 'cancelled'
export type TaskPriority = 'low' | 'normal' | 'high' | 'critical'
export type TaskCategory =
  | 'work' | 'life' | 'study' | 'health' | 'finance'
  | 'teaching' | 'research' | 'admin' | 'other'

export interface Task {
  id?: number
  title: string
  note?: string
  category: TaskCategory
  tags: string[]
  priority: TaskPriority
  status: TaskStatus
  /** 计划开始时间戳 (ms) */
  scheduledAt?: number
  /** 截止时间戳 (ms) */
  dueAt?: number
  /** 单次提醒时间戳 (ms) */
  remindAt?: number
  /** 本轮提醒已触发时间戳 (ms) */
  remindedAt?: number
  /** 完成时间戳 (ms) */
  completedAt?: number
  /** 重复规则: 'daily' | 'weekly' | 'monthly' | 'cron:0 9 * * 1' | undefined */
  repeat?: string
  /** 是否私密 (需要 PIN 解锁后查看) */
  encrypted?: boolean
  /** AI 解析得分 0-100 */
  aiScore?: number
  /** 关联的 Feed 项 ID (灵感→事务) */
  linkedFeedId?: string
  createdAt: number
  updatedAt: number
}

export type FeedCategory = 'policy' | 'case' | 'tool' | 'research' | 'opinion'
export interface FeedItem {
  /** 唯一 ID (基于 url 生成) */
  id: string
  title: string
  /** AI 摘要 (50 字内) */
  summary: string
  /** 原文 URL */
  url: string
  /** 来源名称 */
  source: string
  /** AI 自动分类 */
  category: FeedCategory
  /** AI 评分 1-10 */
  score: number
  /** 标签 */
  tags: string[]
  /** 发布时间戳 */
  publishedAt: number
  /** 入库时间戳 */
  fetchedAt: number
  /** 是否被本人收藏 */
  bookmarked?: boolean
  /** 是否标为稍后读 */
  laterRead?: boolean
  /** 是否已读 */
  read?: boolean
  /** TOP 推荐理由 (DeepSeek 给) */
  topReason?: string
  /** 用户备注 */
  note?: string
  /** 命中的用户自定义关键词 (后端返回) */
  matchedKeywords?: string[]
}

export interface Inspiration {
  id?: number
  /** 来源类型: feed/manual/share */
  source: 'feed' | 'manual' | 'share'
  /** 关联 FeedItem.id */
  feedItemId?: string
  /** 内容标题 */
  title: string
  /** 用户的想法 / 备注 */
  thought: string
  /** AI 给的"如何落地到课程"建议 */
  applyHint?: string
  /** 标签 */
  tags: string[]
  /** 关联到的事务 ID */
  linkedTaskIds?: number[]
  createdAt: number
  updatedAt: number
}

export interface Settings {
  id: 'singleton'
  /** 用户称呼 */
  nickname: string
  /** 关键词订阅 */
  keywords: string[]
  /** 关注的细分方向 */
  focusAreas: string[]
  /** 隐私 PIN (sha256) */
  pinHash?: string
  /** 是否启用四时辰自动主题 */
  autoTheme: boolean
  /** 当前手动主题 (autoTheme=false 时使用) */
  manualTheme?: 'chen' | 'zhou' | 'mu' | 'ye'
  /** 是否完成首次引导 */
  onboarded: boolean
  /** 自定义订阅源 */
  customFeeds: { name: string; url: string; category?: FeedCategory }[]
  /** WebDAV 配置 */
  webdav?: { url: string; user: string; pass: string }
  /** 上次抓取时间 */
  lastFetchedAt?: number
  /** 字体缩放 */
  fontScale: number
  /** 推送模式: 'off' = 关闭自动 (默认) / 'daily' = 每日按 autoFeedTime 自动 / 'daily8' = 历史兼容值,等同 'daily' + 时间 08:00 */
  autoFeedSchedule?: 'off' | 'daily' | 'daily8'
  /** 自动推送时刻 'HH:mm',默认 '08:00' */
  autoFeedTime?: string
  /** 上次自动推送时间戳 (用于判断今日是否已自动拉过) */
  lastAutoFeedAt?: number
}

export interface QuoteRecord {
  date: string  // YYYY-MM-DD
  quoteId: number
}

/* ============================================================
 *  教研 · 教学线
 * ============================================================ */

export type CourseStatus = 'active' | 'archived'
export interface Course {
  id?: number
  /** 课程名,如「移动应用开发」 */
  name: string
  /** 学期,如「2026-春」 */
  semester: string
  /** 班级,如「232 物联」 */
  klass: string
  /** 学时 */
  hours?: number
  /** 学生数 */
  studentCount?: number
  /** 教材 */
  textbook?: string
  /** 大纲外链 (OneDrive/夸克/学校云盘) */
  syllabusUrl?: string
  /** 标签 */
  tags: string[]
  /** 颜色种子(0-7,用于卡片标识色) */
  hue?: number
  status: CourseStatus
  createdAt: number
  updatedAt: number
}

export interface CourseWeek {
  id?: number
  courseId: number
  /** 第几周 (1-based) */
  weekNo: number
  /** 主题 */
  topic: string
  /** 计划要点 */
  plan?: string
  /** 实际记录 (上完课填) */
  reflect?: string
  /** 出勤数 */
  attendance?: number
  /** 课件/作业等附件外链 */
  links: { name: string; url: string }[]
  /** 完成 */
  done: boolean
  createdAt: number
  updatedAt: number
}

/* ============================================================
 *  教研 · 竞赛线
 *  Contest(大赛) → Edition(届) → Team(队) → Member(成员)
 * ============================================================ */

export type ContestForm = 'team' | 'individual' | 'mixed'
export type ContestLevel = 'school' | 'province' | 'national' | 'international'
export interface Contest {
  id?: number
  /** 大赛名,如「大唐杯」「数学建模国赛」 */
  name: string
  /** 简介 */
  intro?: string
  /** 官网 */
  homepage?: string
  /** 形式 */
  form: ContestForm
  /** 级别(默认) */
  level: ContestLevel
  /** 通常每年举办时间窗(描述) */
  schedule?: string
  /** 标签 */
  tags: string[]
  /** 颜色种子 */
  hue?: number
  createdAt: number
  updatedAt: number
}

export type EditionStatus = 'preparing' | 'training' | 'competing' | 'reviewed' | 'archived'
export interface Edition {
  id?: number
  contestId: number
  /** 届年,如 2026 */
  year: number
  /** 届号(可选,如"第十二届") */
  ordinal?: string
  /** 状态机 */
  status: EditionStatus
  /** 报名/初赛/决赛 等里程碑 */
  milestones: { name: string; at: number; done?: boolean; note?: string }[]
  /** 概要总结(赛后) */
  summary?: string
  /** 颁奖统计:一/二/三等奖 各几项 */
  awards?: { gold: number; silver: number; bronze: number; other?: number }
  createdAt: number
  updatedAt: number
}

export type MemberRole = 'captain' | 'member' | 'coach' | 'consultant'
export interface ContestTeam {
  id?: number
  editionId: number
  /** 队名 (个人赛 = 学生姓名) */
  name: string
  /** 是否个人队 */
  solo: boolean
  /** 当前阶段 */
  stage?: string
  /** 获奖等级:gold/silver/bronze/none */
  awardLevel?: 'gold' | 'silver' | 'bronze' | 'merit' | 'none'
  /** 备注 */
  note?: string
  createdAt: number
  updatedAt: number
}

export interface ContestMember {
  id?: number
  teamId: number
  editionId: number
  /** 学生姓名 (敏感,需 PIN) */
  name: string
  /** 班级 */
  klass?: string
  /** 学号 */
  studentId?: string
  /** 联系方式 */
  contact?: string
  role: MemberRole
  createdAt: number
}

export type AssetKind = 'doc' | 'slide' | 'code' | 'video' | 'image' | 'cert' | 'paper' | 'link' | 'other'
/** 资产 = 任何可以年年复用的素材;可挂在 contest / edition / team 上 */
export interface ContestAsset {
  id?: number
  contestId: number
  /** 可空,挂在 contest 级即跨届可见;指定 editionId 则属本届 */
  editionId?: number
  /** 可空,挂在某队 */
  teamId?: number
  title: string
  kind: AssetKind
  /** 外链(强烈推荐),可填 OneDrive / 夸克 / 校园云盘 / 飞书 / GitHub */
  url?: string
  /** 简短说明 */
  note?: string
  /** 是否纳入"年年继承"白名单(新建下届时默认勾) */
  inheritable: boolean
  tags: string[]
  createdAt: number
  updatedAt: number
}

/** 经验沉淀:避坑/技巧/复盘要点 */
export interface ContestLesson {
  id?: number
  contestId: number
  editionId?: number
  title: string
  content: string
  /** lessons 类型:pit(避坑) / tip(技巧) / review(复盘) */
  kind: 'pit' | 'tip' | 'review'
  inheritable: boolean
  createdAt: number
  updatedAt: number
}
