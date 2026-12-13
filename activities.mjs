import {check,rank,roomPeople} from './engine.mjs'
const requireThat=(ok,msg)=>{if(!ok)throw Error(msg)}
const info=q=>({name:q.name,id:q.id})
export const games=['篮球','竞赛','跑步','阅读']
export const times=['周六下午','周日早上','工作日晚']
export const roles={篮球:['后卫','前锋','中锋','不限位置'],竞赛:['前端','后端','设计','答辩'],跑步:['慢跑','变速跑','陪跑'],阅读:['文学','科技','读书会']}
export function activityData(s,p){
 const peers=Object.values(s.people).filter(q=>p.id!==q.id&&q.school===p.school&&q.post).map(q=>{
  const room=s.rooms[q.room]
  return {...info(q),...q.post,building:room?.building||q.building,floor:room?.floor||0}
 })
 const invites=s.invites.filter(i=>i.from===p.id||i.to===p.id).map(i=>({...i,peer:info(s.people[i.from===p.id?i.to:i.from])}))
 const targets=s.closed&&p.room?rank(s,p).filter(x=>{
  const r=s.rooms[x.id]
  return !x.why&&r.ids.length&&x.id!==p.room
 }).map(q=>q.id):[]
 return {games,times,roles,peers,invites,targets}
}
export function activity(s,p,d){
 const a=d.action
 if(a==='postActivity'){
   if(d.on){
    requireThat(games.includes(d.game)&&times.includes(d.time)&&roles[d.game].includes(d.role),'请选择活动、时段和分工')
    p.post={game:d.game,time:d.time,role:d.role}
   }else p.post=null
   s.invites=s.invites.filter(i=>i.to!==p.id)
   return true
 }
 if(a==='meet'){
  const q=s.people[d.id]
  requireThat(q&&q!==p&&p.school===q.school&&q.post,'名片已失效')
  requireThat(!s.invites.some(i=>(i.to===p.id&&i.from===q.id||i.from===p.id&&i.to===q.id)&&i.game===q.post.game&&i.time===q.post.time),'已存在同一时段的邀约')
  s.invites.push({id:++s.seq,from:p.id,to:q.id,game:q.post.game,time:q.post.time,accepted:false})
  return true
 }
 if(a==='replyMeet'){
  const i=s.invites.find(i=>i.id===d.id)
  requireThat(i&&(i.to===p.id||i.from===p.id),'无权处理这条邀约')
  if(d.yes){requireThat(i.to===p.id,'仅收件人可以接受');i.accepted=true}
  else s.invites=s.invites.filter(x=>x!==i)
  return true
 }
 if(a==='transfer'){
  const r=s.rooms[d.id]
  requireThat(s.closed&&p.room&&r&&p.room!==r.id&&r.ids.length&&!check(p,r,roomPeople(s,r)),'该床位暂不满足换寝条件')
  let c=s.chats.find(c=>c.move&&c.room===r.id&&c.applicant===p.id)
  if(!c){
   c={id:'transfer-'+(++s.seq),move:true,room:r.id,applicant:p.id,members:[...r.ids],grants:[],request:true,consent:[],draft:false,messages:[{author:p.id,body:'你好，我有换寝意向，想先了解一下你们的作息。',time:Date.now()}]}
   s.chats.push(c)
  }
  d.open=c.id
  return true
 }
 if(a==='agreeMove'||a==='draftMove'){
  const c=s.chats.find(c=>c.id===d.chat&&c.move)
  requireThat(s.closed&&c,'换寝协商不存在')
  if(a==='agreeMove'){
   requireThat(c.members.includes(p.id),'仅目标寝室成员可以表达意向')
   c.consent=d.on?[...new Set([...c.consent,p.id])]:c.consent.filter(x=>x!==p.id)
   if(!d.on)c.draft=false
  }else{
   requireThat(p.id===c.applicant&&c.grants.length&&c.members.every(id=>c.consent.includes(id)),'请先取得查看授权和在寝成员的换寝意向')
   requireThat(!check(p,s.rooms[c.room],roomPeople(s,s.rooms[c.room])),'目标房间已变化')
   c.draft=true
  }
  return true
 }
 // 换寝落地：协商完成（全员同意并授权查看）后由申请人确认搬入；目标床位必须为空。
 if(a==='moveIn'){
  const c=s.chats.find(c=>c.id===d.chat&&c.move)
  requireThat(s.closed&&c,'换寝协商不存在')
  requireThat(p.id===c.applicant,'只有申请人可以确认换寝')
  requireThat(!c.moved,'换寝已完成')
  requireThat(c.draft&&c.grants.length&&c.members.every(id=>c.consent.includes(id)),'请先完成协商并生成申请草稿')
  const r=s.rooms[c.room]
  requireThat(r&&r.ids.length<r.cap,'目标床位已被占用，换寝未生效')
  requireThat(!check(p,r,roomPeople(s,r)),'目标房间已变化')
  const old=s.rooms[p.room]
  if(old){
   old.ids=old.ids.filter(id=>id!==p.id)
   for(const t of s.chats)if(t.room===old.id){
    t.members=t.members.filter(id=>id!==p.id);t.grants=t.grants.filter(id=>id!==p.id)
   }
  }
  p.room=r.id;p.mode='A';p.listed=false;r.ids.push(p.id)
  c.moved=true;c.draft=false
  for(const t of s.chats)if(t!==c&&t.move&&t.applicant===p.id)t.move=false
  return true
 }
 return false
}
