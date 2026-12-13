import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import {app} from '../server.mjs'
const codes={ZTBU:'mock-test-ZT',DEMO:'mock-test-Demo'}
delete process.env.DEEPSEEK_API_KEY
let srv,url,requests=[]
before(async()=>{
 srv=app({codes,request:async(u,opts)=>{
   requests.push(JSON.parse(opts.body))
   return {ok:true,json:async()=>({choices:[{message:{content:'作息接近，大家可以约定一个安静的时间。'}}]})}
 }})
 await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve))
 url='http://127.0.0.1:'+srv.address().port
})
after(()=>srv.close())
async function api(d,token='',status=200){
 const r=await fetch(url+'/api',{method:'POST',headers:{'content-type':'application/json','x-session':token},body:JSON.stringify(d)})
 const j=await r.json()
 assert.equal(r.status,status,d.action+' '+j.error)
 return j
}
async function client(){
 let j=await api({action:'start'})
 return {get s(){return j.data},get token(){return j.token},async act(action,d={},status=200){
  const res=await api({v:j.data.version,actor:j.data.me?.id,...d,action},j.token,status)
  if(res.data)j=res
  return res
 }}
}
const admin=async(schoolId='ZTBU')=>{const a=await client();await a.act('adminLogin',{schoolId,code:codes[schoolId]});return a}
const first={realName:'模拟甲乙',college:'演示学院甲',studentNo:'QYU9001',name:'小满',likes:['篮球'],visible:true}
const second={realName:'模拟丙丁',college:'演示学院乙',studentNo:'QYU9002',name:'青梅'}
test('访客只有学校与填写选项，不能切换他人、重置、发校闻或查名册',async()=>{
 const a=await client()
 assert(a.s.needsOnboarding);assert(!a.s.me&&!a.s.actors&&!a.s.rooms)
 for(const action of ['actor','setup','finish','settings','startRound','reset','adminRoster','newsPublish','save','capacity'])await a.act(action,{role:'admin'},403)
 await a.act('adminLogin',{schoolId:'DEMO',code:codes.ZTBU},403)
})
test('两校独立配置，自习室成对共享，八栋床位统计正确',async()=>{
 const z=await admin(),d=await admin('DEMO')
 assert.deepEqual([z.s.beds,z.s.roomCount,z.s.studyCount,z.s.pools.length],[10080,1680,24,8])
 assert.deepEqual([d.s.beds,d.s.roomCount,d.s.studyCount],[256,64,4])
 assert(z.s.pools.every(p=>p.beds===1260&&p.studies===3))
 await z.act('capacity',{building:1,cap:4});assert.equal(z.s.beds,9660)
 await z.act('capacity',{building:1,cap:6});assert.equal(z.s.beds,10080)
 await d.act('start');assert.equal(d.s.beds,256)
})
test('建档角色与楼栋由服务端决定，真实资料独立，拒绝重号与昵称泄漏',async()=>{
 const a=await client()
 await a.act('onboard',{...first,name:first.realName},400)
 await a.act('onboard',{...first,role:'admin',building:3,sex:'男',room:'7-301'})
 assert.equal(a.s.role,'student');assert.equal(a.s.me.building,7);assert.equal(a.s.me.room,null)
 assert.equal(a.s.identity.studentNo,first.studentNo);assert(!a.s.me.realName)
 assert(a.s.rooms.find(r=>r.id==='7-335'));assert(!a.s.rooms.find(r=>r.id==='7-336'))
 assert.deepEqual(a.s.studyRooms.find(r=>r.id==='7-S2').serves,[3,4])
 await a.act('join',{id:'7-S2',agree:true},400)
 await a.act('join',{id:'7-335',agree:true})
 await a.act('save',{...a.s.me,intro:first.college},400)
 await a.act('adminRoster',{},403);await a.act('actor',{id:'lin'},403);await a.act('finish',{},403)
 const b=await client();await b.act('onboard',first,409);await b.act('onboard',second)
 const chat=(await b.act('chat',{id:'7-335',ask:true})).open
 await a.act('start');await a.act('permit',{chat,on:true});await b.act('start')
 assert(b.s.rooms.find(r=>r.id==='7-335').occupants.some(x=>x.name===first.name))
 for(const x of [first.realName,first.college,first.studentNo])assert(!JSON.stringify(b.s).includes(x))
 const z=await admin(),d=await admin('DEMO')
 assert.equal((await z.act('adminRoster',{query:first.studentNo})).roster.rows[0].realName,first.realName)
 assert.equal((await d.act('adminRoster',{query:first.studentNo})).roster.total,0)
 assert(!z.s.chats&&!z.s.actors&&!z.s.identity)
})
test('切校轮换令牌，旧令牌和伪造 schoolId 无效，回原校恢复身份',async()=>{
 const a=await client();await a.act('onboard',{...first,studentNo:'ABC-777'})
 const before=a.token,who=a.s.me.id
 await a.act('switchSchool',{schoolId:'DEMO'});assert(!a.s.me)
 await api({action:'sync'},before,401)
 await a.act('onboard',first);assert.notEqual(a.s.me.id,who)
 assert.equal(a.s.rooms.find(r=>r.id==='1-301').cap,4)
 await a.act('list',{schoolId:'ZTBU',on:true},403)
 await a.act('switchSchool',{schoolId:'ZTBU'});assert.equal(a.s.me.id,who)
 const z=await admin();await z.act('switchSchool',{schoolId:'DEMO'})
 assert.equal(z.s.role,'guest');await z.act('adminRoster',{},403)
})
test('校闻仅在本校展示，学生不能发布，恶意地址被拒绝',async()=>{
 const z=await admin(),d=await admin('DEMO'),a=await client()
 await a.act('onboard',{...first,studentNo:'NEWS1'});await z.act('start')
 const msg={title:'模拟测试公告',summary:'本轮住宿讲解会'}
 await z.act('newsPublish',{...msg,sourceUrl:'javascript:void(0)'},400)
 await z.act('newsPublish',msg);await a.act('start')
 assert.equal(a.s.news[0].title,msg.title);await d.act('start');assert(d.s.news.every(n=>n.school==='DEMO'&&n.title!==msg.title))
 await a.act('newsPublish',msg,403)
})
test('同好私聊按当前学生和学校读取，隐身后兴趣及交集不可见',async()=>{
 const a=await client(), b=await client(), other=await client()
 assert.equal(a.s.onboarded,false)
 assert.equal(a.s.myPrivate,null)
 const {name:nickname,...details}=first
 await a.act('onboard',{...details,nickname,studentNo:'SOC1'})
 assert.equal(a.s.myPrivate.studentNo,'SOC1')
 assert.equal(a.s.onboarded,true)
 await b.act('onboard',{...first,studentNo:'SOC2',name:'小雪'})
 await other.act('onboard',{...second,studentNo:'SOC3',likes:['篮球']})
 await a.act('start')
 const peerId=b.s.me.id
 const {open:threadId}=await a.act('dmOpen',{peerId})
 await a.act('dmSend',{threadId,body:'明天打球吗'})
 await b.act('socialThread',{threadId})
 assert.equal(b.s.social.thread.messages[0].body,'明天打球吗')
 await other.act('socialThread',{threadId},403)
 assert.deepEqual(b.s.social.cards.find(x=>x.id===other.s.me.id).likes,[])
 await b.act('dmOpen',{peerId:other.s.me.id},400)
 await b.act('switchSchool',{schoolId:'DEMO'})
 await b.act('onboard',{...first,studentNo:'SOC2'})
 assert.deepEqual(b.s.social.threads,[])
 assert(!JSON.stringify(b.s).includes('明天打球吗'))
 await b.act('socialThread',{threadId},403)
 await b.act('switchSchool',{schoolId:'ZTBU'})
 assert.equal(b.s.me.id,peerId)
 assert.equal(b.s.social.thread,undefined)
 await b.act('socialThread',{threadId})
 assert.equal(b.s.social.thread.messages.length,1)
})
test('跨校互不锁定，两人争最后一床只有一次成功，旧版本更新被拒',async()=>{
 // Fill 301 to one free bed against the integrated campus fixture.
 for(let i=0;i<2;i++){
  const resident=await client()
  await resident.act('onboard',{...first,studentNo:'FILL'+i})
  await resident.act('join',{id:'7-301',agree:true})
 }
 const a=await client(),b=await client()
 await a.act('onboard',{...first,studentNo:'RACE1'})
 await b.act('onboard',{...second,studentNo:'RACE2'})
 await a.act('start')
 const z=await admin(),d=await admin('DEMO')
 await z.act('capacity',{building:7,cap:4},409);assert.equal(z.s.beds,10080)
 await a.act('join',{id:'7-301',agree:true})
 await b.act('join',{id:'7-301',agree:true},409);await b.act('start')
 await b.act('join',{id:'7-301',agree:true},400)
 assert.equal(b.s.rooms.find(r=>r.id==='7-301').used,6)
 await z.act('finish',{},409);await z.act('start')
 await z.act('finish');assert(z.s.closed)
 await d.act('start');assert(!d.s.closed)
 await a.act('start');assert.equal(a.s.me.room,'7-301')
 const before=JSON.stringify(a.s.rooms.find(r=>r.self))
 try{
  process.env.DEEPSEEK_API_KEY='FAKE_TEST_ONLY'
  const answer=await a.act('explain')
  assert(answer.source.includes('DeepSeek'));assert.equal(requests.length,1)
  for(const x of [first.realName,first.college,first.studentNo,first.name,'RACE1'])assert(!JSON.stringify(requests).includes(x))
  await a.act('start');assert.equal(JSON.stringify(a.s.rooms.find(r=>r.self)),before)
 }finally{delete process.env.DEEPSEEK_API_KEY}
})
test('前端静态白名单不暴露服务端文件或会话设置',async()=>{
 for(const path of ['schools.mjs','school-api.mjs','admin.mjs','tests/admin.mjs','.env','server.mjs']){
  assert.equal((await fetch(url+'/'+path)).status,404)
 }
})
