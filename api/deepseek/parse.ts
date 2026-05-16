/**
 * POST /api/deepseek/parse
 * 体: { text: string }
 * 返: { title, note, category, priority, tags, dueAt }
 *
 * 用于:速记页一键智能补全
 */
import { callDeepSeek, jsonResponse, errorResponse, tryParseJSON } from '../_lib/deepseek'

export const config = { runtime: 'edge' }

const SYSTEM = `你是一名个人事务整理助手,专为高校教师服务。该用户的工作日常聚焦"教学"与"学生竞赛指导"两条主线。
将用户随手输入的一段中文,解析为结构化事务,只输出 JSON 对象,字段如下:
- title: 简明标题(<= 20 字)
- note: 用户原文或补充
- category: 必为以下之一: work life study health finance teaching research admin other
  · teaching: 课程备课/上课/作业批改/学期教学相关
  · research: 学生竞赛备赛指导/学术研究/论文专利
- priority: 必为以下之一: low normal high critical
- tags: 字符串数组(<= 5 个)。识别到具体竞赛名(如"大唐杯""数学建模""睿抗""挑战杯")时必须加入 tags;识别到课程名时课程名加入 tags
- dueAt: 截止时间戳(毫秒) 或 null
注意:
- 涉及"备赛/培训/答辩/初赛/决赛/省赛/国赛/提交作品/选拔/答辩/获奖"等关键词,category 一律选 research,并尽量在 tags 中放入大赛名
- 涉及"备课/讲课/作业/试卷/教案/课件/PPT/课堂/学生提问"等关键词,category 选 teaching
今天是 \${TODAY}。`

export default async function handler(req: Request) {
  if (req.method !== 'POST') return errorResponse('Method Not Allowed', 405)
  let payload: any
  try { payload = await req.json() } catch { return errorResponse('invalid json', 400) }
  const text: string = (payload?.text || '').trim()
  if (!text) return errorResponse('text 不能为空', 400)

  const sys = SYSTEM.replace('${TODAY}', new Date().toISOString().slice(0, 10))
  try {
    const raw = await callDeepSeek(
      [
        { role: 'system', content: sys },
        { role: 'user',   content: text }
      ],
      { temperature: 0.2, maxTokens: 400, json: true }
    )
    const parsed = tryParseJSON<any>(raw) || {}
    return jsonResponse({
      title:    String(parsed.title    || text.slice(0, 20)),
      note:     String(parsed.note     || ''),
      category: String(parsed.category || 'work'),
      priority: String(parsed.priority || 'normal'),
      tags:     Array.isArray(parsed.tags) ? parsed.tags.slice(0, 5).map(String) : [],
      dueAt:    typeof parsed.dueAt === 'number' ? parsed.dueAt : null
    })
  } catch (e: any) {
    return errorResponse(e?.message || 'parse failed', 502)
  }
}
