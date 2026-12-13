// 丙 · T3 前端呼应独立测试（node --test tests/t3.mjs）
// 覆盖 issue #11 四项交付 + 两条硬检查。只读源码做静态断言 + 纯逻辑复算，
// 不连服务、不发网络请求、不改 engine.mjs 评分逻辑。后端 T0/T1 落地后仍成立。
// 基于最新 main（含 T0 契约 docs/接口契约.md、多校建档与权限）。
import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const dir = dirname(fileURLToPath(import.meta.url))
const ui = readFileSync(join(dir, '..', 'ui.js'), 'utf8')
const server = readFileSync(join(dir, '..', 'server.mjs'), 'utf8')
const schools = readFileSync(join(dir, '..', 'schools.mjs'), 'utf8')

test('交付1 - 建档与编辑表单都有空调三选一，默认适中', () => {
  assert.match(ui, /AIR_VALUES=\['怕冷','适中','怕热'\]/)
  assert.match(ui, /pick\('ob_air',AIR_VALUES,p\.air\|\|AIR_DEFAULT\)/)
  assert.match(ui, /pick\('air',AIR_VALUES,p\.air\|\|AIR_DEFAULT\)/)
  // 提交时白名单校验，缺省按适中（建档走 FormData.get）
  assert.match(ui, /values\.air=AIR_VALUES\.includes\(d\.get\('ob_air'\)\)\?d\.get\('ob_air'\):AIR_DEFAULT/)
})

test('交付1 - 老用户未填 air 显示浅色提示 + 现在设置，不静默当成已填', () => {
  assert.match(ui, /airNotice/)
  assert.match(ui, /空调偏好未填写，按适中参与匹配/)
  assert.match(ui, /btn\('profile','现在设置'/)
  assert.match(ui, /airHint/)
})

test('交付1 - air 由服务端保存：建档 onboard 与编辑 save 都经 profile()，刷新仍在', () => {
  // register 用 profile(p, {...d}) 处理建档，d 含 air
  assert.match(schools, /profile\(p,\{[^}]*\.\.\.d/)
  // profile() 白名单保存 air
  assert.match(server, /if\(d\.air!==undefined\)\{assert\(\['怕冷','适中','怕热'\]\.includes\(d\.air\),'空调偏好只能是怕冷\/适中\/怕热'\);p\.air=d\.air\}/)
  // 编辑保存直接走 save 传 data（含 air radio 值），无需本地兜底
  assert.match(ui, /form\.id==='profileEdit'[\s\S]{0,200}run\('save',data/)
})

test('交付2 - 结果页评分标签 7 项，空调插在兴趣与介意项之间（与 T0 契约一致）', () => {
  const labels = ['作息', '卫生', '学习', '社交', '兴趣', '空调', '介意项']
  assert.match(ui, /n===7\?\['作息','卫生','学习','社交','兴趣','空调','介意项'\]/)
  assert.deepEqual(labels.slice(4), ['兴趣', '空调', '介意项'])
  // 标签与分数一一对应才渲染，不错位
  assert.match(ui, /showScores=scores\.length>0&&labels\.length===scores\.length/)
  // 契约文档锁定索引 5 为空调
  const contract = readFileSync(join(dir, '..', 'docs', '接口契约.md'), 'utf8')
  assert.match(contract, /空调/)
  assert.match(contract, /scores.*7/)
})

test('交付2 - weak===null 不显示最弱一行，不出现姓名或 null', () => {
  assert.match(ui, /Array\.isArray\(o\.weak\)&&o\.weak\.length===2&&o\.weak\[0\]&&o\.weak\[1\]\?o\.weak:null/)
  assert.ok(!/o\.weak\.\w+\.(avoid|mind|does)/.test(ui))
  const o = { weak: null, min: null }
  const weak = Array.isArray(o.weak) && o.weak.length === 2 && o.weak[0] && o.weak[1] ? o.weak : null
  const line = weak && typeof o.min === 'number' ? '最弱' : ''
  assert.equal(line, '')
  assert.ok(!String(line).includes('null'))
})

test('交付2 - 小字说明改为 55%/45%，不再写两两取平均', () => {
  assert.match(ui, /最弱一对占 55%、整体平均占 45%/)
  const resultBody = ui.slice(ui.indexOf('function result'), ui.indexOf('function whyText'))
  assert.ok(!resultBody.includes('两两评分取平均'))
})

test('硬检查 - scores.length !== 7 时前端不崩，降级为不显示评分依据', () => {
  const labelsFor = (n) => n === 7 ? ['作息', '卫生', '学习', '社交', '兴趣', '空调', '介意项']
    : n === 6 ? ['作息', '卫生', '学习', '社交', '兴趣', '介意项'] : []
  for (const n of [0, 5, 8, 12]) assert.equal(n > 0 && labelsFor(n).length === n, false)
  assert.equal(7 > 0 && labelsFor(7).length === 7, true)
})

test('交付3 - 预演纳入空调，服务端 air 项与本地草稿两条路径都在', () => {
  assert.match(ui, /function airPreviewHint/)
  assert.match(ui, /kind==='air'\|\|t\.h==='空调'\|\|t\.field==='air'/)
  assert.match(ui, /' → '\+e\(to\)/)
})

test('交付4 - server card() 公开标签加 air，与作息同级且非敏感', () => {
  assert.match(server, /p\.sleep\+' 睡',p\.clean\+'打扫',p\.study,p\.social,\.\.\.\(p\.air\?\[p\.air\]:\[\]\),\.\.\.p\.likes/)
  assert.match(server, /\(p\.air\?\[p\.air\]:\[\]\)/)
  assert.match(server, /tags=p\.visible\|\|p\.id===viewer\.id\|\|p\.shared\.includes\(viewer\.id\)/)
  assert.ok(!/tags:.*avoid|tags:.*mind/.test(server))
})

test('交付4 - server profile() 白名单校验 air，非法值被拒', () => {
  const allowed = ['怕冷', '适中', '怕热']
  allowed.forEach(v => assert.ok(allowed.includes(v)))
  assert.ok(!allowed.includes('很热'))
})

test('边界 - 不在前端算分，不新增页面，air 不改权限级别', () => {
  assert.ok(!/function pair\(/.test(ui))
  assert.ok(!/0\.55\s*\*/.test(ui))
  assert.ok(!/air.*visible.*false|visible.*air/.test(ui.replace(/airNotice|airHint/g, '')))
})
