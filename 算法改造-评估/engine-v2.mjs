// 算法改造评估沙盒 · 契约参考实现（对应 issue #8 的 6 段签名）
// 只用于评估与对照实验，不被应用运行时引用；主分支 engine.mjs 由 T1/T2 按本文件落地。
// 依赖主 engine 的硬规则（check / validate / conflict），评分与聚合在这里重写。
import {check,validate,conflict,roomPeople} from '../engine.mjs'

export const airLevels=['怕冷','适中','怕热']
export const habits=['夜间语音','烟味','宠物','常带访客','早起闹钟']
export const interests=['篮球','游戏','阅读','跑步','摄影','音乐','电影','竞赛','旅行','绘画']
export const fields={
  sleep:['22:30','23:00','23:30','00:00','00:30','01:00'],
  clean:['每天','每周三次','每周一次'],
  study:['图书馆','宿舍','自习室'],
  social:['喜欢安静','随和','喜欢热闹'],
  air:airLevels
}
export const weights={sleep:32,clean:24,study:12,social:10,interest:10,air:12,mind:-12}
export const roomAgg={min:0.55,mean:0.45}

const idx=(k,v)=>Math.max(0,fields[k].indexOf(v))
const airOf=p=>idx('air',p.air==null?'适中':p.air)

/* 1 · 评分：scores 固定 7 项，顺序 = 作息/卫生/学习/社交/兴趣/空调/介意项 */
export function pair(a,b){
  const d=k=>Math.abs(idx(k,a[k])-idx(k,b[k]))
  const soft=a.mind.filter(x=>b.does.includes(x)).length+b.mind.filter(x=>a.does.includes(x)).length
  const same=a.likes.filter(x=>b.likes.includes(x))
  const scores=[
    Math.max(0,weights.sleep-7*d('sleep')),
    Math.max(0,weights.clean-9*d('clean')),
    a.study===b.study?weights.study:weights.study/2,
    Math.max(0,weights.social-4*d('social')),
    Math.min(weights.interest,same.length*5),
    Math.max(0,weights.air-5*Math.abs(airOf(a)-airOf(b))),
    weights.mind*soft
  ]
  const raw=scores.reduce((x,y)=>x+y,0)
  return {score:Math.max(0,Math.min(100,raw)),scores}
}

function weakest(group){
  let min=Infinity,who=null
  for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++){
    const s=pair(group[i],group[j]).score
    if(s<min){min=s;who=[group[i],group[j]]}
  }
  return {min,who}
}

/* 2 · 房间聚合：最弱一环占 55%，整体平均占 45% */
export function roomStats(group){
  if(group.length<2)return {score:null,min:null,mean:null,count:0,weak:null}
  let sum=0,count=0
  for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++){
    sum+=pair(group[i],group[j]).score;count++
  }
  const mean=sum/count
  const {min,who}=weakest(group)
  return {
    score:Math.round(roomAgg.min*min+roomAgg.mean*mean),
    min,mean:Math.round(mean*10)/10,count,
    weak:who.map(p=>({id:p.id,name:p.name}))
  }
}

/* 3 · 房间摘要：weak 只出 id+name；未公开时降级，不泄露 avoid/mind/does */
export function summary(group){
  if(group.length<2)return {score:null,min:null,mean:null,weak:null,gaps:[],facts:['暂时没有其他室友，等待新成员加入'],scores:[]}
  if(group.some(p=>p.visible===false)){
    return {score:null,min:null,mean:null,weak:null,gaps:[],scores:[],
      facts:['分组符合硬性约束，部分成员未公开偏好，建议先协商作息与卫生安排']}
  }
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
  if(same('study'))facts.push('大家都喜欢在'+group[0].study+'学习')
  if(!same('air'))facts.push('空调偏好不同，入住前先约定温度')
  if(scores[6]<0)facts.push('有需要彼此协商的生活习惯，入住前可以再聊聊')
  return {score:st.score,min:st.min,mean:st.mean,weak:st.weak,gaps:gapsOf(group),facts,scores}
}

/* gaps 只描述可公开的偏好差异，绝不引用 does / avoid / mind */
export function gapsOf(group){
  const {who}=weakest(group)
  if(!who)return []
  const [a,b]=who
  const d=k=>Math.abs(idx(k,a[k])-idx(k,b[k]))
  const out=[]
  if(d('sleep')>=2)out.push('作息差 '+d('sleep')+' 档（'+a.sleep+' / '+b.sleep+'）')
  if(d('air')>=1)out.push('空调偏好'+(d('air')===2?'相反':'不同')+'（'+(a.air||'适中')+' / '+(b.air||'适中')+'）')
  if(d('clean')>=1)out.push('卫生频率不同（'+a.clean+' / '+b.clean+'）')
  if(a.study!==b.study)out.push('学习地点不同（'+a.study+' / '+b.study+'）')
  return out.slice(0,3)
}

/* 4 · 局部搜索：只换未锁定成员，硬规则一条不破，超预算立刻返回 */
export function polish(state,{budgetMs=300,maxRounds=40,threshold=2,sample=20,rand=Math.random}={}){
  const t0=performance.now()
  const s=state,rooms=Object.values(s.rooms).filter(r=>r.ids.length>=1)
  const groupOf=r=>r.ids.map(id=>s.people[id])
  const swapIn=(r,outId,inP)=>{const i=r.ids.indexOf(outId);r.ids[i]=inP.id;inP.room=r.id}
  let swaps=0,rounds=0,exhaustive=false
  while(rounds<maxRounds){
    if(performance.now()-t0>=budgetMs)break
    rounds++
    let changed=false
    const pool=shuffle(rooms.slice(),rand)
    for(const ra of pool){
      if(performance.now()-t0>=budgetMs)break
      let ga=groupOf(ra)
      let baseA=roomStats(ga).score
      for(const p of ga.filter(x=>!x.locked)){
        if(performance.now()-t0>=budgetMs)break
        if(p.room!==ra.id)continue
        const pool2=shuffle(rooms.filter(r=>r!==ra&&r.school===ra.school&&r.sex===ra.sex&&(s.config.cross||r.building===ra.building)),rand)
        const targets=exhaustive?pool2:pool2.slice(0,sample)
        for(const rb of targets){
          const gb=groupOf(rb)
          const q=gb[Math.floor(rand()*gb.length)]
          if(!q||q.locked)continue
          if(conflict(p,q))continue
          const nextA=ga.filter(x=>x.id!==p.id).concat(q)
          const nextB=gb.filter(x=>x.id!==q.id).concat(p)
          if(nextA.length>ra.cap||nextB.length>rb.cap)continue
          if(!nextA.every(m=>!check(m,ra,nextA.filter(x=>x!==m),s.config)))continue
          if(!nextB.every(m=>!check(m,rb,nextB.filter(x=>x!==m),s.config)))continue
          const gain=roomStats(nextA).score+roomStats(nextB).score-baseA-roomStats(gb).score
          if(gain<threshold)continue
          swapIn(ra,p.id,q);swapIn(rb,q.id,p);swaps++;changed=true
          ga=groupOf(ra);baseA=roomStats(ga).score
          break
        }
      }
    }
    if(changed)continue
    // 抽样轮没找到改进不算收敛：再跑一轮全量房对，确保幂等
    if(exhaustive)break
    exhaustive=true
  }
  return {swaps,rounds,ms:Math.round(performance.now()-t0)}
}

/* 5 · 锁定标记：A 类自选床位不参与任何交换 */
export const isLocked=p=>p.locked===true

/* 6 · 参数位置：config.roomAgg 可覆盖默认聚合权重 */
export function aggOf(config){
  const a=config&&config.roomAgg
  return a&&Number.isFinite(a.min)&&Number.isFinite(a.mean)?a:roomAgg
}
export function scoreOf(config,group){
  if(group.length<2)return null
  const {min,mean}=roomStats(group),a=aggOf(config)
  return Math.round(a.min*min+a.mean*mean)
}

/* ---------- 与主 engine 同构的分配器，只把评分换成 v2 ---------- */
function rankOnV2(s,p,list,cross=false){
  return list.map(r=>{
    const g=roomPeople(s,r),why=check(p,r,g,{cross})
    const score=g.length?g.reduce((n,q)=>n+pair(q,p).score,0)/g.length:null
    return {id:r.id,why,match:why||score===null?null:Math.round(score),utility:why?-1:(score??54)+g.length*1.5+(r.building===p.building?120:0)}
  }).sort((a,b)=>b.utility-a.utility||a.id.localeCompare(b.id))
}
/* 对照策略：用「加入后整间房的最弱一环分」当 utility，验证 T1 说的边际增益排序不划算 */
function rankOnEdge(s,p,list,cross=false){
  return list.map(r=>{
    const g=roomPeople(s,r),why=check(p,r,g,{cross})
    const after=g.length?roomStats([...g,p]).score:null
    return {id:r.id,why,match:why||after===null?null:after,utility:why?-1:(after??54)+g.length*1.5+(r.building===p.building?120:0)}
  }).sort((a,b)=>b.utility-a.utility||a.id.localeCompare(b.id))
}
export function planV2(state,{ranker='avg'}={}){
  const rankerFn=ranker==='edge'?rankOnEdge:rankOnV2
  const s=structuredClone(state),rooms=Object.values(s.rooms),people=s.people
  s.reasons=s.reasons||{}
  const groups=new Map()
  for(const r of rooms){
    if(!groups.has(r.school))groups.set(r.school,new Map())
    const byBuilding=groups.get(r.school)
    if(!byBuilding.has(r.building))byBuilding.set(r.building,[])
    byBuilding.get(r.building).push(r)
  }
  let pending=Object.values(people).filter(p=>!p.room&&!p.locked)
  const original=new Set(pending.map(p=>p.id))
  const place=(p,r)=>{p.room=r.id;r.ids.push(p.id)}
  const detach=p=>{const r=s.rooms[p.room];r.ids.splice(r.ids.indexOf(p.id),1);p.room=null}
  const eligible=p=>{
    const byBuilding=groups.get(p.school)
    if(!byBuilding)return []
    const buckets=s.config.cross?[...byBuilding.values()]:(byBuilding.has(p.building)?[byBuilding.get(p.building)]:[])
    const open=buckets.flat().filter(r=>r.ids.length<r.cap)
    return open.length?rankerFn(s,p,open,s.config.cross).filter(q=>!q.why):[]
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
    if(!ok)missed.push(p.id)
  }
  for(const r of rooms.filter(r=>r.ids.length===1)){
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

/* ---------- 合成场景：48 间 6 人间 / 288 人 / A 类先自选 ---------- */
export function rng(seed){
  let a=seed>>>0
  return()=>{
    a=(a+0x6D2B79F5)>>>0
    let t=a
    t=Math.imul(t^t>>>15,t|1)
    t^=t+Math.imul(t^t>>>7,t|61)
    return((t^t>>>14)>>>0)/4294967296
  }
}
export function shuffle(list,rand){
  for(let i=list.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
  return list
}
/* 六种生活型：同型对分高、异型对分低，接近真实校园里的小圈子 */
export const archetypes=[
  {sleep:'22:30',clean:'每天',study:'图书馆',social:'喜欢安静',air:'怕冷',likes:['阅读','早起']},
  {sleep:'23:00',clean:'每周三次',study:'图书馆',social:'随和',air:'适中',likes:['篮球','游戏']},
  {sleep:'23:30',clean:'每周一次',study:'宿舍',social:'喜欢热闹',air:'怕热',likes:['游戏','音乐']},
  {sleep:'00:00',clean:'每周三次',study:'自习室',social:'随和',air:'适中',likes:['跑步','旅行']},
  {sleep:'01:00',clean:'每周一次',study:'宿舍',social:'喜欢热闹',air:'怕热',likes:['电影','摄影']},
  {sleep:'23:00',clean:'每天',study:'自习室',social:'喜欢安静',air:'怕冷',likes:['音乐','绘画']}
]
export function scenario({people=288,rooms=48,cap=6,seed=1,aRatio=0.3,school='ZTBU',building=7,sex='女'}={}){
  const rand=rng(seed)
  const s={rooms:{},people:{},studyRooms:[],chats:[],invites:[],seq:0,closed:false,pending:[],reasons:{},
    config:{cap,perFloor:6,tight:false,cross:false,single:false,endAt:0,schoolId:school,roomAgg}}
  for(let i=0;i<rooms;i++){
    const id=building+'-R'+String(i+1).padStart(2,'0')
    s.rooms[id]={id,building,floor:1+Math.floor(i/8),no:100+i+1,school,sex,cap,ids:[]}
  }
  const roomList=Object.values(s.rooms)
  for(let n=0;n<people;n++){
    const arch=archetypes[Math.floor(rand()*archetypes.length)]
    const jitter=()=>rand()<0.18
    const pick=k=>jitter()?fields[k][Math.floor(rand()*fields[k].length)]:arch[k]
    const id='u'+String(n+1).padStart(3,'0')
    s.people[id]={id,name:'同学'+String(n+1).padStart(3,'0'),school,sex,building,room:null,mode:'B',
      sleep:pick('sleep'),clean:pick('clean'),study:pick('study'),social:pick('social'),air:pick('air'),
      likes:rand()<0.5?arch.likes.slice(0,1):arch.likes.slice(),
      does:[],avoid:[],mind:[],listed:false,intro:'',visible:true,shared:[],pet:0}
  }
  // A 类先自选：像真人一样先看偏好再挑空房，挑完即锁定，模拟截止前的自主选择
  const ids=shuffle(Object.keys(s.people),rand)
  const aCount=Math.round(people*aRatio)
  for(let i=0;i<aCount;i++){
    const p=s.people[ids[i]]
    const open=roomList.filter(r=>r.ids.length<r.cap)
    if(!open.length)break
    const best=rankOnV2(s,p,open).find(q=>!q.why)
    const r=s.rooms[(best||{id:open[0].id}).id]
    p.room=r.id;p.mode='A';p.locked=true;r.ids.push(p.id)
  }
  return s
}
