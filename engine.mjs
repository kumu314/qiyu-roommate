// Deterministic allocator: code is authoritative. All rooms and people are fictional.
export const habits=['夜间语音','烟味','宠物','常带访客','早起闹钟']
export const interests=['篮球','游戏','阅读','跑步','摄影','音乐','电影','竞赛','旅行','绘画']
export const fields={sleep:['22:30','23:00','23:30','00:00','00:30','01:00'],clean:['每天','每周三次','每周一次'],study:['图书馆','宿舍','自习室'],social:['喜欢安静','随和','喜欢热闹']}
export function conflict(a,b){
  return a.avoid.some(x=>b.does.includes(x))||b.avoid.some(x=>a.does.includes(x))
}
export function pair(a,b){
  const delta=k=>Math.abs(fields[k].indexOf(a[k])-fields[k].indexOf(b[k]))
  const soft=a.mind.filter(x=>b.does.includes(x)).length+b.mind.filter(x=>a.does.includes(x)).length
  const same=a.likes.filter(x=>b.likes.includes(x))
  const scores=[Math.max(0,35-8*delta('sleep')),Math.max(0,25-10*delta('clean')),a.study===b.study?15:7,15-5*delta('social'),Math.min(10,same.length*5),-soft*12]
  return {score:Math.max(0,scores.reduce((x,y)=>x+y,0)),scores}
}
export function summary(group){
  if(group.length<2)return {score:null,facts:['暂时没有其他室友，等待新成员加入'],scores:[]}
  let count=0,total=0,parts=[0,0,0,0,0,0]
  group.forEach((a,i)=>group.slice(i+1).forEach(b=>{
    const p=pair(a,b);count++;total+=p.score;p.scores.forEach((x,j)=>parts[j]+=x)
  }))
  if(group.some(p=>p.visible===false))return {score:Math.round(total/count),facts:['分组符合硬性约束，部分成员未公开偏好，建议先协商作息与卫生安排'],scores:[]}
  const same=k=>group.every(a=>a[k]===group[0][k])
  const facts=[]
  if(same('sleep'))facts.push('大家都习惯在 '+group[0].sleep+' 左右入睡')
  else if(parts[0]/count>=27)facts.push('大家的入睡时间比较接近')
  else facts.push('作息有差异，建议先约定熄灯时间')
  if(same('clean'))facts.push('大家都偏好'+group[0].clean+'打扫')
  else facts.push('打扫频率不完全相同，可以一起定个值日表')
  if(same('study'))facts.push('大家都喜欢在'+group[0].study+'学习')
  if(parts[5]<0)facts.push('有需要彼此协商的生活习惯，入住前可以再聊聊')
  return {score:Math.round(total/count),scores:parts.map(x=>Math.round(x/count*10)/10),facts}
}
export function check(p,r,members,options={}){
  if(p.school!==r.school||p.sex!==r.sex)return '分组不符'
  if(p.building!==r.building&&!options.cross)return '楼栋不符'
  if(members.length>=r.cap)return '床位已满'
  if(members.some(other=>conflict(p,other)))return '强禁区冲突'
  return ''
}
export const roomPeople=(s,r)=>r.ids.map(id=>s.people[id])
export function rank(s,p,cross=false){
 return Object.values(s.rooms).map(r=>{
    const g=roomPeople(s,r),why=check(p,r,g,{cross})
    const score=g.length?g.reduce((n,q)=>n+pair(q,p).score,0)/g.length:null
    return {id:r.id,why,match:why||score===null?null:Math.round(score),utility:why?-1:(score??54)+g.length*1.5+(r.building===p.building?120:0)}
 }).sort((a,b)=>b.utility-a.utility||a.id.localeCompare(b.id))
}
// Run on a copy. Prioritize scarce candidates. Retry failed occupants via one displacement.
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
export function plan(state){
 const s=structuredClone(state),rooms=Object.values(s.rooms),people=s.people
 let pending=Object.values(people).filter(p=>!p.room)
 const original=new Set(pending.map(p=>p.id))
 const place=(p,r)=>{p.room=r.id;r.ids.push(p.id)}
 const detach=p=>{const r=s.rooms[p.room];r.ids.splice(r.ids.indexOf(p.id),1);p.room=null}
 const eligible=p=>rank(s,p,s.config.cross).filter(q=>!q.why)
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
  if(!ok)missed.push(p.id)
 }
 for(const r of rooms.filter(r=>r.ids.length===1)){
  if(r.ids.length!==1)continue
  const p=people[r.ids[0]]
  if(!original.has(p.id))continue
  const dest=eligible(p).find(x=>x.id!==r.id&&s.rooms[x.id].ids.length>0)
  if(dest){detach(p);place(p,s.rooms[dest.id])}
  else if(!s.config.single){detach(p);missed.push(p.id)}
 }
 s.pending=missed
 s.closed=true
 for(const p of Object.values(people))if(original.has(p.id)){p.mode='B';p.listed=false}
 validate(s)
 return s
}
export function validate(s){
 const used=new Set()
 for(const r of Object.values(s.rooms)){
   const group=[]
   for(const p of roomPeople(s,r)){
     if(!p||used.has(p.id)||p.room!==r.id||check(p,r,group,s.config))throw Error('床位校验未通过')
     group.push(p);used.add(p.id)
   }
 }
 for(const p of Object.values(s.people)){
   if(Boolean(p.room)!==used.has(p.id)||s.closed&&s.pending.includes(p.id)===used.has(p.id))throw Error('分配人数不守恒')
 }
 if(s.closed&&used.size+s.pending.length!==Object.keys(s.people).length)throw Error('检测到重复成员')
}
export function seed(cap=4,perFloor=6,tight=false){
 const s={rooms:{},people:{},chats:[],invites:[],seq:0,closed:false,pending:[],config:{cap,perFloor,tight,cross:false,single:false,endAt:0}}
 function student(id,name,n=0,building=7,sex='女'){
   const at=k=>fields[k][n%fields[k].length]
   return s.people[id]={id,name,school:'ZTBU',sex,building,room:null,mode:'B',sleep:at('sleep'),clean:at('clean'),study:at('study'),social:at('social'),likes:[interests[n%10],interests[(n+3)%10]],does:[],avoid:[],mind:[],listed:false,intro:'',visible:true,shared:[],pet:0}
 }
 let names='安宁 沐沐 柳青 林溪 程程 初夏 知秋 可心 明月 佳一 阿青 亦然 晴晴 思齐 星星 芷晴 嘉嘉 可可 子墨 夏天 一诺 依依 云舒 雨桐 小荷 清禾 晨光 妙妙'.split(' ')
 let serial=0
 for(const b of [7,8])for(let f=1;f<=6;f++)for(let j=1;j<=perFloor;j++){
    const no=100*f+j,id=b+'-'+no
    const r=s.rooms[id]={id,building:b,floor:f,no,school:'ZTBU',sex:'女',cap:b===7?cap:6,ids:[]}
    const demo=b===7&&f===3
    const size=tight&&b===7&&(!demo||j>2)?r.cap:demo?[cap-1,cap-2,cap,1,0,cap][j-1]??2:(f*7+j*3+b)% (r.cap+1)
    for(let k=0;k<size;k++){
      const n=serial++,number=demo&&j<=2?j:n%6
      const p=student('s'+n,names[n%names.length]+(n>=names.length?String(Math.floor(n/names.length)):''),number,b)
      p.room=id;p.mode='A';r.ids.push(p.id)
      if(demo&&j===1){
        p.name=['阿禾','陈一','小羽','南南','雨欣'][k];p.likes=['篮球','阅读'];p.sleep='23:00'
        if(!k)p.does=['夜间语音']
      }
      if(demo&&j===2){
        p.name=['陆遥','小麦','初一','星野'][k];p.likes=['阅读','电影'];p.sleep='23:00';p.study='图书馆';p.social='喜欢安静';p.clean='每周三次'
      }
    }
 }
 const list=[
 ['lin','小林','想找作息规律的室友，下课一起去球场吧。',['篮球','阅读']],
 ['zhou','小周','周末爱拍照，想和大家一起逛校园。',['摄影','旅行']],
 ['xu','小许','常去图书馆，睡前会戴耳机。',['阅读','电影']],
 ['le','小乐','游戏爱好者，晚上会用耳机。',['游戏','音乐']],
 ['mu','沐子','想找一起晨跑和吃早餐的搭子。',['跑步','摄影']],
 ['qin','小秦','喜欢画画和做手帐，周末一起探店。',['绘画','音乐']]
 ]
 list.forEach(([id,name,intro,likes],i)=>{
  const p=student(id,name,i);Object.assign(p,{likes,listed:i>0,intro,mode:i?'B':'A'})
  if(i<3)Object.assign(p,{sleep:'23:00',clean:'每周三次',social:'喜欢安静',study:'图书馆'})
 })
 const samples=[['篮球','周六下午','后卫'],['竞赛','工作日晚','设计'],['阅读','周日早上','读书会'],['篮球','周六下午','中锋'],['跑步','周日早上','慢跑'],['竞赛','工作日晚','前端']]
 let j=0
 for(const r of Object.values(s.rooms)){
  if(r.ids.length===0||r.no%2===0)continue
  const [game,time,role]=samples[j++%samples.length]
  s.people[r.ids[0]].post={game,time,role}
 }
 Object.assign(s.people[s.rooms['7-301'].ids[0]],{post:{game:'篮球',time:'周六下午',role:'后卫'}})
 s.people.lin.mind=['夜间语音'];s.people.lin.avoid=['烟味']
 s.people.zhou.avoid=['夜间语音'];s.people.xu.avoid=['夜间语音']
 validate(s)
 return s
}
