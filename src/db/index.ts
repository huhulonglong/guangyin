import Dexie, { Table } from 'dexie'
import type {
  Task, FeedItem, Inspiration, Settings, QuoteRecord,
  Course, CourseWeek,
  Contest, Edition, ContestTeam, ContestMember, ContestAsset, ContestLesson
} from './schema'

/**
 * 光阴 · 本地数据库
 * 所有数据存于浏览器 IndexedDB，断网可用。
 */
class GuangYinDB extends Dexie {
  tasks!: Table<Task, number>
  feeds!: Table<FeedItem, string>
  inspirations!: Table<Inspiration, number>
  settings!: Table<Settings, string>
  quotes!: Table<QuoteRecord, string>

  courses!: Table<Course, number>
  courseWeeks!: Table<CourseWeek, number>

  contests!: Table<Contest, number>
  editions!: Table<Edition, number>
  contestTeams!: Table<ContestTeam, number>
  contestMembers!: Table<ContestMember, number>
  contestAssets!: Table<ContestAsset, number>
  contestLessons!: Table<ContestLesson, number>

  constructor() {
    super('guangyin')
    this.version(1).stores({
      tasks: '++id, status, category, priority, scheduledAt, dueAt, completedAt, createdAt',
      feeds: 'id, category, score, publishedAt, fetchedAt, bookmarked, laterRead, read',
      inspirations: '++id, source, createdAt, updatedAt',
      settings: 'id',
      quotes: 'date'
    })
    this.version(2).stores({
      tasks: '++id, status, category, priority, scheduledAt, dueAt, completedAt, createdAt',
      feeds: 'id, category, score, publishedAt, fetchedAt, bookmarked, laterRead, read',
      inspirations: '++id, source, createdAt, updatedAt',
      settings: 'id',
      quotes: 'date',
      courses: '++id, status, semester, createdAt, updatedAt',
      courseWeeks: '++id, courseId, weekNo, done, updatedAt',
      contests: '++id, name, form, level, createdAt',
      editions: '++id, contestId, year, status, updatedAt',
      contestTeams: '++id, editionId, awardLevel, createdAt',
      contestMembers: '++id, teamId, editionId, createdAt',
      contestAssets: '++id, contestId, editionId, teamId, kind, inheritable, updatedAt',
      contestLessons: '++id, contestId, editionId, kind, inheritable, updatedAt'
    })
    this.version(3).stores({
      tasks: '++id, status, category, priority, scheduledAt, dueAt, remindAt, remindedAt, completedAt, createdAt',
      feeds: 'id, category, score, publishedAt, fetchedAt, bookmarked, laterRead, read',
      inspirations: '++id, source, createdAt, updatedAt',
      settings: 'id',
      quotes: 'date',
      courses: '++id, status, semester, createdAt, updatedAt',
      courseWeeks: '++id, courseId, weekNo, done, updatedAt',
      contests: '++id, name, form, level, createdAt',
      editions: '++id, contestId, year, status, updatedAt',
      contestTeams: '++id, editionId, awardLevel, createdAt',
      contestMembers: '++id, teamId, editionId, createdAt',
      contestAssets: '++id, contestId, editionId, teamId, kind, inheritable, updatedAt',
      contestLessons: '++id, contestId, editionId, kind, inheritable, updatedAt'
    })
  }
}

export const db = new GuangYinDB()

/** 默认设置 */
export const DEFAULT_SETTINGS: Settings = {
  id: 'singleton',
  nickname: '老师',
  keywords: ['AI教育', '大模型', '课程改革', '数字化教学', '智慧教室', 'EdTech'],
  focusAreas: ['AI教育应用', '课程改革', '数字化教学', '大模型应用'],
  autoTheme: true,
  onboarded: false,
  customFeeds: [],
  fontScale: 1,
  autoFeedSchedule: 'off',
  autoFeedTime: '08:00'
}

/**
 * 把任意对象转成 IndexedDB 可写入的纯净结构。
 * Vue 的 reactive Proxy / 函数 / Symbol 等都不能被结构化克隆。
 */
export function toPlain<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj
  return JSON.parse(JSON.stringify(obj))
}

function normalizeSettings(input?: Partial<Settings> | null): Settings {
  const autoFeedSchedule = input?.autoFeedSchedule === 'daily8'
    ? 'daily'
    : (input?.autoFeedSchedule || DEFAULT_SETTINGS.autoFeedSchedule)

  return {
    ...DEFAULT_SETTINGS,
    ...toPlain(input || {}),
    id: 'singleton',
    focusAreas: Array.isArray(input?.focusAreas) ? [...input.focusAreas] : [...DEFAULT_SETTINGS.focusAreas],
    keywords: Array.isArray(input?.keywords) ? [...input.keywords] : [...DEFAULT_SETTINGS.keywords],
    customFeeds: Array.isArray(input?.customFeeds) ? [...input.customFeeds] : [...DEFAULT_SETTINGS.customFeeds],
    autoFeedSchedule,
    autoFeedTime: input?.autoFeedSchedule === 'daily8'
      ? '08:00'
      : (input?.autoFeedTime || DEFAULT_SETTINGS.autoFeedTime)
  }
}

export async function getSettings(): Promise<Settings> {
  const cur = await db.settings.get('singleton')
  if (cur) {
    const normalized = normalizeSettings(cur)
    if (JSON.stringify(cur) !== JSON.stringify(normalized)) {
      await db.settings.put(normalized)
    }
    return normalized
  }
  const normalized = normalizeSettings(DEFAULT_SETTINGS)
  await db.settings.put(normalized)
  return normalized
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const cur = await getSettings()
  const next = normalizeSettings({ ...cur, ...patch, id: 'singleton' as const })
  await db.settings.put(next)
  return next
}

/** 计算 sha256 (用于 PIN) */
export async function sha256(text: string): Promise<string> {
  const buf = new TextEncoder().encode(text)
  const hash = await crypto.subtle.digest('SHA-256', buf)
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0')).join('')
}
