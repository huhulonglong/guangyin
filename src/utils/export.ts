/**
 * 数据导出工具
 * 支持 JSON / Markdown / CSV / ICS
 */
import { db, toPlain } from '@/db'
import { dayjs } from './time'
import type { Task, Inspiration, FeedItem } from '@/db/schema'

function download(name: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export async function exportJSON(opts?: { stripPrivate?: boolean }) {
  const stripPrivate = opts?.stripPrivate
  const tasks = await db.tasks.toArray()
  const inspirations = await db.inspirations.toArray()
  const feeds = await db.feeds.toArray()
  const settings = await db.settings.toArray()
  const filteredTasks = stripPrivate ? tasks.filter(t => !t.encrypted) : tasks
  const data = {
    exportedAt: Date.now(),
    version: 1,
    appName: '光阴',
    tasks: filteredTasks,
    inspirations, feeds,
    settings: settings.map(s => ({ ...s, pinHash: undefined, webdav: undefined }))
  }
  download(`guangyin-backup-${dayjs().format('YYYYMMDD-HHmm')}.json`,
           JSON.stringify(data, null, 2), 'application/json')
}

export async function importJSON(file: File): Promise<{ tasks: number; inspirations: number; feeds: number }> {
  const text = await file.text()
  const data = JSON.parse(text)
  const tCount = (data.tasks || []).length
  const iCount = (data.inspirations || []).length
  const fCount = (data.feeds || []).length
  if (data.tasks)        await db.tasks.bulkPut(toPlain(data.tasks))
  if (data.inspirations) await db.inspirations.bulkPut(toPlain(data.inspirations))
  if (data.feeds)        await db.feeds.bulkPut(toPlain(data.feeds))
  return { tasks: tCount, inspirations: iCount, feeds: fCount }
}

export async function exportMarkdown() {
  const tasks: Task[] = await db.tasks.orderBy('createdAt').reverse().toArray()
  const lines: string[] = ['# 光阴 · 事务归档', '', `导出于 ${dayjs().format('YYYY-MM-DD HH:mm')}`, '']
  const groups = new Map<string, Task[]>()
  tasks.forEach(t => {
    const key = dayjs(t.completedAt || t.createdAt).format('YYYY-MM')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(t)
  })
  for (const [m, arr] of groups) {
    lines.push(`## ${m}`, '')
    for (const t of arr) {
      const mark = t.status === 'done' ? '[x]' : '[ ]'
      const tags = t.tags.length ? `  \`${t.tags.join(' / ')}\`` : ''
      lines.push(`- ${mark} **${t.title}**${tags}`)
      if (t.note) lines.push(`  > ${t.note.replace(/\n/g, ' ')}`)
    }
    lines.push('')
  }
  download(`guangyin-tasks-${dayjs().format('YYYYMMDD')}.md`, lines.join('\n'), 'text/markdown;charset=utf-8')
}

export async function exportCSV() {
  const tasks: Task[] = await db.tasks.toArray()
  const head = ['id', 'title', 'note', 'category', 'tags', 'priority', 'status', 'scheduledAt', 'dueAt', 'completedAt', 'createdAt']
  const rows = tasks.map(t => [
    t.id, escapeCsv(t.title), escapeCsv(t.note || ''),
    t.category, escapeCsv(t.tags.join('|')), t.priority, t.status,
    t.scheduledAt ? dayjs(t.scheduledAt).format('YYYY-MM-DD HH:mm') : '',
    t.dueAt       ? dayjs(t.dueAt      ).format('YYYY-MM-DD HH:mm') : '',
    t.completedAt ? dayjs(t.completedAt).format('YYYY-MM-DD HH:mm') : '',
    dayjs(t.createdAt).format('YYYY-MM-DD HH:mm')
  ].join(','))
  const csv = '\ufeff' + [head.join(','), ...rows].join('\n')
  download(`guangyin-tasks-${dayjs().format('YYYYMMDD')}.csv`, csv, 'text/csv;charset=utf-8')
}

function escapeCsv(s: string) {
  if (s == null) return ''
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

/** 导出为 iOS/Google 日历可订阅的 .ics */
export async function exportICS() {
  const tasks: Task[] = await db.tasks
    .filter(t => !!(t.scheduledAt || t.dueAt))
    .toArray()
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Guangyin//ZH-CN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:光阴 · 事务'
  ]
  const fmt = (t: number) => dayjs(t).format('YYYYMMDDTHHmmss')
  for (const t of tasks) {
    const start = t.scheduledAt || t.dueAt!
    const end   = (t.dueAt && t.dueAt > start) ? t.dueAt : start + 30 * 60 * 1000
    lines.push('BEGIN:VEVENT')
    lines.push(`UID:guangyin-${t.id}@local`)
    lines.push(`DTSTAMP:${fmt(Date.now())}`)
    lines.push(`DTSTART:${fmt(start)}`)
    lines.push(`DTEND:${fmt(end)}`)
    lines.push(`SUMMARY:${(t.title || '').replace(/[\r\n]/g, ' ')}`)
    if (t.note) lines.push(`DESCRIPTION:${t.note.replace(/[\r\n]/g, ' ')}`)
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  download(`guangyin-${dayjs().format('YYYYMMDD')}.ics`, lines.join('\r\n'), 'text/calendar;charset=utf-8')
}
