import {randomUUID} from 'node:crypto'
import {campusState,SCHOOLS,fields,habits,interests} from './engine.mjs'
import {seedSocial} from './social.mjs'

export const schools=Object.values(SCHOOLS)
export function checkInput(ok,msg,status=400){
 if(!ok)throw Object.assign(Error(msg),{status})
}
export function clean(value,max=40){
 checkInput(typeof value==='string'&&value.trim().length>0&&value.trim().length<=max&&!/[<>\u0000-\u001f]/u.test(value),'请检查必填内容和长度')
 return value.trim()
}
// Adapter for the existing engine. State boundaries are per school, including the clock.
export function createSchool(config){
 const s=seedSocial(campusState(config.schoolId))
 s.news=s.news.filter(item=>item.school===config.schoolId)
 s.config.caps=Object.fromEntries(config.buildings.map(b=>[b,config.cap]))
 return {state:s,version:1,identities:new Map(),serials:new Set()}
}
export function register(campus,d,profile){
 const s=campus.state
 checkInput(!s.closed,'选房已截止，本轮不能新增学生',409)
 const identity={realName:clean(d.realName,20),college:clean(d.college,30),studentNo:clean(d.studentNo,24).toUpperCase()}
 checkInput(/^[A-Z0-9_-]{3,24}$/.test(identity.studentNo),'学号请填 3 到 24 位字母、数字、下划线或连字符')
 checkInput(!campus.serials.has(identity.studentNo),'该学号本轮已建档，请使用原会话',409)
 const name=clean(d.nickname??d.name,12)
 checkInput(!name.includes(identity.realName)&&!name.toUpperCase().includes(identity.studentNo),'请用不含姓名及学号的昵称')
 // Building and sex group come from the mock intake group, never the request body.
 const sample=s.people.lin
 const p={id:randomUUID(),name,school:s.config.schoolId,sex:sample.sex,building:sample.building,mode:'A',room:null,pet:0,listed:false,shared:[]}
 profile(p,{sleep:'23:00',clean:'每周三次',study:'图书馆',social:'喜欢安静',likes:[],does:[],mind:[],avoid:[],intro:'',...d,visible:d.visible===true})
 checkBio(p,identity)
 if(!Object.values(s.rooms).some(r=>r.building===p.building&&r.sex===p.sex&&r.ids.length<r.cap))p.mode='B'
 s.people[p.id]=p
 campus.identities.set(p.id,identity)
 campus.serials.add(identity.studentNo)
 campus.version++
 return p.id
}
export function checkBio(p,identity){
 if(!identity)return
 for(const v of [identity.realName,identity.studentNo,identity.college]){
  checkInput(![p.name,p.intro].some(value=>value.toUpperCase().includes(v.toUpperCase())),'昵称或公开介绍中包含身份信息')
 }
}
export function overview(s){
 const all=Object.values(s.people),rooms=Object.values(s.rooms)
 const pools=s.config.buildings.map(building=>{
  const list=rooms.filter(r=>r.building===building)
  const beds=list.reduce((a,r)=>a+r.cap,0),used=list.reduce((a,r)=>a+r.ids.length,0)
  const need=all.filter(p=>p.building===building&&!p.room).length
  return {building,beds,used,need,rooms:list.length,partial:list.filter(r=>r.ids.length&&r.ids.length<r.cap).length,
    studies:s.studyRooms.filter(r=>r.building===building).length,shortfall:Math.max(0,need+used-beds)}
 })
 return {pools,total:all.length,remaining:all.filter(p=>!p.room).length,
  assignedB:all.filter(p=>p.room&&p.mode==='B').length,roomCount:rooms.length,studyCount:s.studyRooms.length,
  beds:pools.reduce((n,x)=>n+x.beds,0),used:pools.reduce((n,x)=>n+x.used,0)}
}
export function roster(campus,d){
 const {state:s,identities}=campus
 const keyword=String(d.query??'').trim().slice(0,60).toLowerCase()
 const list=Object.values(s.people).map(p=>({id:p.id,name:p.name,building:p.building,room:p.room,mode:p.mode,
  simulated:!identities.has(p.id),...identities.get(p.id)})).filter(p=>[p.realName,p.name,p.college,p.studentNo,p.room].some(x=>x?.toLowerCase().includes(keyword)))
 list.sort((a,b)=>Number(a.simulated)-Number(b.simulated))
 const page=Math.min(Math.max(1,Number.isSafeInteger(d.page)?d.page:1),Math.max(1,Math.ceil(list.length/10)))
 return {page,total:list.length,rows:list.slice(10*(page-1),10*page)}
}
export function baseView(campus,role){
 const {state:s,version}=campus
 return {version,role,schoolId:s.config.schoolId,schools:schools.map(({schoolId,schoolName,campusName})=>({schoolId,schoolName,campusName})),
   config:s.config,closed:s.closed,news:role==='guest'?[]:s.news,onboarded:role==='student',myPrivate:null,needsOnboarding:role==='guest',fields,habits,interests}
}
export function publish(s,d){
 let sourceUrl=''
 if(d.sourceUrl){
  const url=URL.parse?URL.parse(String(d.sourceUrl)):safeUrl(d.sourceUrl)
  checkInput(url&&url.protocol==='https:'&&!url.username&&!url.password&&url.href.length<=500,'来源需为有效 HTTPS 链接')
  sourceUrl=url.href
 }
 s.news.unshift({id:randomUUID(),school:s.config.schoolId,source:'校方公告',title:clean(d.title,60),summary:clean(d.summary,500),sourceUrl,publishedAt:new Date().toISOString()})
}
function safeUrl(value){try{return new URL(value)}catch{return null}}
export function setCapacity(s,d){
 checkInput(!s.closed,'本轮已截止')
 checkInput(s.config.buildings.includes(d.building)&&[4,6].includes(d.cap),'请检查楼号和容量')
 const rooms=Object.values(s.rooms).filter(r=>r.building===d.building)
 checkInput(rooms.every(r=>r.ids.length<=d.cap),'有寝室已超过目标容量，保留原床位',409)
 for(const r of rooms)r.cap=d.cap
 s.config.caps[d.building]=d.cap
}
