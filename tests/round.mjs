import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import {app} from '../server.mjs'
const codes={ZTBU:'mock-test-ZT',DEMO:'mock-test-Demo'}
delete process.env.DEEPSEEK_API_KEY
let srv,url
before(async()=>{
 srv=app({codes,request:async()=>({ok:false})})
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
const admin=async()=>{const a=await client();await a.act('adminLogin',{schoolId:'ZTBU',code:codes.ZTBU});return a}
const first={realName:'模拟甲乙',college:'演示学院甲',studentNo:'RND9001',name:'小满',likes:['篮球'],visible:true,sleep:'23:00',clean:'每周三次',study:['图书馆'],social:'喜欢安静'}

test('开始本轮和截止是管理员动作，访客与学生都触发不了',async()=>{
 const guest=await client()
 await guest.act('startRound',{minutes:5},403)
 await guest.act('finish',{},403)
 const s=await client()
 await s.act('onboard',first)
 await s.act('start')
 await s.act('startRound',{minutes:5},403)
 await s.act('finish',{},403)
})

test('开始本轮写入开始与截止时间，学生端可见，到点自动结算',async()=>{
 const z=await admin(),s=await client()
 await s.act('onboard',{...first,studentNo:'RND9002'})
 await s.act('start')
 assert.equal(Number(s.s.config.startAt)||0,0)
 await z.act('start')
 const before=Date.now()
 const {data}=await z.act('startRound',{minutes:1})
 assert(data.config.startAt>=before,'开始时间要落在点击之后')
 assert.equal(data.config.endAt-data.config.startAt,60000)
 assert.equal(data.closed,false)
 // 学生端拿到同一份状态：开始时间与截止点都在视图里，不是只写进管理端缓存。
 await s.act('start')
 assert.equal(s.s.config.startAt,data.config.startAt)
 assert.equal(s.s.config.endAt,data.config.endAt)
 // 到点后任意一次请求都应结算，不需要有人再点按钮。
 const real=Date.now
 try{
  Date.now=()=>real()+61000
  await s.act('sync',{v:-1})
  assert.equal(s.s.closed,true)
  assert.equal(s.s.config.startAt,data.config.startAt)
 }finally{Date.now=real}
})

test('不设时限时按手动截止，非法时长被拒绝',async()=>{
 const z=await admin()
 for(const bad of [7,-1,2.5,'5']){
  await z.act('start')
  await z.act('startRound',{minutes:bad},400)
 }
 await z.act('start')
 const {data}=await z.act('startRound',{minutes:0})
 assert(data.config.startAt>0,'选了不设时限也要记下开始时间')
 assert.equal(data.config.endAt,0)
 assert.equal(data.closed,false)
})

test('截止后开始新一轮：清空床位，保留名册、偏好与校闻',async()=>{
 const z=await admin(),s=await client()
 await z.act('start')
 const msg={title:'新一轮说明会',summary:'今晚同一时间重新开放选房'}
 await z.act('newsPublish',msg)
 await s.act('onboard',{...first,studentNo:'RND9003'})
 await s.act('start')
 const {roster}=await z.act('adminRoster',{})
 const people=roster.total
 await z.act('start')
 await s.act('join',{id:'7-301',agree:true})
 await z.act('start')
 await z.act('finish')
 assert.equal(z.s.closed,true)
 await z.act('start')
 const {data}=await z.act('startRound',{minutes:5})
 assert.equal(data.closed,false)
 assert(data.config.startAt>0)
 assert.equal(data.used,0,'新一轮不应残留任何已占床位')
 assert.equal(data.remaining,data.total)
 assert.equal(data.assignedB,0)
 // 名册与偏好不因重开而丢失，否则现场重来一次就得重新报名。
 const after=await z.act('adminRoster',{})
 assert.equal(after.roster.total,people)
 await s.act('start')
 assert.equal(s.s.me.name,first.name)
 assert.deepEqual(s.s.me.likes,['篮球'])
 assert.equal(s.s.me.sleep,'23:00')
 assert.equal(s.s.me.room,null)
 assert(s.s.news.some(n=>n.title===msg.title),'校闻应保留')
})
