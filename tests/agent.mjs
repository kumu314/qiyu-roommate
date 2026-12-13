// 智能体接口测试（node --test tests/agent.mjs）
// 全部用 request 替身，不发真实请求、不写真实密钥。
// 覆盖：密钥不外泄、无 key 降级、有 key 走模型、超时/畸形降级、
//       输出安全过滤、scene 白名单防注入、user 长度限制、两种模式接口连通。
import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import {app,agentCall,agentReply,runAgent,AGENT_SCENES} from '../server.mjs'

const KEY='DEEPSEEK_API_KEY'
const okReply=body=>({ok:true,json:async()=>({choices:[{message:{content:body}}]})})

// ---- 纯函数层：底层调用与降级 ----
test('无密钥：直接降级，不调用请求函数，不外泄任何密钥',async()=>{
 delete process.env[KEY]
 let called=false
 const r=await agentCall([{role:'user',content:'你好'}],async()=>{called=true;return okReply('不该出现')})
 assert.equal(called,false,'无 key 不应发请求')
 assert.equal(r.ok,false)
 assert.match(r.source,/规则说明/)
})

test('有密钥：走模型通道，只把约定消息发出，Authorization 用占位串',async()=>{
 process.env[KEY]='PLACEHOLDER_NOT_A_REAL_KEY'
 try{
  let seen=null
  const fake=async(url,opts)=>{
   seen={url,opts,body:JSON.parse(opts.body)}
   return okReply('作息相近，可以一起自习。')
  }
  const r=await agentReply(AGENT_SCENES.room,'我们作息接近吗？',fake)
  assert.equal(r.source,'DeepSeek · 智能体')
  assert.match(r.body,/作息相近/)
  assert.equal(seen.url,'https://api.deepseek.com/chat/completions')
  assert.equal(seen.opts.headers.Authorization,'Bearer PLACEHOLDER_NOT_A_REAL_KEY')
  assert.deepEqual(seen.body.messages.map(m=>m.role),['system','user'])
  assert.equal(seen.body.messages[1].content,'我们作息接近吗？')
 }finally{delete process.env[KEY]}
})

test('超时 / 畸形响应 / 超长输出：一律安全降级',async()=>{
 process.env[KEY]='PLACEHOLDER_NOT_A_REAL_KEY'
 try{
  const timeout=await agentReply(AGENT_SCENES.general,'你好',async()=>{throw new Error('offline')})
  assert.equal(timeout.ok===true,false)
  assert.match(timeout.source,/暂不可用|规则说明/)

  const malformed=await agentReply(AGENT_SCENES.general,'你好',async()=>({ok:true,json:async()=>({})}))
  assert.match(malformed.source,/暂不可用|规则说明/)

  // 输出含 HTML/URL/长数字串会被安全过滤拦下，降级
  const dirty=await agentReply(AGENT_SCENES.general,'你好',async()=>okReply('<script>x</script> http://evil.com 12345'))
  assert.equal(dirty.source.startsWith('DeepSeek'),false,'危险输出不应作为 AI 结果返回')
 }finally{delete process.env[KEY]}
})

test('输出安全过滤：正常回答中的标签/链接/数字串被拒绝',async()=>{
 process.env[KEY]='PLACEHOLDER_NOT_A_REAL_KEY'
 try{
  const cases=['<b>加粗</b>','见 http://a.cn','拨打 12345','a'.repeat(700)]
  for(const c of cases){
   const r=await agentCall([{role:'user',content:'x'}],async()=>okReply(c),600)
   assert.equal(r.ok,false,'应过滤：'+c.slice(0,20))
  }
 }finally{delete process.env[KEY]}
})

test('空输入：返回提示且不调用模型',async()=>{
 process.env[KEY]='PLACEHOLDER_NOT_A_REAL_KEY'
 try{
  let called=false
  const r=await agentReply(AGENT_SCENES.general,'   ',async()=>{called=true;return okReply('x')})
  assert.equal(called,false)
  assert.match(r.body,/请先输入/)
 }finally{delete process.env[KEY]}
})

// ---- action 层：scene 白名单与长度限制 ----
test('scene 白名单：未知场景被拒，且 system 不可由调用方注入',async()=>{
 await assert.rejects(runAgent({scene:'恶意',user:'hi'}),/未知智能体场景/)
 await assert.rejects(runAgent({scene:'system',user:'hi'}),/未知智能体场景/)
 await runAgent({scene:'room',user:'hi'}) // 合法场景不抛
 await runAgent({user:'hi'})             // 省略 scene 走默认
 assert.equal(Object.hasOwn(AGENT_SCENES,'system'),false,'没有名为 system 的场景')
})

test('user 长度上限：超 2000 字被拒',async()=>{
 await assert.rejects(runAgent({user:'x'.repeat(2001)}),/2000/)
})

// ---- 接口层：两种模式都连通，鉴权与校验生效 ----
const codes={ZTBU:'mock-agent-ZT',DEMO:'mock-agent-Demo'}
let srv,url
before(async()=>{
 delete process.env[KEY]
 srv=app({codes,request:async()=>okReply('这是替身智能体的回答。')})
 await new Promise(r=>srv.listen(0,'127.0.0.1',r))
 url='http://127.0.0.1:'+srv.address().port
})
after(()=>srv.close())
async function api(d,token='',status=200){
 const r=await fetch(url+'/api',{method:'POST',headers:{'content-type':'application/json','x-session':token},body:JSON.stringify(d)})
 const j=await r.json()
 assert.equal(r.status,status,'agent '+j.error)
 return j
}

test('schoolAPI 模式：学生可调用 agent，guest 被拒',async()=>{
 delete process.env[KEY]
 let j=await api({action:'start'})
 let token=j.token
 // guest 直呼 agent 应被拒（非学生）
 await api({action:'agent',user:'你好',actor:'nobody',v:j.data.version},token,403)
 // 建档成为学生，拿到新 version 与 token
 const onboard={action:'onboard',realName:'模拟智能',college:'演示学院',studentNo:'AGENT001',name:'智能同学',likes:['篮球']}
 let o=await api({...onboard,v:j.data.version},token)
 token=o.token||token;j=o.data?o:j
 // onboard 返回顶层 {token,data}，用最新 version 调 agent
 const v=(o.data&&o.data.version)||j.data.version
 const me=(o.data&&o.data.me&&o.data.me.id)||(j.data.me&&j.data.me.id)
 const r=await api({action:'agent',scene:'general',user:'你好',actor:me,v},token)
 assert.ok(r.source,'应返回结果')
 assert.match(r.source,/规则说明/,'无 key 时降级')
})

test('schoolAPI 有密钥：经 HTTP 调 agent 真正走模型通道且不外泄密钥',async()=>{
 process.env[KEY]='PLACEHOLDER_NOT_A_REAL_KEY'
 const seen=[]
 const live=app({codes,request:async(u,opts)=>{seen.push({u,h:opts.headers.Authorization});return okReply('替身模型的回答。')}})
 await new Promise(r=>live.listen(0,'127.0.0.1',r))
 const lu='http://127.0.0.1:'+live.address().port
 try{
  const post=async(d,token='',status=200)=>{
   const r=await fetch(lu+'/api',{method:'POST',headers:{'content-type':'application/json','x-session':token},body:JSON.stringify(d)})
   const j=await r.json();assert.equal(r.status,status,j.error);return j
  }
  let j=await post({action:'start'})
  const onboard=await post({action:'onboard',realName:'模拟密钥',college:'演示学院',studentNo:'AGENTKEY1',name:'密钥同学',likes:['阅读'],v:j.data.version},j.token)
  const v=onboard.data.version,me=onboard.data.me.id,token=onboard.token||j.token
  const r=await post({action:'agent',scene:'room',user:'我们有共同爱好吗？',actor:me,v},token)
  assert.match(r.source,/DeepSeek/)
  assert.equal(r.body,'替身模型的回答。')
  assert.equal(seen.length,1,'替身模型被调用一次')
  assert.equal(seen[0].h,'Bearer PLACEHOLDER_NOT_A_REAL_KEY')
  // 返回结果里不含密钥本身
  assert.equal(JSON.stringify(r).includes('PLACEHOLDER_NOT_A_REAL_KEY'),false,'响应不得包含密钥')
 }finally{delete process.env[KEY];live.close()}
})

test('demo 模式：agent action 连通并记录降级来源',async()=>{
 delete process.env[KEY]
 const demo=app({demo:true})
 await new Promise(r=>demo.listen(0,'127.0.0.1',r))
 const du='http://127.0.0.1:'+demo.address().port
 try{
  const post=async(d,token='',status=200)=>{
   const r=await fetch(du+'/api',{method:'POST',headers:{'content-type':'application/json','x-session':token},body:JSON.stringify(d)})
   const j=await r.json();assert.equal(r.status,status,j.error);return j
  }
  let j=await post({action:'start'})
  const r=await post({action:'agent',scene:'room',user:'我们适合做室友吗？',actor:j.data.me.id,v:j.data.version},j.token)
  assert.ok(r.source&&r.body,'应返回结果')
  assert.match(r.source,/规则说明/,'无 key 时降级为规则说明')
 }finally{demo.close()}
})
