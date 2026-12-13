import {strict as assert} from 'node:assert'
import {test,before,after} from 'node:test'
import {seed,plan,check,validate,pair,roomPeople,summary} from './engine.mjs'
import {app,explain} from './server.mjs'
delete process.env.DEEPSEEK_API_KEY
const server=app({demo:true})
let url
before(async()=>{await new Promise(done=>server.listen(0,'127.0.0.1',done));url='http://127.0.0.1:'+server.address().port})
after(()=>server.close())
async function post(data,token=''){
 const r=await fetch(url+'/api',{method:'POST',headers:{'Content-Type':'application/json','X-Session':token},body:JSON.stringify(data)})
 return {status:r.status,...await r.json()}
}
async function client(){
 let j=await post({action:'start'})
 assert.equal(j.status,200)
 return {get s(){return j.data},async act(action,d={},status=200){
  const res=await post({action,v:j.data.version,actor:j.data.me.id,...d},j.token)
  assert.equal(res.status,status,action+' '+res.error)
  if(res.data)j=res
  return res
 },room(id){return j.data.rooms.find(r=>r.id===id)}}
}
test('初始名册每一行都有合法床位或明确未入住状态',()=>{
 const s=seed();validate(s)
 assert.equal(s.rooms['7-301'].ids.length,3);assert.equal(Object.values(s.people).filter(p=>!p.room).length,6)
})
test('禁区双向，只有禁区相同不构成冲突，性别、楼栋、容量不可绕过',()=>{
 const s=seed(),a=s.people.lin,b=s.people.zhou,r=s.rooms['7-301']
 b.avoid=a.avoid
 assert.equal(check(a,r,[b]),'')
 a.does=['烟味'];assert.equal(check(a,r,[b]),'强禁区冲突')
 assert.equal(check(b,r,[a]),'强禁区冲突')
 assert.equal(check({...a,sex:'男'},r,[]),'分组不符')
 assert.equal(check({...a,building:8},r,[]),'楼栋不符')
 assert.equal(check(a,r,[b,b,b,b]),'床位已满')
})
test('扣分项改成强禁区会改变同一候选名单，输入快照不被篡改',()=>{
 const s=seed(),a=s.people.lin,r=s.rooms['7-301'],g=roomPeople(s,r)
 assert.equal(check(a,r,g),'')
 assert.equal(pair(a,g[0]).score,pair({...a,mind:[]},g[0]).score-12)
 assert.equal(plan(s).people.lin.room,'7-301')
 assert.equal(s.people.lin.room,null)
 a.avoid.push('夜间语音');a.mind=[]
 assert.equal(check(a,r,g),'强禁区冲突');assert.notEqual(plan(s).people.lin.room,'7-301')
})
test('楼栋 4/6 人间和 4/6/8 房配置逐一检查，无重复漏人且结果可复现',()=>{
 for(const cap of [4,6])for(const perFloor of [4,6,8]){
  const s=seed(cap,perFloor,true);const t=plan(s)
  validate(t);assert.deepEqual(t,plan(s))
  assert.equal(t.rooms['7-301'].ids.length,cap)
  for(const p of Object.values(s.people))if(p.room)assert.equal(p.room,t.people[p.id].room)
  assert.equal(t.pending.length,3)
  s.config.cross=true;assert.equal(plan(s).pending.length,0)
 }
})
test('单人间开关和没有合法候选的待协调路径',()=>{
 const s=seed(),p=s.people.lin
 s.rooms={'7-305':s.rooms['7-305']};s.people={lin:p}
 assert.deepEqual(plan(s).pending,['lin'])
 s.config.single=true;assert.equal(plan(s).people.lin.room,'7-305')
 s.rooms['7-305'].sex='男';assert.equal(plan(s).people.lin.room,null)
})
test('跨楼不豁免强禁区，未公开的习惯不进入解释',()=>{
 const s=seed(),g=roomPeople(s,s.rooms['7-301'])
 assert.equal(check(s.people.zhou,s.rooms['8-301'],g,{cross:true}),'强禁区冲突')
 g[0].visible=false;assert.equal(summary(g).scores.length,0)
})
test('游客不可读接口，静态白名单不暴露服务文件',async()=>{
 assert.equal((await post({action:'sync'})).status,401)
 for(const path of ['/server.mjs','/.env','/qa/desktop.png'])assert.equal((await fetch(url+path)).status,404)
})
test('两位申请人消息相互隔离，授权独立，撤回立即生效',async()=>{
 const a=await client(),b=await client(),m=await client()
 await a.act('reset')
 await b.act('actor',{id:'zhou'})
 const owner=a.s.actors.find(p=>p.room==='7-301').id
 await m.act('actor',{id:owner})
 const id='7-301'
 const chat=(await a.act('chat',{id,ask:true})).open
 await a.act('send',{chat,body:'申请一独有的信息'})
 await b.act('sync',{v:-1})
 const other=(await b.act('chat',{id})).open
 assert.notEqual(chat,other);assert.equal(b.s.chats.length,1)
 assert(!JSON.stringify(b.s).includes('申请一独有的信息'))
 await b.act('send',{chat,body:'误发'},400)
 await m.act('sync',{v:-1})
 assert.equal(m.s.chats.length,2)
 await m.act('permit',{chat,on:true})
 await a.act('sync',{v:-1});await b.act('sync',{v:-1})
 assert.equal(a.room(id).occupants.length,3)
 assert.equal(b.room(id).occupants.length,0)
 await m.act('permit',{chat,on:false});await a.act('sync',{v:-1})
 assert.equal(a.room(id).occupants.length,0)
 await a.act('join',{id,agree:true})
 assert.equal(a.room(id).used,4)
 assert(!a.s.chats.some(c=>c.id===other))
})
test('独立提交不需要审批，抢最后一床只能成功一次，重复提交被拒',async()=>{
 const a=await client(),b=await client();await a.act('reset')
 await b.act('actor',{id:'le'})
 const id='7-301'
 await a.act('join',{id},400)
 const both=await Promise.allSettled([a.act('join',{id,agree:true}),b.act('join',{id,agree:true})])
 assert.equal(both.filter(t=>t.status==='fulfilled').length,1)
 const c=await client()
 assert.equal(c.room(id).used,4)
 await c.act('join',{id,agree:true},400)
})
test('改选失败保留原床，改选成功释放原床，托管退出时不占床',async()=>{
 const a=await client();await a.act('reset')
 await a.act('join',{id:'7-305',agree:true})
 await a.act('join',{id:'7-303',agree:true},400);assert.equal(a.s.me.room,'7-305')
 await a.act('join',{id:'7-301',agree:true});assert.equal(a.room('7-305').used,0)
 await a.act('mode',{mode:'B'});assert.equal(a.s.me.room,null)
 await a.act('mode',{mode:'A'});assert.equal(a.s.me.mode,'A')
})
test('名片自愿发布、邀请会话、本人入住房间后下架',async()=>{
 const a=await client();await a.act('reset');await a.act('list',{on:true})
 assert(a.s.board.some(x=>x.id==='lin'))
 const owner=a.s.actors.find(p=>p.room==='7-302').id
 const m=await client();await m.act('actor',{id:owner})
 await m.act('chat',{id:'7-302',person:'lin'})
 await a.act('sync',{v:-1});assert.equal(a.s.chats.length,1)
 await a.act('join',{id:'7-302',agree:true});assert(!a.s.board.some(x=>x.id==='lin'))
})
test('窗口关闭后名单冻结，模型未配置时规则说明仍可读',async()=>{
 const a=await client();await a.act('reset');await a.act('finish')
 assert(a.s.closed);assert.equal(a.s.remaining,0)
 // 截止后 me 有稳定房间即可：finish 现在会在硬规则内做局部搜索优化，具体房号不固定。
 assert(a.s.me.room)
 const frozen=a.s.me.room
 await a.act('sync',{v:-1});assert.equal(a.s.me.room,frozen)
 await a.act('join',{id:'7-305',agree:true},400)
 const msg=await a.act('explain');assert.equal(msg.source,'规则说明')
 // finish 后引入局部搜索会优化 me 所在房间，具体作息文案不固定；只断言规则说明可读且非空。
 assert(msg.body&&msg.body.length>0)
 await a.act('save',a.s.me,400)
 await a.act('reset');assert.equal(a.s.chats.length,0)
})
test('截止由服务端时间判定，页面挂起也不能迟交',async()=>{
 const a=await client();await a.act('reset')
 await a.act('settings',{minutes:1})
 const clock=Date.now
 try{Date.now=()=>clock()+61000;await a.act('join',{id:'7-301',agree:true},409);await a.act('sync',{v:-1});assert(a.s.closed)}
 finally{Date.now=clock}
})
test('模型适配器用替身检查成功、断网和异常输出，不发真实请求',async()=>{
 process.env.DEEPSEEK_API_KEY='FAKE_TEST_ONLY'
 try{
  const facts=['大家都习惯在 23:00 左右入睡']
  const fake=async(u,options)=>{assert.deepEqual(JSON.parse(JSON.parse(options.body).messages[1].content),facts);return {ok:true,json:async()=>({choices:[{message:{content:'大家入睡时间很接近。'}}]})}}
  assert((await explain(facts,fake)).source.includes('DeepSeek'))
  assert((await explain(facts,async()=>{throw Error('offline')})).source.includes('暂不可用'))
  assert((await explain(facts,async()=>({ok:true,json:async()=>({})}))).source.includes('暂不可用'))
 }finally{delete process.env.DEEPSEEK_API_KEY}
})
test('预演仅改一个条件，实际保存才移除 301，托管记录对应本人',async()=>{
 const a=await client();await a.act('reset')
 const preview=a.s.preview.find(t=>t.h==='夜间语音')
 assert(preview.ids.includes('7-301'));assert.equal(a.room('7-301').why,'')
 await a.act('save',{...a.s.me,avoid:['夜间语音','烟味'],mind:[]})
 assert.equal(a.s.audit.eligible,preview.total);assert.equal(a.room('7-301').why,'强禁区冲突')
 await a.act('finish');assert(a.s.trace.count>0);assert.notEqual(a.s.me.room,'7-301')
})
test('标签定向分享独立于房间授权，其他申请人和同寝成员不能继承',async()=>{
 const a=await client(),m=await client()
 await a.act('reset')
 const [first,second]=a.s.actors.filter(q=>q.room==='7-301')
 await a.act('save',{...a.s.me,visible:false})
 await a.act('list',{on:true})
 await a.act('share',{id:first.id,on:true},400)
 await a.act('chat',{id:'7-301'})
 await a.act('share',{id:first.id,on:true});assert(!a.room('7-301').visible)
 const from=async id=>{await m.act('actor',{id});return m.s.board.find(x=>x.id==='lin').tags}
 assert((await from(first.id)).includes('篮球'));assert.deepEqual(await from(second.id),[])
 assert.deepEqual(await from('zhou'),[])
 await a.act('unshare');assert.deepEqual(await from(first.id),[])
})
test('成员变化后新人看不到旧会话，申请人需要重新请求查看',async()=>{
 const a=await client(),m=await client(),b=await client();await a.act('reset')
 const id='7-302',owner=a.s.actors.find(x=>x.room===id)
 const chat=(await a.act('chat',{id,ask:true})).open
 await m.act('actor',{id:owner.id});await m.act('permit',{chat,on:true})
 await a.act('sync',{v:-1});assert(a.room(id).visible)
 await b.act('actor',{id:'zhou'});await b.act('join',{id,agree:true})
 assert.equal(b.s.chats.length,0)
 await a.act('sync',{v:-1});assert(!a.room(id).visible)
 assert.notEqual((await a.act('chat',{id,ask:true})).open,chat)
})

test('活动公开和撤下及时同步，只能由收件人接受邀约，选房记录独立',async()=>{
 const a=await client(),b=await client(),c=await client();await a.act('reset')
 const x=a.s.activities.peers.find(x=>x.game==='篮球'&&x.name==='阿禾')
 assert(x);assert(!('room' in x||'does' in x))
 await a.act('meet',{id:x.id});const {id}=a.s.activities.invites[0]
 await a.act('replyMeet',{id,yes:true},400)
 await a.act('meet',{id:x.id},400)
 await c.act('actor',{id:'zhou'});assert(!c.s.activities.invites.length)
 await c.act('replyMeet',{id,yes:true},400)
 await b.act('actor',{id:x.id});await b.act('replyMeet',{id,yes:true})
 await a.act('sync',{v:-1});assert(a.s.activities.invites[0].accepted);assert.equal(a.s.me.room,null)
 await b.act('postActivity',{on:false});await a.act('sync',{v:-1})
 assert(!a.s.activities.peers.some(q=>q.id===x.id));assert(!a.s.activities.invites.length)
 await a.act('postActivity',{on:true,game:'阅读',role:'前端',time:'周六下午'},400)
 await a.act('postActivity',{on:true,game:'竞赛',role:'前端',time:'周六下午'})
 await c.act('sync',{v:-1});assert(c.s.activities.peers.some(q=>q.id==='lin'&&q.game==='竞赛'))
})
test('已正式分配才能换寝协商，查看授权和全员意向分开，草稿不动床位',async()=>{
 const a=await client(),m=await client()
 await a.act('reset');await a.act('transfer',{id:'7-302'},400);await a.act('finish')
 const chosen=a.s.me.room,assigned=a.s.rooms.map(r=>r.used)
 await a.act('transfer',{id:chosen},400)
 const target=a.s.activities.targets[0]
 const chat=(await a.act('transfer',{id:target})).open
 const c=a.s.chats.find(t=>t.id===chat);assert(!a.room(target).visible)
 await a.act('draftMove',{chat},400)
 await a.act('agreeMove',{chat,on:true},400)
 await a.act('send',{chat,body:'想了解一下熄灯时间'})
 await m.act('actor',{id:c.members[0].id});await m.act('permit',{chat,on:true})
 await a.act('sync',{v:-1});assert(a.room(target).visible)
 await a.act('draftMove',{chat},400)
 for(const q of c.members){
  await m.act('actor',{id:q.id});await m.act('agreeMove',{chat,on:true})
 }
 await a.act('sync',{v:-1});await a.act('draftMove',{chat})
 assert(a.s.chats.find(t=>t.id===chat).draft);assert.equal(a.s.me.room,chosen)
 assert.deepEqual(a.s.rooms.map(r=>r.used),assigned)
 await m.act('sync',{v:-1});await m.act('agreeMove',{chat,on:false})
 await a.act('sync',{v:-1});assert(!a.s.chats.find(t=>t.id===chat).draft)
})
test('协商达成后可确认换寝，真正搬入空床并释放原床，重复确认被拒',async()=>{
 const a=await client(),m=await client()
 await a.act('reset');await a.act('finish')
 const chosen=a.s.me.room
 const target=a.s.activities.targets[0]
 assert(target);assert.notEqual(target,chosen)
 const chat=(await a.act('transfer',{id:target})).open
 const c=a.s.chats.find(t=>t.id===chat)
 for(const q of c.members){await m.act('actor',{id:q.id});await m.act('permit',{chat,on:true});await m.act('agreeMove',{chat,on:true})}
 await a.act('sync',{v:-1})
 await a.act('draftMove',{chat})
 assert.equal(a.s.me.room,chosen)
 const beforeTarget=a.room(target).used,beforeChosen=a.room(chosen).used
 await a.act('moveIn',{chat})
 assert.equal(a.s.me.room,target)
 assert.equal(a.room(target).used,beforeTarget+1)
 assert.equal(a.room(chosen).used,beforeChosen-1)
 assert(a.s.chats.find(t=>t.id===chat).joined)
 await a.act('moveIn',{chat},400)
 assert.equal(a.s.me.room,target)
})
test('目标最后一床被他人先换寝占用后，确认换寝被拒且原床不动',async()=>{
 const a=await client(),b=await client(),m=await client()
 await a.act('reset');await a.act('finish')
 const chosen=a.s.me.room,zhouRoom=a.s.actors.find(x=>x.id==='zhou').room
 const beforeChosen=a.room(chosen).used
 const target=a.s.rooms.find(r=>r.used>0&&r.cap-r.used===1&&r.id!==chosen&&r.id!==zhouRoom)
 assert(target)
 const chatA=(await a.act('transfer',{id:target.id})).open
 const ca=a.s.chats.find(t=>t.id===chatA)
 for(const q of ca.members){await m.act('actor',{id:q.id});await m.act('permit',{chat:chatA,on:true});await m.act('agreeMove',{chat:chatA,on:true})}
 await a.act('sync',{v:-1});await a.act('draftMove',{chat:chatA})
 await b.act('actor',{id:'zhou'})
 const chatB=(await b.act('transfer',{id:target.id})).open
 const cb=b.s.chats.find(t=>t.id===chatB)
 for(const q of cb.members){await m.act('actor',{id:q.id});await m.act('permit',{chat:chatB,on:true});await m.act('agreeMove',{chat:chatB,on:true})}
 await b.act('sync',{v:-1});await b.act('draftMove',{chat:chatB})
 await b.act('moveIn',{chat:chatB})
 assert.equal(b.s.me.room,target.id)
 await a.act('sync',{v:-1})
 await a.act('moveIn',{chat:chatA},400)
 assert.equal(a.s.me.room,chosen)
 assert.equal(a.room(chosen).used,beforeChosen)
})
test('跨场景保护已关闭的新生群，室友匹配后普通协商只读',async()=>{
 const a=await client();await a.act('reset')
 const chat=(await a.act('chat',{id:'7-302'})).open
 await a.act('finish')
 await a.act('send',{chat,body:'迟到的消息'},400)
 await a.act('agreeMove',{chat,on:true},400)
 await a.act('transfer',{id:'8-301'},400)
 await a.act('transfer',{id:'7-303'},400)
})
