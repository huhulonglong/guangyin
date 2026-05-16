/**
 * 光阴 · 本地存储用量监测
 *
 * 浏览器 IndexedDB 在 Chrome 默认动态配额(磁盘 60%)、Safari 1GB+。
 * 此模块用于:
 *  1. 在「我的」展示"已用 / 总量"
 *  2. 超过阈值时建议归档
 *  3. 提供数据库统计(各表条目数)
 */
import { db, toPlain } from '@/db'

export interface StorageUsage {
  /** 已用字节 (估算) */
  used: number
  /** 总配额字节 */
  quota: number
  /** 0..1 */
  ratio: number
  /** 是否处于警戒(>200MB 或 >80%) */
  warn: boolean
  /** 浏览器是否支持 estimate */
  supported: boolean
}

export async function getStorageUsage(): Promise<StorageUsage> {
  const supported = !!(navigator.storage && (navigator.storage as any).estimate)
  if (!supported) {
    return { used: 0, quota: 0, ratio: 0, warn: false, supported: false }
  }
  try {
    const est = await (navigator.storage as any).estimate()
    const used = est.usage || 0
    const quota = est.quota || 0
    const ratio = quota > 0 ? used / quota : 0
    const warn = used > 200 * 1024 * 1024 || ratio > 0.8
    return { used, quota, ratio, warn, supported: true }
  } catch {
    return { used: 0, quota: 0, ratio: 0, warn: false, supported: false }
  }
}

export interface TableStat { name: string; rows: number }
export async function getTableStats(): Promise<TableStat[]> {
  const tables: { key: string; label: string }[] = [
    { key: 'tasks',          label: '事务' },
    { key: 'inspirations',   label: '灵感' },
    { key: 'feeds',          label: '速递' },
    { key: 'quotes',         label: '箴言' },
    { key: 'courses',        label: '课程' },
    { key: 'courseWeeks',    label: '课程周记' },
    { key: 'contests',       label: '竞赛' },
    { key: 'editions',       label: '届次' },
    { key: 'contestTeams',   label: '队伍' },
    { key: 'contestMembers', label: '成员' },
    { key: 'contestAssets',  label: '资产' },
    { key: 'contestLessons', label: '经验' }
  ]
  const result: TableStat[] = []
  for (const t of tables) {
    try {
      const tbl = (db as any)[t.key]
      if (!tbl) continue
      const rows = await tbl.count()
      result.push({ name: t.label, rows })
    } catch {
      result.push({ name: t.label, rows: 0 })
    }
  }
  return result
}

export function formatBytes(n: number): string {
  if (!n) return '0 B'
  const u = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0, v = n
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++ }
  return `${v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2)} ${u[i]}`
}

/** 清空速递缓存(只保留收藏与稍后读) */
export async function pruneFeedsCache() {
  const all = await db.feeds.toArray()
  const keep = all.filter(f => f.bookmarked || f.laterRead)
  await db.feeds.clear()
  if (keep.length) await db.feeds.bulkAdd(toPlain(keep))
  return all.length - keep.length
}
