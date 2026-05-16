/**
 * POST /api/deepseek/apply
 * 体: { title: string; summary?: string; tags?: string[]; focus?: string[] }
 * 返: { hint: string }
 *
 * 用于:速递详情/灵感卡 → 给出"如何落地到我的课程"的 AI 建议
 */
import { callDeepSeek, jsonResponse, errorResponse } from '../_lib/deepseek'

export const config = { runtime: 'edge' }

const SYSTEM = `你是一名资深高校教学顾问,熟悉计算机/AI/教育交叉领域。
当用户给出一条与"AI×高等教育"相关的资讯,请给他三条非常具体、可执行的"落地建议",紧扣以下场景之一:
1) 课堂教学环节(导入/讲授/实训/作业);
2) 课程改革或思政融合;
3) 师生工具/智能体应用。
要求:
- 用编辑式短句,不超过 120 字一条,不要使用"首先/其次/此外"等套话;
- 直接以动词开头(设计/重构/引入/录制/测评 等);
- 不要 Markdown 列表符号,直接换行分隔三条;
- 不要客套与免责声明。`

export default async function handler(req: Request) {
  if (req.method !== 'POST') return errorResponse('Method Not Allowed', 405)
  let p: any
  try { p = await req.json() } catch { return errorResponse('invalid json', 400) }
  const title: string  = (p?.title  || '').trim()
  const summary: string = (p?.summary || '').trim()
  const tags: string[] = Array.isArray(p?.tags)  ? p.tags  : []
  const focus: string[]= Array.isArray(p?.focus) ? p.focus : []
  if (!title) return errorResponse('title 不能为空', 400)

  const user = `资讯标题:${title}
摘要:${summary || '(无)'}
标签:${tags.join(' / ') || '(无)'}
我的关注方向:${focus.join(' / ') || '高校计算机/AI 教育'}`

  try {
    const hint = await callDeepSeek(
      [
        { role: 'system', content: SYSTEM },
        { role: 'user',   content: user   }
      ],
      { temperature: 0.6, maxTokens: 600 }
    )
    return jsonResponse({ hint: hint.trim() })
  } catch (e: any) {
    return errorResponse(e?.message || 'apply failed', 502)
  }
}
