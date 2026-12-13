// 选床位功能验收（node --test tests/bed.mjs）
// 端到端走真实 server.mjs：先选寝室再选具体床位号，覆盖成功/非法/无房/截止/退房，
// 并用纯函数 bedOf 覆盖显式床位优先、冲突降级、老数据顺序占床。全程本机，不写密钥。
// 每个用例独立启动一个 app 实例，避免共享 state（选房/截止）互相污染。
import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { app, bedOf } from '../server.mjs'
import { seed } from '../engine.mjs'
import { seedSocial } from '../social.mjs'

const dir = dirname(fileURLToPath(import.meta.url))
const serverSrc = readFileSync(join(dir, '..', 'server.mjs'), 'utf8')
const viewSrc = readFileSync(join(dir, '..', 'room-view.js'), 'utf8')
const uiSrc = readFileSync(join(dir, '..', 'ui.js'), 'utf8')

// 为一个用例启动独立服务并返回一个会话客户端；用例结束回调里 close。
async function withClient(runFn) {
  const server = app({ demo: true })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  const url = 'http://127.0.0.1:' + server.address().port
  try {
    const post = async (data, token = '') => {
      const r = await fetch(url + '/api', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Session': token }, body: JSON.stringify(data) })
      return { status: r.status, ...await r.json() }
    }
    let j = await post({ action: 'start' })
    assert.equal(j.status, 200)
    const c = {
      get s() { return j.data },
      async act(action, d = {}, status = 200) {
        const res = await post({ action, v: j.data.version, actor: j.data.me.id, ...d }, j.token)
        assert.equal(res.status, status, action + ' ' + (res.error || ''))
        if (res.data) j = res
        return res
      },
    }
    return await runFn(c)
  } finally {
    await new Promise((done) => server.close(done))
  }
}
const room = (s, id) => s.rooms.find((r) => r.id === id)
const bed = (s, id, n) => room(s, id).beds.find((b) => b.n === n)
// 目标楼栋里空置（used=0）的房间，避免与种子室友强禁区冲突。
const emptyRoom = (s) => s.rooms.find((r) => r.building === s.me.building && r.used === 0 && !r.self)

test('选寝室后可点空床选床位号：落在 1..cap、标记为我的床、视图可见', async () => {
  await withClient(async (c) => {
    const target = emptyRoom(c.s)
    assert.ok(target, '应有空房')
    await c.act('join', { id: target.id, agree: true })
    const cap = room(c.s, target.id).cap
    await c.act('bed', { bed: 3 })
    assert.equal(bed(c.s, target.id, 3).self, true)
    assert.equal(bed(c.s, target.id, 3).taken, true)
    assert.equal(room(c.s, target.id).beds.length, cap)
    assert.equal(room(c.s, target.id).pickBed, true)
  })
})

test('非法床位号（0、超容量、非整数、非数字）被拒', async () => {
  await withClient(async (c) => {
    const target = emptyRoom(c.s)
    await c.act('join', { id: target.id, agree: true })
    const cap = room(c.s, target.id).cap
    await c.act('bed', { bed: 0 }, 400)
    await c.act('bed', { bed: cap + 1 }, 400)
    await c.act('bed', { bed: 1.5 }, 400)
    await c.act('bed', { bed: 'x' }, 400)
  })
})

test('未选寝室不能选床位', async () => {
  await withClient(async (c) => {
    assert.equal(c.s.me.room, null)
    await c.act('bed', { bed: 1 }, 400)
  })
})

test('截止后不能改选床位', async () => {
  await withClient(async (c) => {
    const target = emptyRoom(c.s)
    await c.act('join', { id: target.id, agree: true })
    await c.act('finish')
    await c.act('bed', { bed: 2 }, 400)
  })
})

test('退房转托管释放床位号（me.bed 清空）', async () => {
  await withClient(async (c) => {
    const target = emptyRoom(c.s)
    await c.act('join', { id: target.id, agree: true })
    await c.act('bed', { bed: 4 })
    assert.equal(c.s.me.bed, 4)
    await c.act('mode', { mode: 'B' })
    assert.equal(c.s.me.bed, null)
  })
})

test('纯函数 bedOf：老数据顺序占床、显式优先、冲突降级、非法值兜底', () => {
  const s = seedSocial(seed())
  const r = s.rooms['7-301']
  const ids = r.ids.slice()
  assert.ok(ids.length >= 3)
  for (const p of Object.values(s.people)) delete p.bed
  let m = bedOf({ people: s.people }, { cap: r.cap, ids })
  assert.deepEqual(ids.map((id) => m.get(id)), ids.map((_, i) => i + 1))
  // 显式优先：第 2 人要靠窗的 cap 号床
  const win = r.cap
  s.people[ids[1]].bed = win
  m = bedOf({ people: s.people }, { cap: r.cap, ids })
  assert.equal(m.get(ids[1]), win)
  assert.equal(new Set([...m.values()]).size, ids.length, '床位号互不重复')
  // 冲突降级：第 1 人也选 cap，后者（按 ids 顺序）让位补最小空床
  s.people[ids[0]].bed = win
  m = bedOf({ people: s.people }, { cap: r.cap, ids })
  assert.equal(new Set([...m.values()]).size, ids.length)
  assert.equal(m.get(ids[0]), win, '先出现的显式床位优先')
  assert.notEqual(m.get(ids[1]), win, '冲突者降级')
  // 非法值（越界/非整数）按无床处理，仍连续唯一
  s.people[ids[0]].bed = 99; s.people[ids[1]].bed = 1.5
  m = bedOf({ people: s.people }, { cap: r.cap, ids })
  assert.equal(new Set([...m.values()]).size, ids.length)
  assert.ok([...m.values()].every((n) => Number.isInteger(n) && n >= 1 && n <= r.cap))
})

test('服务端校验床号 + 视图暴露 beds/pickBed；前端可点击空床、仅本人房可选', () => {
  assert.match(serverSrc, /case 'bed':/)
  assert.match(serverSrc, /Number\.isInteger\(bed\)&&bed>=1&&bed<=cap/)
  assert.match(serverSrc, /这张床已被室友选中/)
  assert.match(serverSrc, /pickBed:self&&!s\.closed/)
  assert.match(serverSrc, /export function bedOf\(s,r\)/)
  assert.match(viewSrc, /data-act="pickBed"/)
  assert.match(viewSrc, /selftag:!!b\.self/)
  assert.match(uiSrc, /case 'pickBed':return run\('bed',\{bed:\+v\}/)
})
