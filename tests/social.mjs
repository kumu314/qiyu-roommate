// 05 李同学 · 广场 / 私聊 / 校闻验收（用真实 engine seed()，node --test tests/social.mjs）
import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { seed } from '../engine.mjs'
import { socialView, socialAction, publicCard, newsView, newsAction, seedSocial, ERR } from '../social.mjs'

const fresh = () => seedSocial(seed())
const code = (fn) => { try { fn(); return null } catch (e) { return e.code || e.message } }

test('广场名片只有公开字段，真实姓名/学号/私密习惯不外泄', () => {
  const s = fresh()
  const card = publicCard(s.people.lin, s.people.xu)
  assert.deepEqual(Object.keys(card).sort(), ['commonLikes', 'id', 'intro', 'likes', 'name', 'overlapText', 'tags'].sort())
  assert.equal(card.name, '小林')
  assert.ok(!JSON.stringify(card).match(/学号|realName|studentNo|college|avoid|mind|does/))
})

test('真实交集高亮：你们都喜欢阅读；无交集同学显示为空', () => {
  const s = fresh()
  assert.equal(publicCard(s.people.lin, s.people.xu).overlapText, '你们都喜欢阅读')
  assert.equal(publicCard(s.people.zhou, s.people.le).overlapText, '')
  const cards = socialView(s, s.people.lin, { tab: 'plaza' }).cards
  assert.ok(cards.find((c) => c.id === 'xu').commonLikes.includes('阅读'))
  assert.equal(socialView(s, s.people.lin, { tab: 'plaza', interest: '篮球' }).cards.every((c) => c.likes.includes('篮球')), true)
})

test('已选房同学仍在广场、仍可参与兴趣社交', () => {
  const s = fresh()
  const inRoom = Object.values(s.people).find((p) => p.room && p.likes.includes('篮球'))
  assert.ok(inRoom)
  assert.ok(socialView(s, s.people.lin, { tab: 'plaza' }).cards.some((c) => c.id === inRoom.id))
})

test('同好双向打开同一会话，标题不含真实姓名/学号', () => {
  const s = fresh()
  const a = socialAction(s, s.people.lin, { action: 'dmOpen', peerId: 'xu' })
  const b = socialAction(s, s.people.xu, { action: 'dmOpen', peerId: 'lin' })
  assert.equal(a.threadId, b.threadId)
  assert.equal(s.dms.length, 1)
  assert.ok(!a.title.match(/学号|同学本人|realName/))
  assert.ok(a.title.includes('小林') && a.title.includes('小许'))
})

test('两名同好可互发消息', () => {
  const s = fresh()
  const { threadId } = socialAction(s, s.people.lin, { action: 'dmOpen', peerId: 'xu' })
  socialAction(s, s.people.lin, { action: 'dmSend', threadId, body: '周六下午打球吗' })
  socialAction(s, s.people.xu, { action: 'dmSend', threadId, body: '走起' })
  const view = socialView(s, s.people.lin, { tab: 'thread', threadId })
  assert.deepEqual(view.thread.messages.map((m) => m.body), ['周六下午打球吗', '走起'])
})

test('第三人不能读取、也不能写入他人私聊', () => {
  const s = fresh()
  const { threadId } = socialAction(s, s.people.lin, { action: 'dmOpen', peerId: 'xu' })
  assert.equal(code(() => socialView(s, s.people.zhou, { tab: 'thread', threadId })), ERR.NOT_PARTICIPANT)
  assert.equal(code(() => socialAction(s, s.people.zhou, { action: 'dmSend', threadId, body: '偷听' })), ERR.NOT_PARTICIPANT)
})

test('切校后旧校会话不可读、新闻不串台', () => {
  const s = fresh()
  const { threadId } = socialAction(s, s.people.lin, { action: 'dmOpen', peerId: 'xu' })
  const demo = { ...s.people.lin, id: 'demo-student', school: 'DEMO' }
  s.people['demo-student'] = demo
  assert.equal(code(() => socialView(s, demo, { tab: 'thread', threadId })), ERR.CROSS_SCHOOL)
  assert.deepEqual(newsView(s, demo).news.map((n) => n.school), ['DEMO', 'DEMO'])
  assert.deepEqual(newsView(s, s.people.lin).news.map((n) => n.school), ['ZTBU', 'ZTBU', 'ZTBU', 'ZTBU'])
})

test('服务端拒绝无效目标、跨校目标与无交集目标', () => {
  const s = fresh()
  assert.equal(code(() => socialAction(s, s.people.lin, { action: 'dmOpen', peerId: 'ghost' })), ERR.INVALID_TARGET)
  assert.equal(code(() => socialAction(s, s.people.lin, { action: 'dmOpen', peerId: 'lin' })), ERR.INVALID_TARGET)
  s.people.demo = { ...s.people.xu, id: 'demo', school: 'DEMO' }
  assert.equal(code(() => socialAction(s, s.people.lin, { action: 'dmOpen', peerId: 'demo' })), ERR.CROSS_SCHOOL)
  assert.equal(code(() => socialAction(s, s.people.zhou, { action: 'dmOpen', peerId: 'le' })), ERR.NO_COMMON)
})

test('小林、小周申请同一寝室仍各自独立协商，授权不互通', () => {
  const s = fresh()
  const byA = socialView(s, s.people.lin, { tab: 'all' })
  const byB = socialView(s, s.people.zhou, { tab: 'all' })
  const a301 = byA.negotiations.filter((c) => c.room === '7-301').map((c) => c.id)
  const b301 = byB.negotiations.filter((c) => c.room === '7-301').map((c) => c.id)
  assert.ok(!a301.some((id) => b301.includes(id)), '两个申请人的协商群不可互见')
  assert.deepEqual(s.dms || [], [], '兴趣私聊不写入协商群')
})

test('私聊不占床、不绑定、不获得寝室资料', () => {
  const s = fresh()
  const before = { lin: s.people.lin.room, xu: s.people.xu.room, ids: s.rooms['7-301'].ids.slice() }
  const { threadId } = socialAction(s, s.people.lin, { action: 'dmOpen', peerId: 'xu' })
  socialAction(s, s.people.lin, { action: 'dmSend', threadId, body: '聊聊' })
  assert.equal(s.people.lin.room, before.lin)
  assert.equal(s.people.xu.room, before.xu)
  assert.deepEqual(s.rooms['7-301'].ids, before.ids)
})

test('学生不能发校闻；管理员跨校/伪造 schoolId 被忽略，只发本校', () => {
  const s = fresh()
  assert.equal(code(() => newsAction(s, s.people.lin, { action: 'newsPublish', title: 'x', summary: 'y' })), ERR.FORBIDDEN)
  s.people.admin = { ...s.people.lin, id: 'admin', name: '兰老师', role: 'admin', adminSchools: ['ZTBU'] }
  const n = newsAction(s, s.people.admin, { action: 'newsPublish', title: '校闻', summary: '正文', schoolId: 'DEMO', role: 'student' })
  assert.equal(n.school, 'ZTBU')
  assert.equal(newsView(s, s.people.lin).news.filter((x) => x.title === '校闻').length, 1)
  assert.equal(newsView(s, s.people.admin).news.filter((x) => x.title === '校闻').length, 1)
})

test('未处理的 action 返回 false，交回服务端', () => {
  const s = fresh()
  assert.equal(socialAction(s, s.people.lin, { action: 'chat', id: '7-301' }), false)
  assert.equal(newsAction(s, s.people.lin, { action: 'unknown' }), false)
})
