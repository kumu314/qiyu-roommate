// 入住后换床（bed 动作）验收：只改本人床号，不换房、不释放房位。
// 运行：node --test tests/bed.mjs
import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {app} from '../server.mjs'

const codes={ZTBU:'mock-test-ZT',DEMO:'mock-test-Demo'}
delete process.env.DEEPSEEK_API_KEY
let srv,url
before(async()=>{
 srv=app({codes,request:async()=>({ok:false,status:0})})
 await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve))
 url='http://127.0.0.1:'+srv.address().port
})
after(()=>srv.close())
async function raw(d,token=''){
 const r=await fetch(url+'/api',{method:'POST',headers:{'content-type':'application/json','x-session':token},body:JSON.stringify(d)})
 return {code:r.status,j:await r.json()}
}
async function api(d,token='',status=200){
 const {code,j}=await raw(d,token)
 assert.equal(code,status,d.action+' '+j.error)
 return j
}
async function client(){
 let j=await api({action:'start'})
 const c={
  get s(){return j.data},get token(){return j.token},
  /* 多次操作会推进全局版本号，换个体操作前先取最新快照，避免 409。 */
  async sync(){j=await api({action:'start'},j.token)},
  async act(action,d={},status=200){
   const body={v:j.data.version,actor:j.data.me?.id,...d,action}
   let r=await raw(body,j.token)
   if(r.code===409){await c.sync();r=await raw({...body,v:j.data.version,actor:j.data.me?.id},j.token)}
   assert.equal(r.code,status,action+' '+(r.j.error||''))
   if(r.j.data)j=r.j
   return r.j
  }
 }
 return c
}
let seq=0
async function student(){
 const a=await client(),n=++seq
 await a.act('onboard',{nickname:'换床'+n,realName:'测试'+n,college:'信息工程学院',studentNo:'BED'+Date.now()+n,study:['图书馆'],likes:['跑步'],visible:true})
 return a
}
const freeRoom=a=>{
 const me=a.s.me
 return a.s.rooms.find(r=>r.building===me.building&&!r.why&&r.used<r.cap&&r.cap>=3)
}

test('未入住不能换床',async()=>{
 const a=await student(),r=freeRoom(a)
 // 未 join 时对任意寝室换床都应被拒（不只报“房间不存在”）。
 await a.act('bed',{id:r.id,bed:1},400)
})

test('入住后换到空床：床号变更，房内已占床数不变',async()=>{
 const a=await student(),r=freeRoom(a)
 await a.act('join',{id:r.id,agree:true})
 const room=()=>a.s.rooms.find(x=>x.id===r.id)
 const old=a.s.me.bed
 assert.ok(Number.isInteger(old),'选房后应有床号')
 const used=room().beds.filter(b=>b.taken).length
 const target=room().beds.find(b=>!b.taken)
 assert.ok(target,'房间应有空床')
 await a.act('bed',{id:r.id,bed:target.n})
 assert.equal(a.s.me.bed,target.n,'床号应更新')
 assert.equal(room().beds.filter(b=>b.taken).length,used,'换床不改变入住人数')
 assert.equal(room().beds.find(b=>b.n===target.n).mine,true,'目标床应标记为本人')
 assert.equal(a.s.me.room,r.id,'换床不换房')
 assert.deepEqual(a.s.rooms.filter(x=>x.beds.some(b=>b.mine)).map(x=>x.id),[r.id],
   '其他房间的同号床位不属于本人')
})

test('目标床被占时拒绝，并保持原床号',async()=>{
 const a=await student(),b=await student(),r=freeRoom(a)
 await a.act('join',{id:r.id,agree:true})
 await b.act('join',{id:r.id,agree:true})
 const before=a.s.me.bed
 const taken=a.s.rooms.find(x=>x.id===r.id).beds.find(x=>x.taken&&!x.mine)
 assert.ok(taken,'应存在他人占用的床位')
 await a.act('bed',{id:r.id,bed:taken.n},400)
 assert.equal(a.s.me.bed,before,'失败后原床号不变')
})

test('不能替别的房间换床',async()=>{
 const a=await student(),r=freeRoom(a)
 await a.act('join',{id:r.id,agree:true})
 const other=a.s.rooms.find(x=>x.id!==r.id&&x.building===a.s.me.building&&x.used<x.cap)
 await a.act('bed',{id:other.id,bed:1},400)
})

test('截止后床位锁定，不能再换',async()=>{
 const a=await student(),r=freeRoom(a)
 await a.act('join',{id:r.id,agree:true})
 const admin=await client()
 await admin.act('adminLogin',{schoolId:'ZTBU',code:codes.ZTBU})
 await admin.act('finish',{})
 const target=a.s.rooms.find(x=>x.id===r.id).beds.find(b=>!b.taken)
 if(target)await a.act('bed',{id:r.id,bed:target.n},400)
})

test('前端：本人寝室可点空床换床，房型图标注“我的床”',()=>{
 const dir=dirname(fileURLToPath(import.meta.url))
 const ui=readFileSync(join(dir,'..','ui.js'),'utf8')
 const view=readFileSync(join(dir,'..','room-view.js'),'utf8')
 assert.match(ui,/if\(rr\.self\)\{[\s\S]{0,160}run\('bed',\{id:rid,bed:n\}/,'本人寝室点空床应直接提交 bed')
 assert.match(ui,/swap:r\.self/,'房型图应标记换床场景')
 assert.match(view,/mine \? '我的床'/,'应标注我的床位')
 assert.match(view,/点任意空床即可换到该床/,'换床场景应有说明文案')
})
