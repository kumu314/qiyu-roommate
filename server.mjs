import {schoolAPI,localOptions} from './school-api.mjs'
import {activityData,activity} from './activities.mjs'
import {socialView,socialAction,newsView,newsAction,seedSocial} from './social.mjs'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {fields,multiFields,habits,interests,check,roomPeople,plan,seed,summary,rank,validate,preview,campusState,polish,nextBed,usedBeds,assignBeds,matchPeers} from './engine.mjs'
const files={'/open.js':'open.js','/':'index.html','/index.html':'index.html','/style.css':'style.css','/ui.js':'ui.js','/room-view.js':'room-view.js','/scene.js':'scene.js','/campus-layout.js':'campus-layout.js','/social-ui.js':'social-ui.js','/social.css':'social.css','/news-editor.js':'news-editor.js','/vendor/three.module.js':'vendor/three.module.js','/vendor/three.core.js':'vendor/three.core.js','/campus.jpg':'campus.jpg','/mark.svg':'mark.svg'}
Object.assign(files,{'/admin':'admin.html','/admin-ui.js':'admin-ui.js','/admin.css':'admin.css'})
const mime={html:'text/html',js:'text/javascript',css:'text/css',jpg:'image/jpeg',svg:'image/svg+xml'}
const fail=msg=>{throw new Error(msg)}
function assert(cond,msg='请求数据不正确'){if(!cond)fail(msg)}
/* 初始种子 + 社交新闻;并给一名演示角色赋管理员身份,使管理端发布校闻可被演示。
   角色仅影响校闻发布权限,不参与匹配、打分或选房。
   两个入口:首次启动用完整校园(8 栋楼 / 6 人间);reset/演示控制仍用小样本,保证演示可控且测试基线不变。 */
function withAdmin(s){
 const admin=s.people.xu
 if(admin){admin.role='admin';admin.adminSchools=['ZTBU']}
 return s
}
function baseline(cap=4,perFloor=6,tight=false){return withAdmin(seedSocial(seed(cap,perFloor,tight)))}
function fullCampus(){return withAdmin(seedSocial(campusState('ZTBU')))}
const text=(x,len=100)=>{assert(typeof x==='string'&&x.trim().length<=len);return x.trim()}
const opts=(v,choices)=>{assert(Array.isArray(v)&&v.length<=choices.length&&v.every(x=>choices.includes(x)));return [...new Set(v)]}
function profile(p,d){
 // air 从主循环豁免：老请求/老数据不带 air 时不报错，缺失按“适中”兜底（与代码层口径一致）。
 for(const [k,vals] of Object.entries(fields)){
  if(k==='air')continue
  if(multiFields.includes(k)){
   // 多选：数组或单值都可，至少一项，非法值忽略；全非法时明确报错而不是静默回退。
   const raw=Array.isArray(d[k])?d[k]:[d[k]]
   const list=[...new Set(raw.filter(x=>vals.includes(x)))]
   assert(list.length>0,(k==='study'?'学习地点':'该偏好')+'至少选一项')
   p[k]=list;continue
  }
  assert(vals.includes(d[k]));p[k]=d[k]
 }
 for(const k of ['does','avoid','mind','likes'])p[k]=opts(d[k],k==='likes'?interests:habits)
 assert(!p.avoid.some(x=>p.mind.includes(x)),'同一项不能既是强禁区又是介意项')
 p.intro=text(d.intro,72);p.visible=!!d.visible
 if(d.air!==undefined){assert(['怕冷','适中','怕热'].includes(d.air),'空调偏好只能是怕冷/适中/怕热');p.air=d.air}
 else p.air=p.air||'适中'
}
function join(s,p,id,bed){
 const r=s.rooms[id];assert(r,'房间不存在')
 assert(p.room!==id,'已在本寝室')
 const why=check(p,r,roomPeople(s,r))
 if(why)fail(why+'，请换一间试试')
 // 指定床位仅在空着时采纳，否则退到最小空床；满房时明确报错而不是无声占位。
 const slot=nextBed(s,r,bed)
 assert(slot!==null,'这间房没有空床了，请换一间')
 if(bed!==undefined&&bed!==null&&Number.isInteger(+bed)&&+bed!==slot)fail('第 '+bed+' 床已被占，请选其他床位')
 if(p.room)leave(s,p)
 p.room=id;p.mode='A';p.listed=false;p.bed=slot;r.ids.push(p.id)
}
function leave(s,p){
 const old=s.rooms[p.room]
 if(old){
  old.ids=old.ids.filter(id=>id!==p.id)
  for(const c of s.chats)if(c.room===old.id){
    c.members=c.members.filter(id=>id!==p.id);c.grants=c.grants.filter(id=>id!==p.id)
  }
 }
 p.room=null;p.bed=null
}
function canChat(s,p,c){
 return c.applicant===p.id||c.members.includes(p.id)&&p.room===c.room
}
// 截止结算：plan 分配 → A 类（自选/预置）锁定床位 → 局部搜索优化。finish 与定时截止共用，避免两处逻辑漂移。
function settle(s){
 const out=plan(s)
 for(const p of Object.values(out.people))if(p.mode==='A'&&!p.locked)p.locked=true
 polish(out,{budgetMs:300})
 // 局部搜索只交换成员、不动床位，换完必须重新发床号，否则同一间会出现两人同床。
 assignBeds(out)
 return out
}
function apply(s,p,a,d){
 const r=s.rooms[d.id]
 if(a==='reset')return baseline()
 if(a==='setup'){
   assert([4,6].includes(d.cap)&&[4,6,8].includes(d.perFloor))
   const next=baseline(d.cap,d.perFloor,!!d.tight)
   next.config.cross=!!d.cross;next.config.single=!!d.single
   return next
 }
 if(a==='pet'){assert([0,1,2,3,4].includes(d.n));p.pet=d.n;return s}
 if(activity(s,p,d))return s
 /* 社交动作(广场私聊/校闻发布):未处理返回 false,交回原流程 */
  const soc=p?socialAction(s,p,d):false
  if(soc!==false){if(soc&&soc.threadId){d.open=soc.threadId}return s}
  if(a==='socialThread'){d.open=d.threadId;return s}
 const ongoing=s.chats.find(c=>c.id===d.chat&&c.move)
 assert(!s.closed||(ongoing&&['send','permit','ask'].includes(a))||['share','unshare'].includes(a),'本轮选房已截止')
 switch(a){
  case 'settings':
    s.config.cross=!!d.cross;s.config.single=!!d.single
    assert([0,1,5,10,30,60].includes(d.minutes))
    s.config.endAt=d.minutes?Date.now()+d.minutes*60000:0;break
  case 'finish':return settle(s)
  case 'save':
    profile(p,d)
    if(p.room)assert(!check(p,s.rooms[p.room],roomPeople(s,s.rooms[p.room]).filter(x=>x!==p)),'与当前寝室有强禁区冲突，请先退房再修改')
    break
  case 'unshare':p.shared=[];break
  case 'share':{
    const peer=s.people[d.id]
    assert(peer&&peer!==p&&s.chats.some(c=>canChat(s,p,c)&&canChat(s,peer,c)),'仅可向会话中的同学分享')
    p.shared=d.on?[...new Set([...p.shared,peer.id])]:p.shared.filter(id=>id!==peer.id)
    break
  }
  case 'list':
    assert(!p.room,'入住后不能发布招募名片');p.listed=!!d.on;break
  case 'mode':
    assert(['A','B'].includes(d.mode))
    if(d.mode==='B')leave(s,p)
    p.mode=d.mode;break
  case 'join':
    assert(d.agree===true,'请先确认入住说明')
    join(s,p,d.id,d.bed);break
  case 'bed':{
    /* 入住后换床：只改本人床号，不换房、不释放房位，因此不动 room.ids 与协商会话。
       已截止由统一守卫拦下（床位锁定），这里只校验归属与目标床是否空着。 */
    assert(p.room===d.id,'只有入住本人寝室后才能换床')
    const r=s.rooms[d.id];assert(r,'房间不存在')
    const n=+d.bed
    assert(Number.isInteger(n)&&n>=1&&n<=r.cap,'床号不合法')
    assert(n!==p.bed,'你已在这张床上')
    assert(!usedBeds(s,r).has(n),'第 '+n+' 床已被占，请选其他床位')
    p.bed=n;break
  }
  case 'chat':{
    const applicant=d.person?s.people[d.person]:p
    assert(r&&r.ids.length&&r.ids.length<r.cap&&applicant&&applicant.building===r.building&&applicant.sex===r.sex&&applicant.room!==r.id,'暂不能发起协商')
    if(d.person)assert(p.room===r.id&&applicant.listed&&!applicant.room,'邀请已失效')
    const ids=r.ids.slice().sort()
    let c=s.chats.find(c=>c.room===r.id&&c.applicant===applicant.id&&c.members.slice().sort().join()===ids.join())
    if(!c){
     c={id:randomUUID(),room:r.id,applicant:applicant.id,members:ids,grants:[],request:false,messages:[]};s.chats.push(c)
    }
    if(!c.messages.length)c.messages.push({author:p.id,body:d.person?'你好！欢迎来了解一下我们寝室。':'大家好，想了解一下你们的生活习惯。',time:Date.now()})
    if(d.ask&&!d.person)c.request=true
    d.open=c.id;break
  }
  case 'send':case 'permit':case 'ask':{
    const c=s.chats.find(c=>c.id===d.chat)
    assert(c&&canChat(s,p,c),'你不在这次协商中')
    assert(s.people[c.applicant].room!==c.room,'该同学已经入住')
    if(a==='send'){
     const body=text(d.body,300);assert(body,'请先输入内容')
     c.messages.push({author:p.id,body,time:Date.now()})
    }else if(a==='ask'){assert(c.applicant===p.id);c.request=true}
    else {
     assert(c.members.includes(p.id)&&c.request,'需要成员授权')
     if(!d.on&&c.move)c.draft=false
     c.grants=d.on?[...new Set([...c.grants,p.id])]:c.grants.filter(x=>x!==p.id)
    }
    break
  }
  default:fail('操作不存在')
 }
 return s
}
const short=p=>({id:p.id,name:p.name})
/* T3 公开标签：空调属于生活习惯（与作息同级），不是敏感项；禁区/介意项/visible 分级不动。
   air 缺省时不显示标签也不显示 undefined，兼容旧数据（T1 落地前 people 无 air）。 */
function card(p,viewer){
 const tags=p.visible||p.id===viewer.id||p.shared.includes(viewer.id)
  ?[p.sleep+' 睡',p.clean+'打扫',p.study,p.social,...(p.air?[p.air]:[]),...p.likes]
  :[]
 return {...short(p),intro:p.intro,tags}
}
// 房间公开标签：只由本人主动公开的字段派生。禁区 avoid/mind、私密行为 does、
// 以及 visible=false 的成员一律不参与，避免从列表页推断他人隐私。
const tagRules=[
 ['早睡',p=>['22:30','23:00'].includes(p.sleep)],
 ['作息规律',p=>p.sleep==='23:30'],
 ['夜猫子',p=>['00:00','00:30','01:00'].includes(p.sleep)],
 ['讲卫生',p=>p.clean==='每天'],
 ['常打扫',p=>['每天','每周三次'].includes(p.clean)],
 ['爱安静',p=>p.social==='喜欢安静'],
 ['好相处',p=>p.social==='随和'],
 ['爱热闹',p=>p.social==='喜欢热闹'],
 ['泡图书馆',p=>p.study==='图书馆'],
 ['自习党',p=>p.study==='自习室']
]
function publicTags(p){
 if(p.visible===false)return []
 const out=tagRules.filter(([,f])=>f(p)).map(([t])=>t)
 for(const like of p.likes||[])if(!out.includes(like))out.push(like)
 return out.slice(0,6)
}
// 房间标签按「对当前查看者确实公开」的成员统计，取出现次数最多的若干个。
function roomTags(g,viewer){
 const count=new Map()
 for(const q of g){
  if(!(q.visible||q.id===viewer.id||q.shared.includes(viewer.id)))continue
  for(const t of publicTags(q))count.set(t,(count.get(t)||0)+1)
 }
 return [...count].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,6).map(x=>x[0])
}
function publicMates(g,viewer){
 return g.filter(q=>q.visible||q.id===viewer.id||q.shared.includes(viewer.id))
  .map(q=>({...short(q),intro:q.intro||'',tags:publicTags(q)}))
}
export function view(s,p,version,ai=false,demo=true,threadId){
 const chats=s.chats.filter(c=>canChat(s,p,c)).map(c=>({
  ...c,joined:s.people[c.applicant].room===c.room,person:card(s.people[c.applicant],p),
  members:c.members.map(id=>short(s.people[id])),
  messages:c.messages.slice(-100).map(m=>({...m,name:s.people[m.author].name}))
 }))
 const search=s.closed?[]:rank(s,p).filter(q=>s.rooms[q.id].building===p.building&&q.id!==p.room)
 const quality=search.filter(q=>!q.why&&q.match!==null).slice(0,3).map(q=>q.id)
 const audit={total:search.length,full:search.filter(q=>q.why==='床位已满').length,blocked:search.filter(q=>q.why==='强禁区冲突').length,eligible:search.filter(q=>!q.why).length}
 
 const rooms=Object.values(s.rooms).map(r=>{
  const self=r.id===p.room
  const visible=self||chats.some(c=>c.applicant===p.id&&c.room===r.id&&c.grants.length&&r.ids.every(id=>c.members.some(m=>m.id===id)))
  const g=roomPeople(s,r)
  const result=visible?summary(g):null
  return {id:r.id,floor:r.floor,no:r.no,building:r.building,cap:r.cap,used:g.length,
   /* 床位明细：只给床号是否被占、是否本人，不带姓名，供六床示意点击选床。 */
   beds:Array.from({length:r.cap},(_,i)=>({n:i+1,taken:usedBeds(s,r).has(i+1),mine:self&&p.bed===i+1})),
   why:self?'':check(p,r,g),self,visible,occupants:visible?g.map(q=>card(q,p)):[],
   tags:roomTags(g,p),mates:publicMates(g,p),result}
 })
 const activities=activityData(s,p)
 const social=socialView(s,p,{tab:'all'})
 if(threadId)social.thread=socialView(s,p,{tab:'thread',threadId}).thread
 const news=newsView(s,p).news
 const users=demo?[...activities.invites.map(i=>i.peer.id),...chats.flatMap(c=>[c.applicant,...c.members.map(m=>m.id)]),'lin','zhou','xu','le','mu','qin',...s.rooms['7-301'].ids,...s.rooms['7-302'].ids,...s.chats.filter(c=>c.applicant===p.id).flatMap(c=>c.members)]:[]
 const stats=Object.values(s.people)
 const pools=(s.config.buildings||[7,8]).map(b=>{
  const list=rooms.filter(r=>r.building===b)
  const beds=list.reduce((n,r)=>n+r.cap,0),used=list.reduce((n,r)=>n+r.used,0)
  const need=stats.filter(x=>x.building===b&&!x.room).length
  return {building:b,beds,used,need,shortfall:Math.max(0,need+used-beds),partial:list.filter(r=>r.used&&r.used<r.cap).length}
 })
 return {version,activities,me:p,fields,habits,interests,config:s.config,closed:s.closed,rooms,chats,quality,audit,ai,
    aiModel:ai?(process.env.DEEPSEEK_MODEL||'deepseek-v4-flash'):null,
    aiThinking:ai?process.env.DEEPSEEK_THINKING!=='off':false,
    social,news,
    preview:s.closed?[]:preview(s,p),trace:s.trace?.[p.id]||null,
    board:stats.filter(q=>q.listed&&!q.room&&q.building===p.building&&q.sex===p.sex).map(q=>card(q,p)),
    actors:[...new Set(users)].map(id=>({...short(s.people[id]),room:s.people[id].room})),
    pools,total:stats.length,remaining:stats.filter(q=>!q.room).length,
    assignedB:stats.filter(q=>q.room&&q.mode==='B').length}
}
/* 统一的智能体底层调用：密钥只在服务端读取，永不进前端/日志/源码。
   返回 {source,body,ok,think,ms,model,reason}；无 key / 失败 / 超时都会安全降级，不抛异常。
   reason 会原样交给前端显示，便于区分“没配密钥”“密钥无效”“额度不足”“超时”，不再一律显示规则说明。 */
export async function agentCall(messages,request=fetch,limit=600,opts={}){
 const fallback={source:'规则说明',body:'',ok:false,reason:'未配置密钥'}
 if(!process.env.DEEPSEEK_API_KEY||!Array.isArray(messages)||!messages.length)return fallback
 const model=process.env.DEEPSEEK_MODEL||'deepseek-v4-flash'
 // 思考模式默认开启：模型先推理再出结果。可用 DEEPSEEK_THINKING=off 关掉（更省钱、更快）。
 const think=opts.think!==false&&process.env.DEEPSEEK_THINKING!=='off'
 const t0=Date.now()
 const ms=()=>Date.now()-t0
 try{
  const res=await request('https://api.deepseek.com/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+process.env.DEEPSEEK_API_KEY},
   signal:AbortSignal.timeout(think?20000:9500),body:JSON.stringify({model,messages,
    stream:false,thinking:{type:think?'enabled':'disabled'},max_tokens:think?1600:320,temperature:0.2})})
  const j=await res.json().catch(()=>null)
  const msg=j?.choices?.[0]?.message||{}
  const body=typeof msg.content==='string'?plain(msg.content):''
  const rawThink=typeof msg.reasoning_content==='string'?msg.reasoning_content.trim():''
  if(!res.ok)return {...fallback,reason:res.status===401?'密钥无效':res.status===402?'账户额度不足':res.status===429?'请求过于频繁':res.status?'模型返回 '+res.status:'模型未响应',status:res.status,ms:ms()}
  if(!body)return {...fallback,reason:'模型没有返回内容',ms:ms()}
  if(body.length>limit)return {...fallback,reason:'输出过长未采用',ms:ms()}
  if(/[<>]|https?:|\d{3}/.test(body))return {...fallback,reason:'输出未通过安全校验',ms:ms()}
  return {source:'DeepSeek',body,ok:true,think:brief(rawThink),ms:ms(),model}
 }catch(err){
  const timeout=/timeout|abort/i.test(err?.name||'')||/timeout|aborted/i.test(err?.message||'')
  return {...fallback,reason:timeout?'模型响应超时':'网络不通，未能连上模型',ms:ms()}
 }
}
/* 思考摘要只用于展示，同样过一遍安全过滤：去掉标签/链接/长数字串，压缩空白后截断。 */
function brief(s){
 if(!s)return ''
 const clean=s.replace(/<[^>]*>/g,' ').replace(/https?:\/\/\S+/g,' ').replace(/\d{3,}/g,' ').replace(/\s+/g,' ').trim()
 return clean.length>220?clean.slice(0,220)+'…':clean
}
/* 模型偶发返回 Markdown 强调/标题/代码记号，前端是按纯文本渲染的，这里先规整成纯文本。
   注意：不剥离尖括号，危险标签仍由上面的安全过滤拦下。 */
function plain(s){
 return s.replace(/\*\*|__|`{1,3}/g,'').replace(/^#{1,6}\s+/gm,'').replace(/^\s*[-*]\s+/gm,'· ').replace(/\n{3,}/g,'\n\n').trim()
}
export async function explain(facts,request=fetch){
 const fallback={source:'规则说明',body:facts.join('。')+'。'}
 if(!process.env.DEEPSEEK_API_KEY||!facts.length||facts.some(x=>x.includes('未公开偏好')||x.includes('暂时没有其他室友')))return fallback
 const r=await agentCall([
  {role:'system',content:'你是新生寝室助手。只按提供的事实写两句简短温暖的中文匹配说明。不要添加人名、编号、兴趣、数值、隐私或虚构事实。只返回正文，不要 Markdown。'},
  {role:'user',content:JSON.stringify(facts)}],request,180,{think:false})   // 说明文字要求快，不占用思考预算
 if(r.ok)return {source:'DeepSeek · AI 说明',body:r.body,ms:r.ms}
 return {...fallback,source:'规则说明 · 模型暂不可用',reason:r.reason}
}
/* 智能体场景：调用方只能选场景名，system 提示词固定在服务端，防止提示词注入。 */
export const AGENT_SCENES={
 general:'你是栖遇新生社区的智能助手，用简短温暖的中文回答学生问题，不编造事实。',
 room:'你是新生寝室分配助手，只依据公开的作息、卫生、学习与兴趣偏好给出建议，不提任何人的隐私或未公开信息。',
 social:'你是校园社交助手，帮助学生破冰与找到同好，语言轻松友善，不泄露私聊内容。',
 match:'你是新生寝室社交助手。只依据提供的公开偏好事实，写两句温暖简短的中文，建议从谁开始认识。禁止添加姓名、学号、宿舍号、数值、隐私或虚构内容。只返回正文。'
}
export const agentSystem=scene=>AGENT_SCENES[scene]||AGENT_SCENES.general
/* 无密钥或模型失败时的场景化兜底：给出可操作的建议，而不是一句“暂时无法回答”。
   来源仍标为“规则说明”，不伪装成模型输出，也不编造事实。 */
export const AGENT_FALLBACK={
 general:'我暂时连不上大模型（未配置密钥），先给通用建议：选房优先看作息、卫生与空调偏好是否接近，再看兴趣有没有交集；想认识同好，用「找合拍同学」按共同兴趣找人。',
 room:'从公开偏好看，优先选作息接近、卫生习惯一致、空调偏好相同的房间。室友相处是否舒服，比房间朝向更影响日常。',
 social:'破冰可以从共同兴趣开始：聊聊最近在追的剧、常去的球场或自习室；不确定找谁，就用「找合拍同学」，它按公开偏好列出契合度高的人。',
 match:'已按公开偏好找到合拍同学，可以从共同兴趣聊起。'
}
/* 通用智能体接口：system 由服务端白名单给定（防注入），user 为调用方文本。
   供项目内其它智能体复用；输出经与 explain 相同的安全过滤。 */
export async function agentReply(system,user,request=fetch){
 const text=typeof user==='string'?user.trim().slice(0,2000):''
 const fallback={source:'规则说明',body:'暂时无法回答，请稍后再试。'}
 if(!text)return {...fallback,body:'请先输入内容。'}
 const r=await agentCall([{role:'system',content:String(system||AGENT_SCENES.general).slice(0,1500)},{role:'user',content:text}],request,600)
 if(r.ok)return {source:'DeepSeek · 智能体',body:r.body,think:r.think||'',ms:r.ms,model:r.model}
 return {...fallback,source:'规则说明（'+(r.reason||'模型暂不可用')+'）',reason:r.reason||'模型暂不可用',ms:r.ms}
}
/* action 层统一入口：调用方只能传 {scene,user}，这里校验并解析 system，防提示词注入。
   demo 与 schoolAPI 两种模式共用，保证行为一致。 */
export async function runAgent(d,request=fetch){
 assert(d.scene===undefined||Object.hasOwn(AGENT_SCENES,d.scene),'未知智能体场景')
 const text=typeof d.user==='string'?d.user.trim():''
 assert(text&&text.length<=2000,'请输入内容（不超过 2000 字）')
 const r=await agentReply(agentSystem(d.scene),text,request)
 // 降级（无 key / 超时 / 输出不合规）时换成场景化规则建议，避免只回一句“无法回答”。
 return r.source.startsWith('规则说明')?{...r,body:AGENT_FALLBACK[d.scene||'general']}:r
}
/* 合拍同学推荐：匹配列表由代码(pair)确定性算出,模型只把公开事实润色成一句温暖说明。
   推荐项 peerId 可直接用于 dmOpen；无匹配或无 key 都安全降级,不影响列表。 */
export async function matchAnswer(s,p,d,request=fetch){
 const text=typeof d.user==='string'?d.user.trim():''
 assert(text&&text.length<=2000,'请输入内容（不超过 2000 字）')
 const matches=matchPeers(s,p,5)
 const fallback={source:'规则说明',body:matches.length?'已按公开偏好找到合拍同学，可以从共同兴趣聊起。':'暂时没有可推荐的同学，可以多公开一些兴趣。'}
 if(!matches.length)return {...fallback,matches}
 const facts=matches.map(m=>m.facts.join('，'))   // 只含公开事实，不含 id/姓名/分数
 const r=await agentCall([
  {role:'system',content:AGENT_SCENES.match},
  {role:'user',content:JSON.stringify(facts)}],request,600)
 return r.ok
  ?{source:'DeepSeek · 智能体',body:r.body,matches,think:r.think||'',ms:r.ms,model:r.model}
  :{...fallback,source:'规则说明（'+(r.reason||'模型暂不可用')+'）',reason:r.reason||'模型暂不可用',matches,ms:r.ms}
}
export function app(options={}){
 // 绑定回环地址时仅服务本机；BIND/QIYU_PUBLIC 指向外部时按实际域名放行 Host，但仍做同源 Origin 校验。
 const bind=options.bind||process.env.BIND||(process.env.QIYU_PUBLIC?'0.0.0.0':'127.0.0.1')
 const loopback=bind==='127.0.0.1'||bind==='localhost'
 const handle=options.demo?null:schoolAPI({...options,profile,apply,view,explain,runAgent,matchAnswer})
 let state=options.demo?fullCampus():null,version=1
 const sessions=new Map(),inflight=new Set()
 function tick(){
  if(!state.closed&&state.config.endAt&&Date.now()>=state.config.endAt){state=settle(state);version++}
 }
 return createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'")
  const send=(status,o)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(o))}
  try{
    const host=req.headers.host
    if(loopback)assert(/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host),'仅限本机')
    if(req.headers.origin){
      let origin
      try{origin=new URL(req.headers.origin)}catch{}
      assert(origin&&origin.host===host,'跨站访问被拒绝')
    }
    const path=req.url.split('?')[0]
    if(req.method==='GET'&&Object.hasOwn(files,path)){
      const file=files[path],data=await readFile(new URL(file,import.meta.url))
      if(file==='mark.svg'||file.startsWith('vendor/'))res.setHeader('Cache-Control','private, max-age=3600')
      res.writeHead(200,{'Content-Type':mime[file.split('.').at(-1)]+'; charset=utf-8'});return res.end(data)
    }
    if(req.method!=='POST'||path!=='/api')return send(404,{error:'未找到'})
    assert(req.headers['content-type']==='application/json')
    let raw='';req.setEncoding('utf8');for await(const c of req){raw+=c;assert(raw.length<=16000)}
    const d=JSON.parse(raw),a=d.action
    assert(typeof a==='string')
    if(handle)return send(200,await handle(req.headers['x-session'],d))
    tick()
    if(sessions.size>512)sessions.delete(sessions.keys().next().value)
    let token=req.headers['x-session'],who=sessions.get(token)
    if(a==='start'){
      if(!who){token=randomUUID();sessions.set(token,'lin');who='lin'}
    }else if(!who)return send(401,{error:'演示会话已过期'})
    let p=state.people[who]||state.people.lin
    if(a==='actor'){
      assert(view(state,p,version).actors.some(x=>x.id===d.id),'不可用的演示身份')
      p=state.people[d.id];sessions.set(token,p.id)
    }else if(a==='explain'){
      assert(p.room&&d.actor===p.id&&state.closed&&d.v===version,'请先完成分配')
      assert(!inflight.has(token),'正在生成')
      inflight.add(token)
      const before=version
      try{
        const result=await explain(summary(roomPeople(state,state.rooms[p.room])).facts)
        assert(version===before&&sessions.get(token)===p.id,'本轮已变更')
        return send(200,result)
      }finally{inflight.delete(token)}
    }else if(a==='agent'){
      assert(d.actor===p.id,'身份已改变，请刷新')
      assert(!inflight.has(token),'正在生成')
      inflight.add(token)
      try{return send(200,d.scene==='match'?await matchAnswer(state,p,d):await runAgent(d))}
      finally{inflight.delete(token)}
    }else if(a==='sync'&&d.v===version&&d.actor===p.id)return send(200,{same:true})
    else if(!['start','sync'].includes(a)){
      assert(d.actor===p.id,'身份已改变，请刷新')
      if(d.v!==version)return send(409,{error:'数据已更新，请核对余位后重试'})
      const candidate=structuredClone(state)
      const next=apply(candidate,candidate.people[p.id],a,d)
      if(!next.closed)for(const x of Object.values(next.people)){
        if(!x.room&&x.mode==='A'&&!Object.values(next.rooms).some(r=>r.building===x.building&&r.sex===x.sex&&r.ids.length<r.cap))x.mode='B'
      }
      validate(next);state=next;version++
      if(a==='reset'||a==='setup'){
        for(const key of sessions.keys())sessions.set(key,'lin')
        p=state.people.lin
      }else p=state.people[p.id]
    }
    return send(200,{token,open:d.open,data:view(state,p,version,!!process.env.DEEPSEEK_API_KEY,true,['dmOpen','dmSend','socialThread'].includes(a)?d.open:undefined)})
  }catch(err){return send([401,403,409].includes(err.status)?err.status:400,{error:/^[\u4e00-\u9fa5]/.test(err.message)?err.message:'操作未完成，请检查输入'})}
 })
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||7317)
 const bind=process.env.BIND||(process.env.QIYU_PUBLIC?'0.0.0.0':'127.0.0.1')
 const server=app({...localOptions(),bind})
 server.on('error',err=>{console.error(err.code);process.exitCode=1})
 server.listen(port,bind,()=>console.log('栖遇  http://127.0.0.1:'+port))
}
