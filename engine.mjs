// Deterministic allocator: code is authoritative. All rooms and people are fictional.
import {buildRooms,schoolConfig,v5Config} from './housing.mjs'
export {SCHOOLS,schoolConfig} from './housing.mjs'
export const habits=['夜间语音','烟味','宠物','常带访客','早起闹钟']
export const interests=['篮球','游戏','阅读','跑步','摄影','音乐','电影','竞赛','旅行','绘画']
// study 为多选字段：存数组，至少一项。老数据可能是单个字符串，studies() 统一归一。
export const fields={sleep:['22:30','23:00','23:30','00:00','00:30','01:00'],clean:['每天','每周三次','每周一次'],study:['图书馆','宿舍','自习室'],social:['喜欢安静','随和','喜欢热闹'],air:['怕冷','适中','怕热']}
export const multiFields=['study']
// 归一：数组按合法值过滤去重；单值包成一项；缺失返回空数组。
export const studies=p=>{
 const raw=Array.isArray(p?.study)?p.study:(p?.study==null?[]:[p.study])
 return [...new Set(raw.filter(x=>fields.study.includes(x)))]
}
// 有任意一个共同学习地点即认为合拍（多选语义）；两边都缺时按不同处理，避免虚高。
export const shareStudy=(a,b)=>{
 const A=studies(a),B=studies(b)
 return A.length>0&&B.length>0&&A.some(x=>B.includes(x))
}
// 权重合计 100：作息 32 / 卫生 24 / 空调 12 / 学习 12 / 社交 10 / 兴趣 10；介意项每处 -12。
export const weights={sleep:32,clean:24,study:12,social:10,interest:10,air:12,mind:-12}
// 房间分：最弱一对占 55%，整体平均占 45%；可由 config.roomAgg 覆盖。
export const roomAgg={min:0.55,mean:0.45}
const NAMES='安宁 沐沐 柳青 林溪 程程 初夏 知秋 可心 明月 佳一 阿青 亦然 晴晴 思齐 星星 芷晴 嘉嘉 可可 子墨 夏天 一诺 依依 云舒 雨桐 小荷 清禾 晨光 妙妙'.split(' ')
export function conflict(a,b){
  return a.avoid.some(x=>b.does.includes(x))||b.avoid.some(x=>a.does.includes(x))
}
// 缺 air 的老数据按“适中”处理；idx 用 Math.max(0,...) 兜底，避免 indexOf=-1 造成档差放大。
const idx=(k,v)=>Math.max(0,fields[k].indexOf(v))
const airOf=p=>idx('air',p.air==null?'适中':p.air)
export function pair(a,b){
  const d=k=>Math.abs(idx(k,a[k])-idx(k,b[k]))
  const soft=a.mind.filter(x=>b.does.includes(x)).length+b.mind.filter(x=>a.does.includes(x)).length
  const same=a.likes.filter(x=>b.likes.includes(x))
  // 顺序固定 7 项：作息/卫生/学习/社交/兴趣/空调/介意项，前端标签按索引依赖。
  const scores=[
    Math.max(0,weights.sleep-7*d('sleep')),
    Math.max(0,weights.clean-9*d('clean')),
    a.study===b.study||shareStudy(a,b)?weights.study:weights.study/2,
    Math.max(0,weights.social-4*d('social')),
    Math.min(weights.interest,same.length*5),
    Math.max(0,weights.air-5*Math.abs(airOf(a)-airOf(b))),
    weights.mind*soft,
  ]
  return {score:Math.max(0,Math.min(100,scores.reduce((x,y)=>x+y,0))),scores}
}
// 最弱的一对：min 是分数，who 是原始成员对象（只在内部用，不外泄）。
function weakest(group){
  let min=Infinity,who=null
  for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++){
    const s=pair(group[i],group[j]).score
    if(s<min){min=s;who=[group[i],group[j]]}
  }
  return {min,who}
}
// 房间分 = 0.55 × 最弱一对 + 0.45 × 平均；weak 只输出 id/name。
export function roomStats(group){
  if(group.length<2)return {score:null,min:null,mean:null,count:0,weak:null}
  let sum=0,count=0
  for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++){
    sum+=pair(group[i],group[j]).score;count++
  }
  const mean=sum/count
  const {min,who}=weakest(group)
  return {score:Math.round(roomAgg.min*min+roomAgg.mean*mean),min,mean:Math.round(mean*10)/10,count,
    weak:who.map(p=>({id:p.id,name:p.name}))}
}
// gaps 只描述可公开偏好差异，绝不引用 does/avoid/mind，最多 3 条。
export function gapsOf(group){
  const {who}=weakest(group)
  if(!who)return []
  const [a,b]=who
  const d=k=>Math.abs(idx(k,a[k])-idx(k,b[k]))
  const out=[]
  if(d('sleep')>=2)out.push('作息差 '+d('sleep')+' 档（'+a.sleep+' / '+b.sleep+'）')
  if(d('air')>=1)out.push('空调偏好'+(d('air')===2?'相反':'不同')+'（'+(a.air||'适中')+' / '+(b.air||'适中')+'）')
  if(d('clean')>=1)out.push('卫生频率不同（'+a.clean+' / '+b.clean+'）')
  if(!(a.study===b.study||shareStudy(a,b)))out.push('学习地点不同（'+(studies(a).join('、')||'未填')+' / '+(studies(b).join('、')||'未填')+'）')
  return out.slice(0,3)
}
export function summary(group){
  if(group.length<2)return {score:null,min:null,mean:null,weak:null,gaps:[],facts:['暂时没有其他室友，等待新成员加入'],scores:[]}
  if(group.some(p=>p.visible===false))return {score:null,min:null,mean:null,weak:null,gaps:[],scores:[],
    facts:['分组符合硬性约束，部分成员未公开偏好，建议先协商作息与卫生安排']}
  const st=roomStats(group)
  const parts=Array(7).fill(0)
  let pairs=0
  group.forEach((a,i)=>group.slice(i+1).forEach(b=>{
    const p=pair(a,b);pairs++;p.scores.forEach((x,k)=>parts[k]+=x)
  }))
  const scores=parts.map(x=>Math.round(x/pairs*10)/10)
  const same=k=>group.every(a=>a[k]===group[0][k])
  const facts=[]
  if(same('sleep'))facts.push('大家都习惯在 '+group[0].sleep+' 左右入睡')
  else if(scores[0]>=27)facts.push('大家的入睡时间比较接近')
  else facts.push('作息有差异，建议先约定熄灯时间')
  if(same('clean'))facts.push('大家都偏好'+group[0].clean+'打扫')
  else facts.push('打扫频率不完全相同，可以一起定个值日表')
  const commonStudy=studies(group[0]).filter(v=>group.every(a=>studies(a).includes(v)))
 if(commonStudy.length)facts.push('大家都喜欢在'+commonStudy.join('、')+'学习')
  if(!same('air'))facts.push('空调偏好不同，入住前先约定温度')
  if(scores[6]<0)facts.push('有需要彼此协商的生活习惯，入住前可以再聊聊')
  return {score:st.score,min:st.min,mean:st.mean,weak:st.weak,gaps:gapsOf(group),facts,scores}
}
export function check(p,r,members,options={}){
  if(p.school!==r.school||p.sex!==r.sex)return '分组不符'
  if(p.building!==r.building&&!options.cross)return '楼栋不符'
  if(members.length>=r.cap)return '床位已满'
  if(members.some(other=>conflict(p,other)))return '强禁区冲突'
  return ''
}
export const roomPeople=(s,r)=>r.ids.map(id=>s.people[id])
/* 床位：person.bed 为房内床号（1..cap）。老数据没有床号时由 assignBeds 补齐，
   所以渲染层可以随时依赖“已占床号”而不必关心数据从哪来。 */
export const usedBeds=(s,r)=>{
 const set=new Set()
 for(const id of r.ids){const q=s.people[id];if(q&&Number.isInteger(q.bed))set.add(q.bed)}
 return set
}
// want 合法且空着就用它，否则退到最小的空床；满房返回 null。
export const nextBed=(s,r,want)=>{
 const used=usedBeds(s,r)
 if(Number.isInteger(want)&&want>=1&&want<=r.cap&&!used.has(want))return want
 for(let i=1;i<=r.cap;i++)if(!used.has(i))return i
 return null
}
export const assignBeds=s=>{
 for(const r of Object.values(s.rooms)){
  const taken=new Set()
  // 第一遍：保留合法且没被抢的床号，其他人先置空（含 polish 换房后产生的重复）。
  for(const id of r.ids){
   const q=s.people[id]
   if(!q)continue
   if(Number.isInteger(q.bed)&&q.bed>=1&&q.bed<=r.cap&&!taken.has(q.bed))taken.add(q.bed)
   else q.bed=null
  }
  // 第二遍：把空出来的位置按最小床号补齐。
  for(const id of r.ids){
   const q=s.people[id]
   if(!q||Number.isInteger(q.bed))continue
   let b=1
   while(b<=r.cap&&taken.has(b))b++
   if(b>r.cap){q.bed=null;continue}
   q.bed=b;taken.add(b)
  }
 }
 return s
}
// 排序核心独立出来，便于 plan 只在候选子集上排序，避免每轮全量 o(n log n)。
function rankOn(s,p,list,cross=false){
 return list.map(r=>{
    const g=roomPeople(s,r),why=check(p,r,g,{cross})
    const score=g.length?g.reduce((n,q)=>n+pair(q,p).score,0)/g.length:null
    return {id:r.id,why,match:why||score===null?null:Math.round(score),utility:why?-1:(score??54)+g.length*1.5+(r.building===p.building?120:0)}
 }).sort((a,b)=>b.utility-a.utility||a.id.localeCompare(b.id))
}
export function rank(s,p,cross=false){
 return rankOn(s,p,Object.values(s.rooms),cross)
}
// 未安排原因只给结论，不输出任何人的具体禁区或介意项。
export function reason(p,s){
  const open=Object.values(s.rooms).filter(r=>r.school===p.school&&r.ids.length<r.cap&&(s.config.cross||r.building===p.building))
  if(!open.length)return '床位不足'
  if(open.some(r=>!check(p,r,roomPeople(s,r),{cross:s.config.cross})))return '待人工复核'
  return '无符合硬条件的候选'
}
export function preview(s,p){
 const options=rank(s,p).filter(q=>q.id!==p.room&&!q.why)
 const toggles=[...p.mind,...p.avoid]
 return toggles.map(h=>{
  const hard=p.mind.includes(h)
  const change=(items,add)=>add?[...items,h]:items.filter(x=>x!==h)
  const next={...p,avoid:change(p.avoid,hard),mind:change(p.mind,!hard)}
  const after=rank(s,next).filter(q=>q.id!==p.room&&!q.why)
  const diff=(a,b)=>a.filter(x=>!b.some(y=>x.id===y.id)).map(x=>x.id)
  return {h,hard,total:after.length,ids:hard?diff(options,after):diff(after,options)}
 })
}
/* 合拍同学推荐：只基于公开信息,且遵守私聊前提(双方公开+有共同兴趣+同校),
   保证推荐的每个人都能直接发起私聊。分数由 pair() 确定性计算,不依赖模型。 */
export function matchPeers(s,p,limit=5){
 if(!p||!p.visible)return []
 const common=(a,b)=>(a.likes||[]).filter(x=>(b.likes||[]).includes(x))
 const list=Object.values(s.people)
  .filter(q=>q&&q.id!==p.id&&(q.school||'ZTBU')===(p.school||'ZTBU')&&q.visible)
  .map(q=>({id:q.id,score:pair(p,q).score,shared:common(p,q)}))
  .filter(x=>x.shared.length>0)          // 与 dmOpen 一致:必须有公开共同兴趣
  .sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id))
 return list.slice(0,Math.max(1,Math.min(limit,10))).map(x=>{
   const q=s.people[x.id]
   const facts=[`共同兴趣：${x.shared.join('、')}`]
   if(p.sleep===q.sleep)facts.push('作息时间一致')
   // study 已改为多选：必须按交集判断，直接 === 比数组永远为假。
   const both=studies(p).filter(v=>studies(q).includes(v))
   if(both.length)facts.push('共用学习地点：'+both.join('、'))
   return {peerId:x.id,name:q.name,score:x.score,commonLikes:x.shared,facts}
 })
}
// Run on a copy. Prioritize scarce candidates. Retry failed occupants via one displacement.
export function plan(state){
 const s=structuredClone(state),rooms=Object.values(s.rooms),people=s.people
 s.reasons=s.reasons||{}
 // 按学校、楼栋分组；候选查询只扫描相关分组并跳过满房，避免逐人全量排序。
 const groups=new Map()
 for(const r of rooms){
   if(!groups.has(r.school))groups.set(r.school,new Map())
   const byBuilding=groups.get(r.school)
   if(!byBuilding.has(r.building))byBuilding.set(r.building,[])
   byBuilding.get(r.building).push(r)
 }
 let pending=Object.values(people).filter(p=>!p.room&&!p.locked)
 const original=new Set(pending.map(p=>p.id))
 const place=(p,r)=>{p.room=r.id;p.bed=nextBed(s,r);r.ids.push(p.id)}
 const detach=p=>{const r=s.rooms[p.room];r.ids.splice(r.ids.indexOf(p.id),1);p.room=null}
 const eligible=p=>{
   const byBuilding=groups.get(p.school)
   if(!byBuilding)return []
   const buckets=s.config.cross?[...byBuilding.values()]:(byBuilding.has(p.building)?[byBuilding.get(p.building)]:[])
   const open=buckets.flat().filter(r=>r.ids.length<r.cap)
   return open.length?rankOn(s,p,open,s.config.cross).filter(q=>!q.why):[]
 }
 const missed=[]
 s.trace={}
 while(pending.length){
  const order=pending.map(p=>({p,opts:eligible(p)})).sort((a,b)=>a.opts.length-b.opts.length||a.p.id.localeCompare(b.p.id))
  const {p,opts}=order[0]
  pending=pending.filter(x=>x!==p)
  s.trace[p.id]={count:opts.length,first:opts[0]?.id||null}
  if(opts.length){place(p,s.rooms[opts[0].id]);continue}
  let ok=false
  outer:for(const r of rooms)for(const id of [...r.ids]){
   if(!original.has(id))continue
   const q=people[id];detach(q)
   if(!check(p,r,roomPeople(s,r),s.config)){
     const other=eligible(q).find(x=>x.id!==r.id)
     if(other){place(q,s.rooms[other.id]);place(p,r);ok=true;break outer}
   }
   place(q,r)
  }
  if(!ok){missed.push(p.id);s.reasons[p.id]=reason(p,s)}
 }
 for(const r of rooms.filter(r=>r.ids.length===1)){
  if(r.ids.length!==1)continue
  const p=people[r.ids[0]]
  if(!original.has(p.id))continue
  const dest=eligible(p).find(x=>x.id!==r.id&&s.rooms[x.id].ids.length>0)
  if(dest){detach(p);place(p,s.rooms[dest.id])}
  else if(!s.config.single){detach(p);missed.push(p.id);s.reasons[p.id]=reason(p,s)}
 }
 s.pending=missed
 s.closed=true
 for(const p of Object.values(people))if(original.has(p.id)){p.mode='B';p.listed=false}
 assignBeds(s)
 validate(s)
 return s
}
export function validate(s){
 const used=new Set()
 for(const r of Object.values(s.rooms)){
   const group=[]
   const beds=new Set()
   for(const p of roomPeople(s,r)){
     if(!p||used.has(p.id)||p.room!==r.id||check(p,r,group,s.config))throw Error('床位校验未通过')
     if(Number.isInteger(p.bed)){
       if(p.bed<1||p.bed>r.cap||beds.has(p.bed))throw Error('床位号校验未通过')
       beds.add(p.bed)
     }
     group.push(p);used.add(p.id)
   }
 }
 for(const p of Object.values(s.people)){
   if(Boolean(p.room)!==used.has(p.id)||s.closed&&s.pending.includes(p.id)===used.has(p.id))throw Error('分配人数不守恒')
 }
 if(s.closed&&used.size+s.pending.length!==Object.keys(s.people).length)throw Error('检测到重复成员')
}
function makeStudent(s,id,name,n=0,building=7,school='ZTBU',sex='女'){
  const at=k=>fields[k][n%fields[k].length]
  return s.people[id]={id,name,school,sex,building,room:null,mode:'B',sleep:at('sleep'),clean:at('clean'),study:at('study'),social:at('social'),air:at('air'),likes:[interests[n%10],interests[(n+3)%10]],does:[],avoid:[],mind:[],listed:false,intro:'',visible:true,shared:[],pet:0}
}
const demoList=[
 ['lin','小林','想找作息规律的室友，下课一起去球场吧。',['篮球','阅读']],
 ['zhou','小周','周末爱拍照，想和大家一起逛校园。',['摄影','旅行']],
 ['xu','小许','常去图书馆，睡前会戴耳机。',['阅读','电影']],
 ['le','小乐','游戏爱好者，晚上会用耳机。',['游戏','音乐']],
 ['mu','沐子','想找一起晨跑和吃早餐的搭子。',['跑步','摄影']],
 ['qin','小秦','喜欢画画和做手帐，周末一起探店。',['绘画','音乐']],
]
function addApplicants(s,building,school){
 demoList.forEach(([id,name,intro,likes],i)=>{
  const p=makeStudent(s,id,name,i,building,school)
  Object.assign(p,{likes,listed:i>0,intro,mode:i?'B':'A'})
  if(i<3)Object.assign(p,{sleep:'23:00',clean:'每周三次',social:'喜欢安静',study:'图书馆'})
 })
 s.people.lin.mind=['夜间语音'];s.people.lin.avoid=['烟味']
 s.people.zhou.avoid=['夜间语音'];s.people.xu.avoid=['夜间语音']
}
// V5 小样本入口：仅供原测试与对照实验使用，行为与旧版一致。
export function seed(cap=4,perFloor=6,tight=false){
 const {rooms,studyRooms}=buildRooms(v5Config(cap,perFloor,tight))
 const s={rooms,studyRooms,people:{},chats:[],invites:[],seq:0,closed:false,pending:[],reasons:{},config:{cap,perFloor,tight,cross:false,single:false,startAt:0,endAt:0,schoolId:'ZTBU'}}
 const student=(id,name,n=0,building=7,sex='女')=>makeStudent(s,id,name,n,building,'ZTBU',sex)
 let serial=0
 for(const r of Object.values(s.rooms)){
   const b=r.building,f=r.floor,j=r.no-100*f
   const demo=b===7&&f===3
   const size=tight&&b===7&&(!demo||j>2)?r.cap:demo?[cap-1,cap-2,cap,1,0,cap][j-1]??2:(f*7+j*3+b)%(r.cap+1)
   for(let k=0;k<size;k++){
     const n=serial++,number=demo&&j<=2?j:n%6
     const p=student('s'+n,NAMES[n%NAMES.length]+(n>=NAMES.length?String(Math.floor(n/NAMES.length)):''),number,b)
     p.room=r.id;p.mode='A';r.ids.push(p.id)
     if(demo&&j===1){
       p.name=['阿禾','陈一','小羽','南南','雨欣'][k]||p.name;p.likes=['篮球','阅读'];p.sleep='23:00'
       if(!k)p.does=['夜间语音']
     }
     if(demo&&j===2){
       p.name=['陆遥','小麦','初一','星野'][k]||p.name;p.likes=['阅读','电影'];p.sleep='23:00';p.study='图书馆';p.social='喜欢安静';p.clean='每周三次'
     }
   }
 }
 addApplicants(s,7,'ZTBU')
 const samples=[['篮球','周六下午','后卫'],['竞赛','工作日晚','设计'],['阅读','周日早上','读书会'],['篮球','周六下午','中锋'],['跑步','周日早上','慢跑'],['竞赛','工作日晚','前端']]
 let j=0
 for(const r of Object.values(s.rooms)){
  if(r.ids.length===0||r.no%2===0)continue
  const [game,time,role]=samples[j++%samples.length]
  s.people[r.ids[0]].post={game,time,role}
 }
 Object.assign(s.people[s.rooms['7-301'].ids[0]],{post:{game:'篮球',time:'周六下午',role:'后卫'}})
 assignBeds(s)
 validate(s)
 return s
}
// 完整学校样例：由同一房源工厂生成，少量虚构学生占位，房源容量与演示人数分开。
export function campusState(schoolId='ZTBU',opts={}){
 const config=schoolConfig(schoolId)
 const {rooms,studyRooms}=buildRooms(config,opts.overrides||{})
 const s={rooms,studyRooms,people:{},chats:[],invites:[],seq:0,closed:false,pending:[],reasons:{},
   config:{...config,cross:false,single:false,startAt:0,endAt:0}}
 const anchor=opts.anchor??(config.buildings.includes(7)?7:config.buildings[0])
 let serial=0
 const make=(id,name,n)=>makeStudent(s,id,name,n,anchor,config.schoolId)
 for(const [suffix,size] of [['301',3],['302',2]]){
   const r=rooms[anchor+'-'+suffix]
   if(!r)continue
   for(let k=0;k<size;k++){
     const n=serial++,p=make('stu'+n,NAMES[n%NAMES.length],n)
     if(suffix==='301'){
       p.name=['阿禾','陈一','小羽'][k]||p.name;p.likes=['篮球','阅读'];p.sleep='23:00'
       if(!k)p.does=['夜间语音']
     }else{
       p.name=['陆遥','小麦'][k]||p.name;p.likes=['阅读','电影'];p.sleep='23:00';p.study='图书馆';p.social='喜欢安静';p.clean='每周三次'
     }
     p.room=r.id;p.mode='A';r.ids.push(p.id)
   }
 }
 addApplicants(s,anchor,config.schoolId)
 assignBeds(s)
 validate(s)
 return s
}
// 两校样例各成独立状态，学校字段不同，任何跨校查询都会被 check 拒绝。
export function demoSchools(){return [campusState('ZTBU'),campusState('DEMO')]}

/* ---------- T2 局部搜索：分配后在硬规则内小幅交换，提升最弱一环 ---------- */
const shuffle=(list,rand)=>{for(let i=list.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[list[i],list[j]]=[list[j],list[i]]}return list}
export const isLocked=p=>p.locked===true
// config.roomAgg 可覆盖默认聚合权重；脏配置（非有限数）回退默认，避免算崩。
export function aggOf(config){
  const a=config&&config.roomAgg
  return a&&Number.isFinite(a.min)&&Number.isFinite(a.mean)?a:roomAgg
}
export function scoreOf(config,group){
  if(group.length<2)return null
  const {min,mean}=roomStats(group),a=aggOf(config)
  return Math.round(a.min*min+a.mean*mean)
}
// 原地修改 state，只交换未锁定成员；硬规则（同校/同性/同楼/容量/强禁区）一条不破。
// rand 可注入以便测试幂等；默认 Math.random。不在 plan() 内调用，由 server finish 流程调用。
export function polish(state,{budgetMs=300,maxRounds=40,threshold=2,sample=20,rand=Math.random}={}){
  const t0=performance.now()
  const {people,rooms}=state
  const movable=Object.values(people).filter(p=>p.room&&p.locked!==true)
  if(movable.length<2)return {swaps:0,rounds:0,ms:Math.round(performance.now()-t0)}
  // 配对分矩阵：pair() 为纯函数，polish 期间偏好不变，一次性缓存两两分数。
  // 房间分聚合与 roomStats 一致（0.55×最弱一对 + 0.45×平均），若 roomStats 改动权重需同步。
  const all=Object.values(people),n=all.length
  const pos=new Map(),mx=new Uint8Array(n*n)
  all.forEach((p,i)=>pos.set(p.id,i))
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    const v=pair(all[i],all[j]).score
    mx[i*n+j]=v;mx[j*n+i]=v
  }
  const roomScore=ix=>{
    let sum=0,min=255,count=0
    for(let i=0;i<ix.length;i++)for(let j=i+1;j<ix.length;j++){
      const v=mx[ix[i]*n+ix[j]]
      count++;sum+=v
      if(v<min)min=v
    }
    return count?Math.round(0.55*min+0.45*sum/count):null
  }
  const scoreCache=new Map()
  const scoreOf=r=>{
    let v=scoreCache.get(r.id)
    if(v===undefined){v=roomScore(r.ids.map(id=>pos.get(id)))??0;scoreCache.set(r.id,v)}
    return v
  }
  const randN=n=>rand()*n|0
  const over=()=>performance.now()-t0>=budgetMs
  // 交换可行性：房级约束（校/性别/楼栋/容量）先过滤，再扫两房全部成员的强禁区，
  // 与 check() 硬规则逐条一致；收益不足 threshold 不换。只改 r.ids 与 p.room/q.room。
  const trySwap=(p,q)=>{
    if(q===p||q.room===p.room)return false
    const rA=rooms[p.room],rB=rooms[q.room]
    if(rA.school!==rB.school||rA.sex!==rB.sex)return false
    if(state.config.cross!==true&&rA.building!==rB.building)return false
    const iA=[]
    for(const id of rA.ids){
      if(id===p.id)continue
      const o=people[id]
      if(o.avoid.some(x=>q.does.includes(x))||q.avoid.some(x=>o.does.includes(x)))return false
      iA.push(pos.get(id))
    }
    iA.push(pos.get(q.id))
    const iB=[]
    for(const id of rB.ids){
      if(id===q.id)continue
      const o=people[id]
      if(o.avoid.some(x=>p.does.includes(x))||p.avoid.some(x=>o.does.includes(x)))return false
      iB.push(pos.get(id))
    }
    iB.push(pos.get(p.id))
    if(iA.length>rA.cap||iB.length>rB.cap)return false
    const a2=roomScore(iA)??0,b2=roomScore(iB)??0
    if(a2+b2-scoreOf(rA)-scoreOf(rB)<threshold)return false
    rA.ids=rA.ids.filter(id=>id!==p.id);rA.ids.push(q.id)
    rB.ids=rB.ids.filter(id=>id!==q.id);rB.ids.push(p.id)
    p.room=rB.id;q.room=rA.id
    scoreCache.set(rA.id,a2);scoreCache.set(rB.id,b2)
    return true
  }
  let swaps=0,rounds=0
  // 阶段一：随机采样探索（限时 60% 预算，把时间留给确定性收敛全扫）
  const phase1=t0+budgetMs*0.6
  while(rounds<maxRounds&&performance.now()<phase1){
    rounds++
    for(let i=movable.length-1;i>0;i--){const j=randN(i+1);const t=movable[i];movable[i]=movable[j];movable[j]=t}
    let improved=false
    for(const p of movable){
      if(performance.now()>=phase1)break
      for(let k=0;k<sample;k++){
        if(trySwap(p,movable[randN(movable.length)])){improved=true;swaps++;break}
      }
    }
    if(!improved)break
  }
  // 阶段二：确定性全扫，扫到无改进即真正收敛
  while(!over()){
    rounds++
    let improved=false
    for(const p of movable){
      if(over())break
      for(const q of movable){
        if(trySwap(p,q)){improved=true;swaps++;break}
        if(over())break
      }
    }
    if(!improved||over())break
  }
  return {swaps,rounds,ms:Math.round(performance.now()-t0)}
}
