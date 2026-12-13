// 前端智能体入口独立测试（node --test tests/t3-match.mjs）
// 静态断言 ui.js：合拍问答入口 / 结果不污染选房 state / 私聊复用 dmOpen。
// 只读源码，不连服务、不发请求，配置 key 前后都成立。
import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const dir = dirname(fileURLToPath(import.meta.url))
const ui = readFileSync(join(dir, '..', 'ui.js'), 'utf8')

test('合拍问答有两个入口：快捷按钮 + 关键词路由', () => {
  assert.match(ui, /'找合拍同学'/)
  assert.match(ui, /\/合拍\|合得来\|志同道合\|认识谁\|聊得来\/\.test\(question\)/)
})

test('合拍结果单独存放，不经 applyData，避免污染选房 state', () => {
  assert.match(ui, /matchResult=null/)
  assert.match(ui, /async function askMatch/)
  // askMatch 内部直接调 api('agent')，不应调用 applyData
  const fn = ui.slice(ui.indexOf('async function askMatch'), ui.indexOf('function matchPanel'))
  assert.match(fn, /api\('agent',\{scene:'match',user:q\}\)/)
  assert.doesNotMatch(fn, /applyData/)
})

test('私聊按钮复用既有 dmOpen，传 peerId', () => {
  assert.match(ui, /btn\('dmPeer','私聊','soft',m\.peerId\)/)
  assert.match(ui, /case 'dmPeer':return run\('dmOpen',\{peerId:v\}/)
})

test('无结果/加载态都有兜底文案，不显示 undefined', () => {
  assert.match(ui, /m\.name\|\|'同学'/)
  assert.match(ui, /\(m\.commonLikes\|\|\[\]\)\.join/)
  assert.match(ui, /_loading/)
})
