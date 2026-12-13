// 智能体社交能力测试（node --test tests/match.mjs）
// 覆盖：合拍推荐规则、可私聊性、隐私过滤、AI 降级、截止自动分配。
// 全部用替身/纯函数，不发真实请求、不需要真实密钥。
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {campusState,matchPeers,plan} from '../engine.mjs'
import {socialAction} from '../social.mjs'
import {matchAnswer,AGENT_SCENES} from '../server.mjs'

const KEY='DEEPSEEK_API_KEY'
const okReply=body=>({ok:true,json:async()=>({choices:[{message:{content:body}}]})})
const fresh=()=>{const s=campusState('ZTBU');s.people.lin.visible=true;return s}

test('合拍推荐：只出同校、公开、有共同兴趣的同学，按分数降序',()=>{
 const s=fresh(),me=s.people.lin
 const m=matchPeers(s,me,5)
 assert.ok(m.length>0)
 assert.ok(m.length<=5)
 // 降序
 for(let i=1;i<m.length;i++)assert.ok(m[i-1].score>=m[i].score)
 // 每条都可私聊：同校 + 非自己 + 有共同兴趣
 for(const x of m){
  assert.notEqual(x.peerId,me.id)
  assert.ok(x.commonLikes.length>0,'推荐必须有共同兴趣')
  assert.equal(s.people[x.peerId].school||'ZTBU',me.school||'ZTBU')
  assert.equal(s.people[x.peerId].visible,true)
 }
})

test('推荐遵守私聊前提：每条都能直接 dmOpen 成功',()=>{
 const s=fresh(),me=s.people.lin
 const m=matchPeers(s,me,5)
 let ok=0
 for(const x of m){
  const r=socialAction(s,me,{action:'dmOpen',peerId:x.peerId})
  assert.ok(r.threadId,'应能打开私聊：'+x.name)
  ok++
 }
 assert.equal(ok,m.length)
})

test('推荐不含隐私：无 realName/studentNo/college/宿舍号',()=>{
 const s=fresh(),m=matchPeers(s,s.people.lin,5)
 const txt=JSON.stringify(m)
 for(const p of ['realName','studentNo','college','7-301','8-'])assert.equal(txt.includes(p),false,'不应含 '+p)
 // 只有允许的字段
 for(const x of m)assert.deepEqual(Object.keys(x).sort(),['commonLikes','facts','name','peerId','score'])
})

test('不公开自己则不推荐：visible=false 返回空',()=>{
 const s=fresh();s.people.lin.visible=false
 assert.deepEqual(matchPeers(s,s.people.lin,5),[])
})

test('跨校隔离：DEMO 学生不会被推荐给 ZTBU 学生',()=>{
 const s=fresh()
 for(const id of Object.keys(s.people))s.people[id].school='ZTBU'
 const d={...s.people.lin,id:'outsider',school:'DEMO',visible:true,likes:['阅读']}
 s.people.outsider=d
 const ids=matchPeers(s,s.people.lin,10).map(m=>m.peerId)
 assert.equal(ids.includes('outsider'),false)
})

test('matchAnswer：无密钥降级，仍返回可私聊的 matches',async()=>{
 delete process.env[KEY]
 const s=fresh()
 const r=await matchAnswer(s,s.people.lin,{scene:'match',user:'找合拍的同学'})
 assert.match(r.source,/规则说明/)
 assert.ok(Array.isArray(r.matches)&&r.matches.length>0)
 assert.ok(r.body.length>0)
})

test('matchAnswer：有密钥走模型，system 只含公开事实，不泄露 id/姓名/分数',async()=>{
 process.env[KEY]='PLACEHOLDER_NOT_A_REAL_KEY'
 try{
  const s=fresh()
  let seen=null
  const fake=async(url,opts)=>{seen=JSON.parse(opts.body);return okReply('可以先和喜欢阅读的同学聊聊。')}
  const r=await matchAnswer(s,s.people.lin,{scene:'match',user:'找合拍的同学'},fake)
  assert.match(r.source,/DeepSeek/)
  assert.match(r.body,/阅读/)
  assert.equal(seen.messages[0].role,'system')
  const userText=seen.messages[1].content
  // 喂给模型的 user 内容只含公开事实，不含 peerId/姓名/分数
  assert.equal(userText.includes(s.people.lin.id),false)
  assert.equal(userText.includes('陆遥'),false)
  assert.equal(userText.includes('95'),false)
  assert.ok(userText.includes('共同兴趣'))
 }finally{delete process.env[KEY]}
})

test('matchAnswer：空输入被拒；match 场景在白名单',async()=>{
 const s=fresh()
 await assert.rejects(matchAnswer(s,s.people.lin,{scene:'match',user:''}),/请输入内容/)
 assert.equal(Object.hasOwn(AGENT_SCENES,'match'),true)
})

test('截止自动分配：endAt 到点经 plan 后未入住者被分配且 closed',()=>{
 const s=campusState('ZTBU')
 const before=Object.values(s.people).filter(p=>!p.room).length
 assert.ok(before>0)
 const due={...s,config:{...s.config,endAt:Date.now()-1000}}
 assert.ok(!due.closed&&due.config.endAt&&Date.now()>=due.config.endAt,'tick 判定应为到期')
 const after=plan(due)
 assert.equal(after.closed,true)
 assert.equal(after.pending.length,0,'到期应分配完所有可分配者')
 assert.equal(Object.values(after.people).filter(p=>!p.room&&!p.locked).length,0)
})
