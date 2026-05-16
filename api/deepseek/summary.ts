/**
 * POST /api/deepseek/summary
 * 体: { range: 'week'|'month'|'year', done: any[], inspirations: string[] }
 * 返: { summary: string }
 *
 * 用于:回顾页 · AI 综览
 */
import { callDeepSeek, jsonResponse, errorResponse } from '../_lib/deepseek'

export const config = { runtime: 'edge' }

const RANGE_NAME: Record<string, string> = { week: '本周', month: '本月', year: '本年' }

const SYSTEM = `你是用户的私人执笔顾问,文风简洁、克制、东方编辑式。
基于用户在某一时间段内完成的事务列表与灵感记录,写一段 150 字内的小结。
要求:
- 第一句指出"重心所在"(从类目/标题中归纳);
- 第二句肯定一处微小进步;
- 第三句给一条可执行的下段提醒。
- 不要使用"亲爱的用户/总而言之/希望/加油"等套话;
- 用第二人称"你",不用"您"。`

export default async function handler(req: Request) {
  if (req.method !== 'POST') return errorResponse('Method Not Allowed', 405)
  let p: any
  try { p = await req.json() } catch { return errorResponse('invalid json', 400) }
  const range: string = p?.range || 'week'
  const done: any[]   = Array.isArray(p?.done) ? p.done : []
  const insTitles: string[] = Array.isArray(p?.inspirations) ? p.inspirations : []

  const lines: string[] = []
  lines.push(`时间段:${RANGE_NAME[range] || range}`)
  lines.push(`已完成事务(${done.length} 件):`)
  for (const t of done.slice(0, 80)) {
    lines.push(`- [${t.category || '?'}] ${t.title || ''}`)
  }
  if (insTitles.length) {
    lines.push(`\n灵感(${insTitles.length}):`)
    for (const x of insTitles.slice(0, 30)) lines.push(`· ${x}`)
  }
  const user = lines.join('\n')

  try {
    const out = await callDeepSeek(
      [
        { role: 'system', content: SYSTEM },
        { role: 'user',   content: user   }
      ],
      { temperature: 0.7, maxTokens: 500 }
    )
    return jsonResponse({ summary: out.trim() })
  } catch (e: any) {
    return errorResponse(e?.message || 'summary failed', 502)
  }
}
