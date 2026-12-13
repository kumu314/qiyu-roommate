import {randomUUID,randomBytes,timingSafeEqual} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import {schools,createSchool,register,checkBio,baseView,checkInput,overview,roster,publish,setCapacity} from './schools.mjs'
import {plan,validate,summary,roomPeople} from './engine.mjs'

const adminOps=['adminRoster','settings','capacity','finish','startRound','newsPublish']
const studentOps=new Set(['explain','agent','save','unshare','share','pet','list','mode','join','bed','chat','send','permit','ask','postActivity','meet','replyMeet','transfer','agreeMove','draftMove','dmOpen','dmSend','socialThread'])
const deny=()=>checkInput(false,'当前身份无此权限',403)
const equal=(a,b)=>{
 const left=Buffer.from(String(a??'')),right=Buffer.from(b)
 return left.length===right.length&&timingSafeEqual(left,right)
}
export const FIXED_ADMIN_CODE='123456'
export function newCodes(){
 // 现场演示默认固定口令，便于口头传达与反复重启；显式配置优先。
 // 公网模式（BIND/QIYU_PUBLIC）下没配固定口令就随机，避免把演示口令带上公网。
 const fixed=process.env.QIYU_ADMIN_CODE||process.env.ADMIN_CODE
 const pub=!!(process.env.QIYU_PUBLIC||(process.env.BIND&&!['127.0.0.1','localhost'].includes(process.env.BIND)))
 const code=fixed||(pub||process.env.QIYU_RANDOM_ADMIN==='1'?randomBytes(6).toString('hex'):FIXED_ADMIN_CODE)
 return Object.fromEntries(schools.map(c=>[c.schoolId,code]))
}
export function localOptions(argv=process.argv){
 if(argv.includes('--demo')){console.log('独立演示模式 · 仅限虚构身份，未启用校管接口');return {demo:true}}
 const codes=newCodes()
 // 公网部署可用 QIYU_ADMIN_CODES 按学校顺序逐校固定（逗号分隔，每项 >= 8 位）。
 const pub=!!(process.env.QIYU_PUBLIC||(process.env.BIND&&!['127.0.0.1','localhost'].includes(process.env.BIND)))
 if(pub&&process.env.QIYU_ADMIN_CODES){
   const arr=process.env.QIYU_ADMIN_CODES.split(',').map(s=>s.trim()).filter(Boolean)
   schools.forEach((c,i)=>{if(arr[i]&&arr[i].length>=8)codes[c.schoolId]=arr[i]})
 }
 console.log('管理端路径 /admin · '+(pub?'公网模式，请妥善保管以下管理口令':'仅限本机，口令固定（演示用），可改 QIYU_ADMIN_CODE'))
 for(const c of schools) console.log(c.schoolName+'  '+codes[c.schoolId])
 // 同屏写一份到工作目录，便于启动窗口被关闭/切走后仍能查；该文件已被 git 忽略。
 try{writeFileSync(new URL('./.admin-codes.txt',import.meta.url),'# 管理员口令（演示固定值，可用 QIYU_ADMIN_CODE 覆盖）· 请勿提交或分享\n'+schools.map(c=>c.schoolName+'  '+codes[c.schoolId]).join('\n')+'\n')}catch{}
 return {codes}
}
export function schoolAPI({codes=newCodes(),profile,apply,view,explain,runAgent,matchAnswer,request}){
 const campuses=new Map(schools.map(c=>[c.schoolId,createSchool(c)]))
 const sessions=new Map(),running=new Set()
 function rotate(session,old){
  if(old)sessions.delete(old)
  const token=randomUUID();sessions.set(token,session)
  if(sessions.size>512)sessions.delete(sessions.keys().next().value)
  return token
 }
 function tick(c){
  if(!c.state.closed&&c.state.config.endAt&&Date.now()>=c.state.config.endAt){
   c.state=plan(c.state);c.version++
  }
 }
 return async function handle(token,d){
  const a=d.action
  let session=sessions.get(token)
  if(!session){
   checkInput(a==='start','会话已过期，请重新打开',401)
   session={schoolId:schools[0].schoolId,studentIds:new Map(),admin:false}
   token=rotate(session)
  }
  if(a==='logout'){sessions.delete(token);return {loggedOut:true}}
  if(a==='switchSchool'||a==='adminLogin'){
   checkInput(campuses.has(d.schoolId),'学校不存在')
   if(a==='adminLogin'){
    checkInput(!session.studentIds.size,'请另开管理端会话',403)
    // 口令是十六进制随机串：容忍复制粘贴带出的空白与大小写，只对内容做恒定时间比较。
    const typed=String(d.code??'').replace(/\s+/g,'').toLowerCase()
    const expect=String(codes[d.schoolId]??'').toLowerCase()
    checkInput(expect.length>=6&&typed.length>=6&&equal(typed,expect),'管理员口令不正确',403)
   }
   session.threadId=undefined;session.schoolId=d.schoolId;session.admin=a==='adminLogin'
   token=rotate(session,token)
  }
  const id=session.schoolId,c=campuses.get(id)
  tick(c)
  const state=c.state
  if(d.schoolId!==undefined&&d.schoolId!==id)deny()
  let who=session.studentIds.get(id)
  let role=session.admin?'admin':who?'student':'guest'
  if(a==='sync'&&d.v===c.version&&(role!=='student'||d.actor===who))return {same:true}
  if(!['start','switchSchool','adminLogin','sync'].includes(a)){
   if(a==='adminRoster'){
    if(!session.admin)deny()
    return {roster:roster(c,d),version:c.version}
   }
   if(a==='onboard'){
    if(role!=='guest'||d.actor!=null)deny()
   }else if(adminOps.includes(a)){if(!session.admin)deny()}
   else if(role!=='student'||!studentOps.has(a)||d.actor!==who)deny()
   // Registration appends a unique record. Other students registering cannot invalidate it.
   if(a!=='onboard'&&a!=='socialThread')checkInput(d.v===c.version,'数据已更新，请刷新后重新确认',409)
   if(a==='onboard'){
    who=register(c,d,profile)
    session.studentIds.set(id,who);token=rotate(session,token);role='student'
   }else if(a==='socialThread'){
    const thread=state.dms?.find(t=>t.id===d.threadId)
    if(!thread?.pair.includes(who)||thread.school!==id)deny()
    session.threadId=thread.id
   }else if(a==='explain'){
    const p=state.people[who]
    checkInput(p.room&&state.closed,'请先完成分配')
    checkInput(!running.has(who),'正在生成')
    running.add(who)
    try{
     const result=await explain(summary(roomPeople(state,state.rooms[p.room])).facts,request)
     checkInput(sessions.get(token)===session&&c.version===d.v&&session.schoolId===id,'本轮已变更',409)
     return result
    }finally{running.delete(who)}
   }else if(a==='agent'){
    checkInput(!running.has(who),'正在生成')
    running.add(who)
    try{
     const result=d.scene==='match'?await matchAnswer(state,state.people[who],d,request):await runAgent(d,request)
     checkInput(sessions.get(token)===session&&c.version===d.v&&session.schoolId===id,'本轮已变更',409)
     return result
    }finally{running.delete(who)}
   }else{
    let next=structuredClone(state)
    const p=next.people[who]
    if(a==='capacity')setCapacity(next,d)
    else if(a==='newsPublish')publish(next,d)
    else{
     if(a==='save')checkInput(typeof d.visible==='boolean'||d.visible===undefined||d.visible==='on','公开选项无效')
     next=apply(next,p,a,d)
     if(a==='dmOpen'||a==='dmSend')session.threadId=d.open
     if(a==='save')checkBio(p,c.identities.get(who))
    }
    if(!next.closed){
     const free=new Set(Object.values(next.rooms).filter(r=>r.ids.length<r.cap).map(r=>r.building+'/'+r.sex))
     for(const person of Object.values(next.people)){
      if(!person.room&&person.mode==='A'&&!free.has(person.building+'/'+person.sex))person.mode='B'
     }
    }
    validate(next);c.state=next;c.version++
   }
  }
  const data=baseView(c,role)
  if(role==='admin'){
   Object.assign(data,overview(c.state),{registered:c.identities.size})
  }else if(role==='student'){
   const p=c.state.people[who]
   const visible=view(c.state,p,c.version,!!process.env.DEEPSEEK_API_KEY,false,session.threadId)
   Object.assign(data,visible,{myPrivate:c.identities.get(who),identity:c.identities.get(who),studyRooms:c.state.studyRooms})
  }
  return {token,open:['chat','transfer','dmOpen'].includes(a)?d.open:undefined,data}
 }
}
