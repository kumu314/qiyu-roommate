// 05 李同学 · 学生广场 / 同好私聊 / 学校新闻
// 直接读取 engine.mjs 的 seed() 状态，不修改 server.mjs / ui.js / engine.mjs。
// 按 06 约定导出 socialView(s,p) / socialAction(s,p,d)，未处理的 action 返回 false。
// newsView / newsAction 一并放在这里，便于第二对话将来原样拆成 news.mjs。
import { interests as ALL_INTERESTS } from './engine.mjs'

export const ERR = {
  NOT_FOUND: 'NOT_FOUND',
  NOT_PARTICIPANT: 'NOT_PARTICIPANT',
  CROSS_SCHOOL: 'CROSS_SCHOOL',
  NO_COMMON: 'NO_COMMON',
  INVALID_TARGET: 'INVALID_TARGET',
  FORBIDDEN: 'FORBIDDEN',
  BAD_INPUT: 'BAD_INPUT',
}
const fail = (code, msg) => {
  const e = new Error(msg)
  e.code = code
  throw e
}

// 学校只从服务端会话给定的 person 推断，绝不读取请求提交的 schoolId/role。
const schoolOf = (s, id) => s.people[id]?.school || s.config?.schoolId || 'ZTBU'
const meOf = (s, p) => s.people[p?.id] || p
const pairKey = (a, b) => [a, b].sort().join('::')
const common = (a, b) => (a.likes || []).filter((x) => (b.likes || []).includes(x))
const dms = (s) => s.dms || (s.dms = [])
const newsList = (s) => s.news || (s.news = [])

// 公开名片白名单：昵称、自愿介绍、公开兴趣与习惯。realName / studentNo / college 永不输出。
export function publicCard(person, viewer) {
  if (!person) return null
  const likes = person.visible && Array.isArray(person.likes) ? [...person.likes] : []
  const shared = viewer?.visible && person.visible ? common(viewer, person) : []
  return {
    id: person.id,
    name: person.name, // 始终是虚构昵称
    intro: person.intro || '',
    likes,
    commonLikes: shared,
    overlapText: shared.length ? '你们都喜欢' + shared.join('、') : '',
    // study 是多选数组，标签要拆成多个；老数据是字符串时也一样能显示。
    tags: person.visible ? [person.sleep + ' 睡', person.clean + '打扫', ...(Array.isArray(person.study) ? person.study : person.study ? [person.study] : []), person.social].filter(Boolean) : [],
  }
}

function findThread(s, me, id) {
  const t = dms(s).find((x) => x.id === id)
  if (!t) fail(ERR.NOT_FOUND, '会话不存在')
  if (t.school !== schoolOf(s, me.id)) fail(ERR.CROSS_SCHOOL, '会话不属于本校')
  if (!t.pair.includes(me.id)) fail(ERR.NOT_PARTICIPANT, '你不是该会话的参与者')
  return t
}
const threadMessages = (s, t) => t.messages.map((m) => ({ ...m, name: s.people[m.author]?.name || '' }))

// 寝室协商只读投影：写入逻辑仍完全由 server.mjs 的 send/permit/ask 负责，本模块不碰 s.chats。
function negotiationView(s, me) {
  return s.chats
    .filter((c) => c.applicant === me.id || c.members.includes(me.id))
    .map((c) => ({
      id: c.id,
      room: c.room,
      applicant: c.applicant,
      members: c.members,
      request: !!c.request,
      grants: c.grants || [],
      count: c.messages.length,
      last: c.messages.at(-1) || null,
    }))
}

export function socialView(s, p, params = {}) {
  const me = meOf(s, p)
  const school = schoolOf(s, me.id)
  const tab = params.tab || 'plaza'
  const out = { school, tab, me: me.id }

  if (tab === 'plaza' || tab === 'all') {
    let cards = Object.values(s.people)
      .filter((q) => q.id !== me.id && (q.school || 'ZTBU') === school)
      .map((q) => publicCard(q, me))
    if (params.interest) cards = cards.filter((c) => c.likes.includes(params.interest))
    cards.sort((a, b) => b.commonLikes.length - a.commonLikes.length || a.name.localeCompare(b.name, 'zh'))
    out.cards = cards
    out.interests = [...ALL_INTERESTS]
  }

  if (tab === 'chats' || tab === 'all') {
    out.threads = dms(s)
      .filter((t) => t.school === school && t.pair.includes(me.id))
      .map((t) => ({ id: t.id, title: t.title, pair: t.pair, count: t.messages.length, last: t.messages.at(-1) || null }))
  }

  if (tab === 'thread') {
    const t = findThread(s, me, params.threadId)
    out.thread = { id: t.id, title: t.title, messages: threadMessages(s, t) }
  }

  if (tab === 'news' || tab === 'all') out.news = newsFor(s, me)
  out.negotiations = negotiationView(s, me)
  return out
}

export function socialAction(s, p, d = {}) {
  const me = meOf(s, p)
  const school = schoolOf(s, me.id)

  if (d.action === 'dmOpen') {
    const target = s.people[d.peerId]
    if (!target) fail(ERR.INVALID_TARGET, '目标同学不存在')
    if (target.id === me.id) fail(ERR.INVALID_TARGET, '不能和自己开私聊')
    if ((target.school || 'ZTBU') !== school) fail(ERR.CROSS_SCHOOL, '不能跨校私聊')
    if (!me.visible || !target.visible || !common(me, target).length) fail(ERR.NO_COMMON, '你们没有公开的共同兴趣')
    let t = dms(s).find((x) => x.school === school && pairKey(...x.pair) === pairKey(me.id, target.id))
    if (!t) {
      // 标题只用双方公开昵称，不含真实姓名、学号或「本人」字样；双向打开同一条。
      const names = [me.name, target.name].sort((a, b) => a.localeCompare(b, 'zh'))
      t = { id: 'dm-' + (s.dmSeq = (s.dmSeq || 0) + 1), school, pair: [me.id, target.id].sort(), title: names.join(' ↔ '), messages: [] }
      dms(s).push(t)
    }
    return { threadId: t.id, title: t.title }
  }

  if (d.action === 'dmSend') {
    const t = findThread(s, me, d.threadId)
    const body = String(d.body ?? '').trim()
    if (!body || body.length > 300) fail(ERR.BAD_INPUT, '请输入 1–300 字')
    t.messages.push({ author: me.id, body, time: Date.now(), school: t.school })
    return { threadId: t.id, messages: threadMessages(s, t) }
  }

  if (d.action === 'newsPublish') return newsAction(s, p, d)
  return false // 06：未处理的 action 交回服务端
}

// ---------- 学校新闻（第二对话可原样拆出 news.mjs）----------
function newsFor(s, me) {
  const school = schoolOf(s, me.id)
  return newsList(s)
    .filter((n) => n.school === school)
    .map((n) => ({ ...n })) // 纯文本字段，前端按 textContent 渲染
}

export function newsView(s, p, params = {}) {
  return { news: newsFor(s, meOf(s, p)), tab: params.tab || 'news' }
}

export function newsAction(s, p, d = {}) {
  if (d.action !== 'newsPublish') return false
  const me = meOf(s, p)
  const school = schoolOf(s, me.id)
  // 管理角色与学校由服务端会话给定的 person 提供；请求里提交的 role/schoolId 一律忽略。
  if (me.role !== 'admin' || !(me.adminSchools || [school]).includes(school)) fail(ERR.FORBIDDEN, '只有本校授权管理员可发布校闻')
  const title = String(d.title ?? '').trim()
  const summary = String(d.summary ?? '').trim()
  if (!title || title.length > 80 || !summary || summary.length > 500) fail(ERR.BAD_INPUT, '标题或正文不合规')
  const n = {
    id: 'news-' + (s.newsSeq = (s.newsSeq || 0) + 1),
    school,
    title,
    summary,
    source: String(d.source ?? '').trim() || '演示公告',
    sourceUrl: /^https?:\/\//.test(d.sourceUrl || '') ? String(d.sourceUrl).trim() : '',
    publishedAt: /^\d{4}-\d{2}-\d{2}$/.test(d.publishedAt || '') ? d.publishedAt : new Date().toISOString().slice(0, 10),
    verified: !!d.verified,
    authorId: me.id,
  }
  newsList(s).push(n)
  return { ...n }
}

// 演示种子：真实新闻来自兰考学院官网（标题/日期/原始链接已核实，摘要为自行概括）；
// DEMO 虚构校使用独立演示公告，不冒充学校通知。
export function seedSocial(s) {
  if (!s.news || !s.news.length) {
    s.news = [
      { id: 'news-1', school: 'ZTBU', title: '兰考学院第六届迎新篮球赛竞赛规程（学生组）', summary: '学校公布迎新篮球赛的分组与赛程安排，面向学生组队报名。', source: '兰考学院官网', sourceUrl: 'https://lankao.ztbu.edu.cn/', publishedAt: '2025-10-21', verified: true },
      { id: 'news-2', school: 'ZTBU', title: '“以焦桐为炬，书写焦裕禄精神新答卷”主题征文比赛', summary: '面向在校学生的主题征文活动，介绍投稿范围与时间安排。', source: '兰考学院官网', sourceUrl: 'https://lankao.ztbu.edu.cn/', publishedAt: '2025-11-05', verified: true },
      { id: 'news-3', school: 'ZTBU', title: '兰考学院举办学籍学分专题讲座', summary: '讲座围绕学籍与学分认定常见问题展开，帮助学生了解相关规定。', source: '兰考学院官网', sourceUrl: 'https://lankao.ztbu.edu.cn/', publishedAt: '2025-11-12', verified: true },
      { id: 'news-4', school: 'ZTBU', title: '学生干部“育苗计划”第一期培训', summary: '面向学生骨干的培训活动，介绍培养安排与参与对象。', source: '兰考学院官网', sourceUrl: 'https://lankao.ztbu.edu.cn/', publishedAt: '2025-11-18', verified: true },
      { id: 'news-5', school: 'DEMO', title: 'DEMO 校·社团招新周', summary: '虚构学校的演示公告，用于验证两校新闻互不串台。', source: '演示公告', sourceUrl: '', publishedAt: '2025-10-01', verified: false },
      { id: 'news-6', school: 'DEMO', title: 'DEMO 校·图书馆开放说明', summary: '虚构学校的演示公告，不代表任何真实学校通知。', source: '演示公告', sourceUrl: '', publishedAt: '2025-10-08', verified: false },
    ]
    s.newsSeq = 6
  }
  return s
}
