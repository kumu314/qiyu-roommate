// 李 · 演示 QA 独立测试（node --test tests/li.mjs）
// 两个独立用例覆盖模型正常响应与不可用，均用 fetch 替身，不发真实请求。
// 禁止写入密钥、请求头或私人记录：这里只用占位串，且测完立即删除环境变量。
import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { seed, plan, summary, roomPeople } from '../engine.mjs'
import { explain } from '../server.mjs'

const KEY = 'DEEPSEEK_API_KEY'
const facts = ['大家都习惯在 23:00 左右入睡', '大家都偏好每周三次打扫']
const okReply = { ok: true, json: async () => ({ choices: [{ message: { content: '作息接近，卫生安排也一致。' } }] }) }

// 名单与分数只由规则给出，与模型是否可用无关。
function rosterFingerprint() {
  const s = plan(seed())
  const rooms = Object.values(s.rooms).filter((r) => r.ids.length)
  return {
    pending: Object.values(s.people).filter((p) => !p.room).map((p) => p.id).sort(),
    rooms: rooms.map((r) => ({ id: r.id, ids: [...r.ids].sort(), score: summary(roomPeople(s, r)).score })).sort((a, b) => a.id.localeCompare(b.id)),
  }
}

test('模型正常响应：只改写依据，名单与分数不变，说明来源为 AI', async () => {
  const before = rosterFingerprint()
  process.env[KEY] = 'PLACEHOLDER_NOT_A_REAL_KEY'
  try {
    let seen = null
    const fake = async (url, options) => {
      // 只断言请求体里是要改写的规则事实；不记录也不落盘任何请求头。
      seen = JSON.parse(JSON.parse(options.body).messages[1].content)
      assert.equal(url, 'https://api.deepseek.com/chat/completions')
      return okReply
    }
    const result = await explain(facts, fake)
    assert.deepEqual(seen, facts, '只发送已生成的规则事实，不含个人介绍、聊天或身份信息')
    assert.match(result.source, /DeepSeek/)
    assert.ok(result.body.length <= 180 && !/[<>]|https?:|\d{3}/.test(result.body))
    assert.deepEqual(rosterFingerprint(), before, '模型返回不改变床位名单或分数')
  } finally {
    delete process.env[KEY]
  }
})

test('模型不可用：回退规则说明，来源标注为规则说明，名单与分数不变', async () => {
  const before = rosterFingerprint()
  process.env[KEY] = 'PLACEHOLDER_NOT_A_REAL_KEY'
  try {
    const offline = await explain(facts, async () => { throw new Error('offline') })
    assert.match(offline.source, /规则说明/)
    assert.match(offline.source, /暂不可用/)
    assert.equal(offline.body, facts.join('。') + '。')

    const malformed = await explain(facts, async () => ({ ok: true, json: async () => ({}) }))
    assert.match(malformed.source, /暂不可用/)
    assert.equal(malformed.body, facts.join('。') + '。')
    assert.deepEqual(rosterFingerprint(), before, '回退不改变床位名单或分数')

    // 没有密钥时直接给规则说明，且不会调用请求函数。
    delete process.env[KEY]
    let called = false
    const plain = await explain(facts, async () => { called = true; return okReply })
    assert.equal(called, false)
    assert.equal(plain.source, '规则说明')
  } finally {
    delete process.env[KEY]
  }
})
