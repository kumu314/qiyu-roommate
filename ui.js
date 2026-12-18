import {roomDiagram} from './room-view.js'
import {mountSocial,mountNews} from './social-ui.js'
import {mountNewsEditor} from './news-editor.js'
/* 模块挂载约定:mountModule 通过 window['mount'+name] 查找组件 */
window.mountsocial=mountSocial
window.mountnews=mountNews
window.mountadmin=mountNewsEditor
const $=id=>document.getElementById(id),dialog=$('dialog')
const paths={
 home:'M3 10 12 3l9 7v10H3ZM10 20v-6h4v6',
 cube:'m12 2 9 5v10l-9 5-9-5V7z M3 7l9 5 9-5m-9 5v10',
 users:'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8M17 4a4 4 0 0 1 0 7m1 4q4 1 3 6',
 chat:'M5 17a9 8 0 1 1 6 3l-7 2zM8 10h8m-8 4h5',
 down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',
 plus:'M5 12h14m-7-7v14',minus:'M5 12h14',x:'m6 6 12 12m0-12L6 18',
 check:'m4 12 5 5L20 6',settings:'M4 6h8m4 0h4M4 12h2m4 0h10M4 18h10m4 0h2M12 4v4m-6 2v4m8 2v4',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M12 7a5 5 0 1 0 .01 0',
 moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
 reset:'M3 12a9 9 0 1 1 3 7M3 4v8h8',
 rotate:'M4 8a10 5 0 1 1 0 8m0 0 1 5m-1-5 5-1M12 3v9',
 pin:'M19 10q0 5-7 12Q5 15 5 10a7 7 0 1 1 14 0M12 7a3 3 0 1 0 .01 0',
 spark:'M10 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9Zm9-2v6m-3-3h6',
 bed:'M3 5v15m18 0v-7q0-3-3-3h-6v6M3 16h18M3 9h4q2 0 2 2v2H3',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
 door:'M4 21h16M6 21V4h12v17m-4-9v1',
 arrow:'M4 12h16m-7-7 7 7-7 7',send:'M3 3l18 9-18 9 3-9ZM6 12h15',
 edit:'m4 16 13-13 4 4-13 13-5 1ZM14 6l4 4',floor:'m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
 info:'M12 3a9 9 0 1 0 .01 0M12 11v5m0-9v.2',clock:'M12 7v5l3 3M12 3a9 9 0 1 0 .01 0',photo:'M3 4h18v16H3zM3 16l6-5 5 5 3-3 4 4M16 9h.1',book:'M4 5.5A2.5 2.5 0 0 1 6.5 3H11a2 2 0 0 1 2 2v16a2 2 0 0 0-2-2H6.5A2.5 2.5 0 0 0 4 20.5v-15ZM20 5.5A2.5 2.5 0 0 0 17.5 3H13a2 2 0 0 0-2 2v16a2 2 0 0 1 2-2h4.5a2.5 2.5 0 0 0 2.5-2.5v-15Z'}
function ic(name,size=19){return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'}
function e(s){return String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')}
const btn=(a,label,cl='',val='',attrs='')=>'<button type="button" class="'+cl+'" data-act="'+a+'" data-v="'+e(val)+'" '+attrs+'>'+label+'</button>'
const tool=(a,i,t)=>btn(a,ic(i),'icon','','aria-label="'+t+'" title="'+t+'"')
const petColors=['#147d74','#5f69a5','#e97834','#4787ab','#bc6883']
function bot(n=0){
 let c=petColors[n]||petColors[0]
 return `<svg viewBox="0 0 72 72" class="bot" aria-hidden="true"><ellipse cx="36" cy="65" rx="21" ry="3" fill="#164d44" opacity=".1"/><g transform="rotate(-7 36 36)"><path d="M36 17V9" stroke="${c}" stroke-width="3"/><circle cx="36" cy="8" r="4" fill="#ffb84d"/><rect x="4" y="28" width="64" height="18" rx="9" fill="${c}"/><rect x="20" y="41" width="32" height="21" rx="10" fill="${c}"/><rect x="10" y="14" width="52" height="39" rx="18" fill="white" stroke="#c5dad8" stroke-width="1.5"/><rect x="16" y="21" width="40" height="24" rx="12" fill="#16374a"/><path d="M26 30v6m20-6v6" stroke="#98ffe0" stroke-width="4" stroke-linecap="round"/><path d="M33 35q3 4 6 0" fill="none" stroke="#98ffe0" stroke-width="2"/><circle cx="36" cy="57" r="2" fill="white"/></g></svg>`
}
function face(p){return '<span class="avatar" style="--t:'+([172,21,270,202,348,42][p.name.charCodeAt(0)%6])+'">'+e(p.name.slice(-1))+'</span>'}
let s,world,tab='lobby',f=3,b=7,room='',chat='',waiting=false,toastTimer,exp=null,fallback=false,confirmAct,matchResult=null,tagPick=''
/* 选床：按房号记住点了第几床，仅在本机有效；提交选房时随 join 一起发给服务端。
   未选床也能选房，服务端会安排最小空床。 */
const bedPick={}
const light={t:12,target:12,play:false}
let lightFn=null,lightRaf=0,lightLast=performance.now(),lightDrag=0
const clamp01=x=>Math.min(1,Math.max(0,x))
const isNight=()=>light.t>=19||light.t<5.5
const fmtT=t=>{const h=((t%24)+24)%24;const m=Math.round(h*60)%60;return String(Math.floor(Math.round(h*60)/60)%24).padStart(2,'0')+':'+String(m).padStart(2,'0')}
const fallbackLight=t=>{const h=((t%24)+24)%24,day=h>=6&&h<18,dayM=Math.max(0,1-Math.abs(h-12)/6)
 const sky=day?['rgb('+(156-45*dayM|0)+','+(200-22*dayM|0)+','+(239-7*dayM|0)+')','rgb('+(234+12*dayM|0)+','+(246-3*dayM|0)+','+(255-23*dayM|0)+')']
  :h>=19||h<5.5?['rgb(15,24,54)','rgb(42,58,94)']:['rgb(91,111,168)','rgb(255,176,122)']
 return {sky,elevDeg:day?Math.round((h-6)/12*180):0,azDeg:day?Math.round((h-6)/12*180):(h>=18?180:0),day,night:h>=19||h<5.5}}
const lightInfo=t=>(lightFn||fallbackLight)(t)
let token=sessionStorage.getItem('qiyu')||''
const schoolId=()=>s.schoolId||'ZTBU'
const schools=()=>s.schools?.map(x=>({id:x.schoolId,name:x.schoolName,campus:x.campusName}))||
 [{id:'ZTBU',name:'郑州工商学院',campus:'兰考校区'}]
const schoolOf=id=>schools().find(x=>x.id===id)
const my=()=>s.me
const by=id=>s.rooms?.find(x=>x.id===id)
const cfg=()=>s?.config||{}
const schoolName=()=>cfg().schoolName||schoolOf(schoolId()).name
const campusName=()=>cfg().campusName||schoolOf(schoolId()).campus
const buildings=()=>cfg().buildings||[7,8]
/* 楼号显示：配置楼号 → 中文序数；非 1-10 的楼号回落为阿拉伯数字，DEMO 配置也能正确显示 */
const CN_NUM=['零','一','二','三','四','五','六','七','八','九','十']
const buildingName=n=>'第'+(CN_NUM[n]||n)+'号楼'
const buildingShort=n=>(CN_NUM[n]||n)+'号公寓'
const capOf=n=>{
 const r=s?.rooms?.find(x=>x.building===n)
 return r?r.cap:(cfg().cap||6)
}
/* 共享自习室：服务端 s.studyRooms 优先（{id,building,serves}），无字段时按配置楼层组本地生成兜底。
   自习室从寝室中分离：无床位、不进空床统计、不参与分配；跨层共享只列一条记录。 */
const studyFloorGroups=()=>cfg().studyFloorGroups||[[1,2],[3,4],[5,6]]
function studyRoomsFor(bn){
 if(Array.isArray(s?.studyRooms)){
  const list=s.studyRooms.filter(x=>x.building===bn)
  if(list.length)return list
 }
 return studyFloorGroups().map((g,i)=>({id:bn+'-S'+(i+1),building:bn,serves:[...(g||[])]}))
}
function servesLabel(serves){
 const a=[...(serves||[])].map(Number).filter(Number.isFinite).sort((x,y)=>x-y)
 if(!a.length)return '共享自习室'
 if(a.length===1)return a[0]+' 层'
 return a[0]+'–'+a[a.length-1]+' 层共用'
}
function studyBlock(bn,fl){
 const list=studyRoomsFor(bn)
 if(!list.length)return ''
 return '<div class="studyBlock"><div class="studyHead">'+ic('book',17)+'<strong>共享自习室</strong><span class="label">公共 · 不选床</span></div>'
  +'<div class="studyList">'+list.map(x=>{
   const serves=x.serves||[],here=serves.map(Number).includes(fl)
   return '<div class="studyItem'+(here?' here':'')+'"><div class="row spread"><strong>'+e(servesLabel(serves))+'</strong>'+(here?'<span class="hereTag">当前层</span>':'')+'</div>'
    +'<small>无床位 · 不参与选房分配 · 具体楼层以实际为准</small></div>'
  }).join('')+'</div></div>'
}
const isAdmin=()=>my()?.role==='admin'||my()?.isAdmin===true
const navItems=[['lobby','cube','选房大厅'],['board','users','学生广场'],['chats','chat','消息中心']]
function toast(msg){clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').classList.add('show');toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3200)}
function modal(title,html,cl=''){
 dialog.dataset.helper='';dialog.className=cl;dialog.innerHTML='<div class="modalTitle"><h2>'+title+'</h2>'+tool('close','x','关闭')+'</div><div class="modalBody">'+html+'</div>'
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0
}
function ask(title,body,label,fn){
 confirmAct=fn;modal(title,'<p class="summary">'+body+'</p><div class="actions">'+btn('close','取消','soft')+btn('ok',label,'primary')+'</div>','compact')
}
async function api(action,data={}){
 const r=await fetch('api',{method:'POST',headers:{'Content-Type':'application/json','X-Session':token},body:JSON.stringify({...data,action,v:data.v??s?.version,actor:s?.me?.id})})
 const j=await r.json()
 if(r.status===401){sessionStorage.removeItem('qiyu');location.reload()}
 if(!r.ok)throw Error(j.error)
 return j
}
function applyData(j){
 const next=j.data,previous=s
 if(!next||(!next.me&&!next.needsOnboarding))throw Error('学生会话无效，请重新进入')
 if(j.token){token=j.token;sessionStorage.setItem('qiyu',token)}
 s=next
 const changed=previous?.schoolId!==s.schoolId||previous?.me?.id!==s.me?.id
 if(changed){
  dialog.close();dialog.replaceChildren();confirmAct=null
  for(const mod of mountedMods.values())mod?.destroy?.()
  mountedMods.clear()
  for(const pane of document.querySelectorAll('.module-pane')){pane.replaceChildren();delete pane.dataset.mounted}
  for(const id of ['pane-main','header','sideNav','sideAdmin','hud'])$(id).replaceChildren()
  question='';lobby();exp=null;setLight(12)
  b=s.me?.building||buildings()[0];f=Math.min(3,cfg().floors||6)
 }
 if(s.needsOnboarding)return
 if(previous?.me?.room!==s.me.room||previous?.closed!==s.closed)exp=null
 if(s.closed&&(changed||!previous?.closed)){setLight(20.5);lobby(s.me.room||'')}
 if(room&&!by(room))room=''
}
async function changeSchool(id){
 if(waiting||id===schoolId())return
 waiting=true
 try{
  const j=await api('switchSchool',{schoolId:id})
  if(j.data?.schoolId!==id)throw Error('切校失败，请重试')
  applyData(j);render()
 }catch(err){entryError(err.message)}
 finally{waiting=false}
}
function entryError(message){
 const alert=$('obError')
 if(alert){alert.textContent=message;alert.focus()}
 else toast(message)
}
async function logout(){
 if(waiting)return
 waiting=true
 try{await api('logout')}catch{}
 sessionStorage.removeItem('qiyu')
 location.reload()
}
async function run(action,data={},after){
 if(waiting){toast('正在更新，请稍后再试');return}
 waiting=true
 try{
   const j=await api(action,data)
   if(action==='explain'){exp=j;toast('已更新寝室说明');return}
   applyData(j)
   dialog.close()
   if(after)after(j)
 }catch(err){if(dialog.open)dialog.close();toast(err.message==='Failed to fetch'?'未连接到本机服务，请检查启动窗口':err.message);try{applyData(await api('sync',{v:-1}))}catch{}}
 finally{waiting=false;if(s)render()}
}
function locate(id){if(!id)return;[b,f]=id.split('-').map(Number);f=Math.floor(f/100)}
function lobby(id=''){tab='lobby';chat='';room=id;if(id)locate(id)}
function selectFloor(n){lobby();f=n;render()}
/* 统一选楼（三维总览选楼回调 + 楼栋弹窗共用）：
   切楼栋 → 楼层回落到该楼真实存在的层 → 清空过期房间选择 → 回大厅渲染。
   楼栋不存在或数据未就绪时安全返回，不抛错。 */
function pickBuilding(n){
 const bn=+n
 if(!s||!Number.isFinite(bn))return
 const floors=[...new Set(s.rooms.filter(r=>r.building===bn).map(r=>r.floor))]
 if(!floors.length){toast('该楼栋暂无可用房间');return}
 b=bn
 if(!floors.includes(f))f=Math.max(...floors)
 room=''
 tab='lobby';chat=''
 render();toPanel()
}
function header(){
 $('header').innerHTML=`<div class="titleLine"><strong>${e(schoolName())}</strong><span>${e(campusName())} · 新生选房</span></div>
 <div class="controls">${btn('overview',ic('floor')+'<span>楼栋总览</span>','overview','','aria-label="楼栋总览"')}${s.role==='student'?btn('logout','退出','demo'):btn('demo',ic('settings')+'<span>演示控制</span>','demo','','aria-label="演示控制"')}${btn('profile',face(my())+'<strong>'+e(my().name)+'</strong>'+ic('down',15),'profile','','aria-label="我的资料"')}</div>`
}
function sidebar(){
 const pick=schools().map(x=>'<option value="'+e(x.id)+'"'+(x.id===schoolId()?' selected':'')+'>'+e(x.name)+'</option>').join('')
 $('schoolPick').innerHTML=pick
 $('schoolPick').value=schoolId()
 $('sideNav').innerHTML=navItems.map(([a,i,t])=>btn('tab',ic(i)+t+(a==='chats'&&s.chats.length?'<em>'+s.chats.length+'</em>':''),tab===a?'active':'',a)).join('')
  +btn('helper',ic('spark')+'问小栖','askBot')
  +btn('profile',ic('edit')+'个人资料','profile','profile')
 $('sideAdmin').innerHTML=s.role==='student'?'<a class="adminNav" href="admin" target="_blank" rel="noopener">学校管理 ↗</a>':isAdmin()?btn('admin',ic('settings')+'管理端','adminNav','','aria-label="管理端"'):''
}
/* 社交/新闻组件需要的导航:切到指定 tab,可选打开某会话 */
function navigate(name,id){
 if(!name)return
 if(name==='chats'){tab='chats';chat=id||'';room='';}
 else if(name==='board'||name==='social'){tab='board';room='';chat='';}
 else if(name==='news'){tab='news';room='';chat='';}
 else {tab=name;room='';chat='';}
 render()
 if((name==='social')&&id){
   const inst=mountedMods.get('social')
   if(inst&&typeof inst.openThread==='function'){try{inst.openThread(id)}catch{}}
 }
}
const mountedMods=new Map()
/* ctx.state 用 getter/setter:组件读到的始终是当前 s;兼容组件内部的 ctx.state=ctx.state||{} 赋值 */
const mountCtx=()=>({get state(){return s},set state(v){if(v)s=v},run,navigate,board})
function mountModule(name,pane){
 const host=$(pane),fn=window['mount'+name]
 host.hidden=name==='social'?tab!=='board':name==='news'?tab!=='news':tab!=='admin'
 if(!host.hidden){
   if(typeof fn==='function'){
     if(!host.dataset.mounted){
       try{const inst=fn(host,mountCtx());mountedMods.set(name,inst);if(inst&&typeof inst.mount==='function')inst.mount();host.dataset.mounted='1'}
       catch(err){host.innerHTML='<div class="empty">'+e(name)+' 组件加载失败：'+e(err.message)+'</div>'}
     }else{
       const inst=mountedMods.get(name)
       if(inst&&typeof inst.render==='function'){try{inst.render()}catch(err){console.warn(name+' 刷新失败',err)}}
     }
   }else host.innerHTML='<div class="empty">'+bot(my().pet)+'<p>'+e(name==='social'?'学生广场 / 私聊':name==='news'?'学校新闻':'管理端')+'组件待队友接入</p></div>'
 }
}
function hud(){
 document.body.classList.toggle('night',isNight())
 const here=s.rooms.filter(r=>r.building===b)
 const available=here.reduce((n,r)=>n+r.cap-r.used,0)
 const floors=[...new Set(here.map(r=>r.floor))].sort((x,y)=>y-x)
 $('hud').innerHTML=`<div class="heroText">
 <small class="status"><i></i>${s.closed?'分配已结束':'选房开放中'}<span id="timer"></span></small>
 ${btn('building',buildingShort(b)+ic('down',23),'building')}
 <div class="sub">${ic('pin',16)}${e(campusName())} · 新生社区<span>/</span>${capOf(b)} 人间<span>/</span>余 ${available} 床</div></div>
 <div id="floors">${floors.map(n=>btn('floor',n+'<span>F</span>',n===f?'selected':'',n,'aria-label="'+n+'楼" aria-pressed="'+(n===f)+'"')).join('')}</div>
 <div class="topTools"><div class="lightStack">${btn('light','<span id="lightIcon" data-n="'+(isNight()?'1':'')+'">'+ic(isNight()?'moon':'sun',17)+'</span><span id="lightLabel">'+fmtT(light.t)+'</span>','lightBtn','','aria-label="采光控制" title="采光控制 · 当前 '+fmtT(light.t)+'"')}<svg class="compass" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" fill="#ffffffd9" stroke="#d8e4e0"/><text x="22" y="10.5" text-anchor="middle" font-size="8" font-weight="700" fill="#c95f2f" font-family="Arial">北</text><text x="22" y="37" text-anchor="middle" font-size="8" font-weight="700" fill="#587076" font-family="Arial">南</text><text x="34.5" y="25.7" text-anchor="middle" font-size="8" font-weight="700" fill="#587076" font-family="Arial">东</text><text x="9.5" y="25.7" text-anchor="middle" font-size="8" font-weight="700" fill="#587076" font-family="Arial">西</text><g id="compassNeedle" style="transform-origin:22px 22px"><polygon points="22,7.5 25,22 22,19.8 19,22" fill="#d9793e"/><polygon points="22,36.5 25,22 22,24.2 19,22" fill="#587076"/><circle cx="22" cy="22" r="1.7" fill="#193a3d"/></g></svg></div></div>
 <div class="bottomTools">
 <div class="toolbar">${fallback?'实景参考 · 点击楼层选房':tool('minus','minus','缩小')+tool('plus','plus','放大')+'<span></span>'+tool('turn','rotate','转动 90 度')+tool('home','reset','重置视角')}</div>
 <div class="hint">${fallback?'':ic('rotate',17)+'拖动旋转 · 点击楼层'}</div>
 <div class="sample">校园原型 · 模拟数据</div></div>`
 world?.update(s,f,b,isNight(),room);tick()
 world?.light?.(light.t)
 setCompass(world?.view?.()??0)
}
function tags(values){return '<div class="tags">'+values.map(v=>'<span>'+e(v)+'</span>').join('')+'</div>'}
function card(p){
 return `<div class="student"><div class="row">${face(p)}<strong>${e(p.name)}</strong></div><p>${e(p.intro)}</p>${tags(p.tags.length?p.tags:['习惯未公开'])}</div>`
}
function back(a='back'){return btn(a,ic('left',16)+'返回','back')}
function heading(a,badge=''){return '<div class="row spread"><h2>'+a+'</h2>'+badge+'</div>'}
function empty(text){return '<div class="empty">'+bot(my().pet)+'<p>'+text+'</p></div>'}
let question='',scope='全校',game='篮球',time='不限时段'
/* 合拍同学：推荐由服务端 pair() 确定性计算，模型只润色公开事实；
   结果单独存放，不走 applyData，避免污染选房 state。 */
async function askMatch(q='找合拍同学'){
 if(matchResult&&matchResult._loading)return
 matchResult={_loading:true,source:'小栖正在思考…',body:'先按公开偏好算出候选，再让模型想一遍怎么开口。',matches:[],think:''}
 if(dialog.open)campusHelper('找合拍同学')
 try{
   const j=await api('agent',{scene:'match',user:q})
   matchResult=j
 }catch(err){matchResult={source:'规则说明',body:err.message,matches:[]}}
 if(dialog.open)campusHelper('找合拍同学')
 else toast('已找到 '+(matchResult.matches?.length||0)+' 位合拍同学')
}
/* 自由提问：关键词规则没有命中时交给智能体（scene=general）。
   同样先渲染“思考中”，模型返回后连同思考摘要一起刷新。 */
let agentAnswer=null
async function askAgent(q){
 const key=(q||'').trim().slice(0,80),started=Date.now()
 if(agentAnswer&&agentAnswer._loading&&agentAnswer.q===key)return
 agentAnswer={q:key,_loading:true,source:'小栖正在思考…',body:'正在理解你的问题，想一想再回答。',think:''}
 if(dialog.open)campusHelper(key)
 try{
   const j=await api('agent',{scene:'general',user:key})
   agentAnswer={q:key,...j,elapsed:Date.now()-started}
 }catch(err){agentAnswer={q:key,source:'规则说明',body:err.message,think:'',matches:[]}}
 if(dialog.open)campusHelper(key)
}
function aiBadge(r){
 if(!r||r._loading)return ''
 if(r.source&&r.source.startsWith('DeepSeek')){
   const t=r.ms?(' · 思考 '+(r.ms/1000).toFixed(1)+' s'):''
   return '<span class="label">'+e(r.source)+t+'</span>'
 }
 return '<span class="label">'+e(r.source||'规则说明')+'</span>'
}
function thinkBox(r){
 if(!r||r._loading||!r.think)return ''
 return '<details class="quiet"><summary>小栖的思考过程（模型推理，仅供查看）</summary><p>'+e(r.think)+'</p></details>'
}
const para=t=>e(t||'').replace(/\n/g,'<br>')
function matchPanel(){
 const r=matchResult
 if(!r)return '<p class="quiet">按公开兴趣与作息，为你找出最合拍、且能直接私聊的同学。点一下开始。</p>'+btn('askMatch','找找合拍同学','primary wide','找合拍同学')
 const list=r.matches||[]
 let h='<div class="reason"><div class="row spread"><strong>'+(String(r.source||'').startsWith('DeepSeek')?'小栖的回答':e(r.source||'规则说明'))+'</strong>'+aiBadge(r)+'</div><p>'+para(r.body)+'</p>'+thinkBox(r)+'<p class="quiet">推荐由公开偏好算出，只含共同兴趣等信息；点「私聊」即可直接发起会话。</p></div>'
 h+=btn('askMatch',r._loading?'正在思考…':'重新推荐','soft','找合拍同学')
 h+=list.map(m=>'<div class="student"><div class="row spread"><div class="row">'+face({name:m.name||'? '})+'<b>'+e(m.name||'同学')+'</b><span class="label">'+e(m.score)+' 分</span></div>'+btn('dmPeer','私聊','soft',m.peerId)+'</div><p>共同兴趣：'+e((m.commonLikes||[]).join('、')||'—')+'</p></div>').join('')
 if(!list.length&&!r._loading)h+='<p class="quiet">暂时没有可推荐的同学，可以多公开一些兴趣。</p>'
 return h
}
function agentPanel(q){
 const r=agentAnswer
 if(r&&r.q===q)return '<div class="reason"><div class="row spread"><strong>'+(String(r.source||'').startsWith('DeepSeek')?'小栖的回答':e(r.source||'规则说明'))+'</strong>'+aiBadge(r)+'</div><p>'+para(r.body)+'</p>'+thinkBox(r)+'</div>'
 return '<div class="reason"><strong>小栖正在思考…</strong><p>这个问题不在关键词里，已交给智能体，想一想再回答。</p></div>'
}
function campusHelper(q=''){
 question=q.trim().slice(0,80)
 const p=my(),a=s.activities
 let answer=''
 const options=(arr,value)=>arr.map(t=>'<option '+(t===value?'selected':'')+'>'+e(t)+'</option>').join('')
 const requested=a.games.find(k=>question.includes(k))||(/球友|打球/.test(question)?'篮球':/队友|比赛|黑客松/.test(question)?'竞赛':'')
 const askLine='<form id="helper"><input name="q" aria-label="问小栖" maxlength="80" placeholder="试试「周六下午找个篮球搭子」" value="'+e(question)+'" required><button class="primary">查询</button></form>'
 const quick=['找合拍同学','找篮球搭子','找竞赛队友','查看邀约','换寝申请','选房建议','我的活动卡']
 const actions='<div class="actions quick">'+quick.map(t=>btn('helper',t,'soft',t)).join('')+'</div>'
 if(/查看邀约|我的邀请|收件箱/.test(question)){
   answer='<h3>活动邀约</h3>'+a.invites.map(i=>{
    const got=p.id===i.to
    return '<div class="student"><strong>'+e(i.peer.name)+' · '+i.game+' · '+i.time+'</strong><p>'+(i.accepted?'双方已约好':got?'邀请你一起参加':'等待对方回应')+'</p><div class="actions">'+(!i.accepted&&got?btn('yesMeet','接受','primary',i.id):'')+btn('noMeet',i.accepted?'取消邀约':got?'婉拒':'撤回','soft',i.id)+'</div></div>'
   }).join('')
   if(!a.invites.length)answer+='<p>还没有活动邀约。找一位同学发出邀请吧。</p>'
 }else if(/我的活动卡|发布活动|找人约/.test(question)){
   const post=p.post,g=post?.game||game
   answer='<h3>我的活动卡</h3><p class="quiet">发布后同校同学可看到昵称、活动、时段和所在楼层。修改或下架将结束这张卡收到的邀约。选房偏好与活动卡独立。</p><form id="activityEdit"><div class="selects"><select name="game" aria-label="活动">'+options(a.games,g)+'</select><select name="time" aria-label="时间">'+options(a.times,post?.time)+'</select><select name="role" aria-label="分工">'+options(a.roles[g],post?.role)+'</select></div><button class="primary wide">'+(post?'更新活动卡':'公开发布')+'</button></form>'+(post?btn('hidePost','撤下我的活动卡','textBtn wide'):'')
 }else if(/换寝|换宿舍|搬寝/.test(question)){
  answer='<h3>换寝意向</h3>'
  if(!s.closed||!p.room)answer+='<p>已有正式床位后才能申请换寝。当前可先查看选房建议。</p>'
  else{
    const list=a.targets.slice(0,3)
    answer+='<p class="quiet">已排除满房、空房、原寝室和强禁区冲突。以下按你的生活偏好排序。先申请查看，再征询在寝成员意向；全员同意并授权后可确认搬入空床，目标床位须为空。</p>'
    answer+=list.map(id=>{const r=by(id);return btn('transfer','<strong>'+r.building+' 号楼 · '+r.no+'</strong><span>余 '+(r.cap-r.used)+' 床 · 发起协商</span>'+ic('right',15),'recommend',id)}).join('')||'<p>本楼没有合适的在住寝室，请联系老师协调。</p>'
  }
 }else if(/合拍|合得来|志同道合|认识谁|聊得来/.test(question)){
   answer='<h3>合拍同学</h3>'+matchPanel()
 }else if(requested){
  game=requested
  scope=/本层|这层|同层|这个楼层|本楼层/.test(question)?'本层':/同楼|本楼/.test(question)?'本楼':'全校'
  time=a.times.find(t=>question.includes(t))||'不限时段'
  const current=p.room?by(p.room):null,building=current?.building||p.building,floor=current?.floor||f
  const find=a.peers.filter(x=>x.game===game&&(scope==='全校'||x.building===building&&(scope==='本楼'||x.floor===floor))&&(time==='不限时段'||time===x.time))
  const near=x=>x.building===building?(x.floor===floor?2:1):0
  find.sort((a,b)=>near(b)-near(a)||a.id.localeCompare(b.id))
  answer='<div class="selects" id="searchFilters"><select aria-label="活动" name="game">'+options(a.games,game)+'</select><select aria-label="范围" name="scope">'+options(['本层','本楼','全校'],scope)+'</select><select aria-label="时段" name="time">'+options(['不限时段',...a.times],time)+'</select></div>'
  answer+='<div class="reason"><strong>找到 '+find.length+' 位同学</strong><p>只查同校主动发布的活动卡。按活动和时段筛选，同层优先。'+(scope==='本层'?'参照 '+building+' 号楼 '+floor+' 层。':'')+'</p></div>'
  answer+=find.map(x=>{
    const iv=a.invites.find(i=>i.peer.id===x.id&&i.game===game&&i.time===x.time)
    return '<div class="student"><div class="row spread"><div class="row">'+face(x)+'<b>'+e(x.name)+'</b></div>'+(iv?btn('helper',iv.accepted?'已约好':'查看邀约','textBtn','查看邀约'):btn('meet','邀请','soft',x.id))+'</div><p>'+x.role+' · '+x.time+' · '+x.building+' 号楼 '+(x.floor?x.floor+' 层':'未选房')+'</p></div>'
  }).join('')||'<p>这个范围暂时没有人发布。可以扩大范围或发一张活动卡。</p>'
 }else if(/禁区|选房|室友|安静|推荐|匹配|作息/.test(question)){
   advisor();return
 }else if(/换装|外观|形象/.test(question)){
   showPets();return
 }else if(question){
   /* 按本校真实房号查找：提取数字，匹配当前楼任一房间的 no（支持 335 等任意配置房号） */
   const nums=question.replace(/[^\d\s-]/g,' ').split(/[\s-]+/).filter(x=>/^\d+$/.test(x))
   const hit=nums.map(n=>s.rooms.find(r=>r.building===b&&String(r.no)===n)).find(Boolean)
     ||nums.map(n=>by(b+'-'+n)).find(Boolean)
   if(hit){dialog.close();lobby(hit.id);render();toPanel();return}
   /* 关键词规则没命中：真正调用智能体（此前这里只回一段固定文案，模型从未被调用）。 */
   answer=agentPanel(question)
   if(!agentAnswer||agentAnswer.q!==question)setTimeout(()=>askAgent(question),0)
 }else answer='<div class="robot">'+bot(p.pet)+'<div><strong>你好，'+e(p.name)+'。</strong><p>想从哪里开始？问我房号、找队友，或者看看分配依据。</p></div></div>'
 const foot=s.ai
  ?'<p class="quiet">智能体：'+e(s.aiModel||'DeepSeek')+(s.aiThinking?' · 思考模式':'')+' · 关键词未命中时交给模型作答 · 只有明确点击才会发送邀请或申请。</p>'
  :'<p class="quiet">本机关键词查询 · 服务端未配置密钥，当前为规则说明 · 只有明确点击才会发送邀请或申请。</p>'
 modal('问小栖',askLine+actions+answer+foot)
 dialog.dataset.helper='yes'
}
function moveActions(c,own,r){
 const count=c.consent.length,agreed=c.consent.includes(my().id),free=Math.max(0,r.cap-r.used)
 if(c.joined)return '<div class="reason"><strong>换寝已生效</strong><p>申请人已入住 '+r.no+'，原床位已释放。</p></div>'
 if(!own)return '<div class="reason"><strong>换寝意向 · '+count+' / '+c.members.length+'</strong><p>全员同意并授权查看后，申请人可确认搬入空床；查看权限需单独授予。</p>'+btn('agreeMove',agreed?'撤回换寝意向':'同意换寝意向','soft wide',agreed?'off':'on')+'</div>'
 const ready=count===c.members.length&&r.visible
 return '<div class="reason"><strong>换寝意向 · '+count+' / '+c.members.length+'</strong><p>目标寝室全员表达意向并授权查看后可确认搬入，目标床位须为空。</p>'+(c.draft?(free?btn('moveIn','确认换寝 · 搬入空床','primary wide'):'<p>目标床位已被占用，暂时无法搬入。</p>')+btn('draftFile','查看申请草稿'+(free?'':'（未生效）'),'soft wide'):ready?btn('draftMove','生成申请草稿','primary wide'):'')+'</div>'
}
function moveDraft(c){
 if(!c?.draft||my().id!==c.applicant)return
 const old=by(my().room),target=by(c.room)
 const body=['换寝意向申请 · 模拟草稿','申请人　'+my().name,'原寝室　'+old.building+' 号楼 '+old.no,'意向寝室　'+target.building+' 号楼 '+target.no,'意向确认　'+c.consent.length+' / '+c.members.length+' 位目标寝室成员','状态　协商已达成 · 草稿本身不改变床位，确认换寝后立即生效','用途　模拟流程，不是学校正式表格'].join('\n')
 modal('换寝申请草稿','<p style="white-space:pre-line;line-height:2">'+e(body)+'</p><a class="primary wide" href="data:text/plain;charset=utf-8,'+encodeURIComponent(body)+'" download="换寝意向-模拟草稿.txt">另存草稿</a>')
}
function showPets(){
 modal('小栖的外观','<p>你的形象只对你可见。</p><div class="pets">'+petColors.map((_,i)=>btn('skin',bot(i),i===my().pet?'chosen':'',i,'aria-label="样式'+(i+1)+'"')).join('')+'</div>','compact')
}


/* ---------- 小栖的执行步骤 ----------
   只展示服务端已返回的 audit / preview / trace，以及每间房自带的 why。
   前端不重算房源、不展示他人未公开的习惯，也不编造模型思考过程。 */
const ruleLine='先满足硬性条件，再按作息、卫生、学习地点、社交算契合度，兴趣加分、介意项扣分，同楼优先并兼顾余床利用。'
const roomNos=(list,limit=3)=>list.slice(0,limit).map(r=>r.no).join('、')+(list.length>limit?' 等 '+list.length+' 间':'')
const stepList=items=>'<ol class="steps">'+items.map(([t,b,extra])=>'<li><b>'+t+'</b><p>'+b+'</p>'+(extra?'<small>'+extra+'</small>':'')+'</li>').join('')+'</ol>'
function stepsHead(tag){return '<div class="stepsHead">'+ic('spark',16)+'<strong>小栖的执行步骤</strong><span class="stepsTag">'+tag+'</span></div>'}
/* 截止前：满房与强禁区逐条来自服务端 why，计数与 audit 交叉核对后如实标注 */
function stepsBefore(p){
 const a=s.audit
 const mine=s.rooms.filter(r=>r.building===p.building&&r.id!==p.room)
 const full=mine.filter(r=>r.why==='床位已满'),blocked=mine.filter(r=>r.why==='强禁区冲突'),ok=mine.filter(r=>!r.why)
 const live=ok.filter(r=>r.used>0)
 const same=a.total===mine.length&&a.full===full.length&&a.blocked===blocked.length&&a.eligible===ok.length
 const items=[
  ['01 · 圈定范围','本校同组、'+buildingShort(p.building)+'，共 '+mine.length+' 间可查（不含你现在的房间）。',''],
  ['02 · 满房排除',full.length?'已满 '+full.length+' 间，余床为 0，不再进入候选。':'没有满房，全部继续检查。',full.length?'−'+full.length+' → 剩 '+(mine.length-full.length)+' 间':''],
  ['03 · 强禁区排除',blocked.length?'有 '+blocked.length+' 间至少一方触碰强禁区，无论余床多少都排除。':'没有触发强禁区冲突的寝室。',blocked.length?roomNos(blocked)+' · 只报房号，不展示对方未公开的习惯':''],
  ['04 · 剩余候选',ok.length+' 间进入排序，其中 '+live.length+' 间已有在住成员。','空寝室没有室友可参考，只用于补位'],
  ['05 · 排序依据',ruleLine,'当前推荐：'+(s.quality.map(id=>by(id)?.no).filter(Boolean).join(' / ')||'暂无合适寝室')]
 ]
 return '<div class="steps">'+stepsHead('规则计算 · 非模型思考')+stepList(items)+
  '<p class="stepsCheck '+(same?'ok':'bad')+'">'+(same?'✓ 核对一致：':'≠ 计数不一致，请刷新：')+a.full+' 满房 + '+a.blocked+' 强禁区 + '+a.eligible+' 可选 = '+a.total+' 间</p></div>'
}
/* 截止后：只用 trace（当时的可选数与首选）与本人房间得分，不复用已归零的 audit */
function stepsAfter(p){
 const t=s.trace,r=by(p.room),items=[]
 if(!p.room)return '<div class="steps">'+stepsHead('规则计算 · 非模型思考')+stepList([
  ['01 · 截止时状态','截止时没有满足硬性条件的床位，已转入待协调。',''],
  ['02 · 规则边界','系统不会为了让人入住而绕过满房或强禁区，需要老师人工协调。','']
 ])+'</div>'
 if(p.mode==='A')items.push(['01 · 截止时状态','你在截止前自选了 '+r.no+' 室，系统只填补余位，不改你的床位。',''])
 else{
  items.push(['01 · 截止时状态','你在截止前选择系统托管，截止后按规则补位。',''])
  if(t)items.push(['02 · 当时可选','轮到处理你时，本楼有 '+t.count+' 间满足硬性条件（未满房、无强禁区冲突）。',t.first?'规则排首位：'+(by(t.first)?.no||'—')+' 室':''])
  items.push(['03 · 落位结果',t&&t.first&&t.first!==r.id?'首位不是 '+r.no+' 室：为减少落单或让出被占床位，系统调整了托管选择，最终 '+r.no+' 室。':'最终分配 '+r.no+' 室'+(r.result?.score!=null?'，与在住成员的契合度 '+r.result.score+' 分':'')+'。',''])
 }
 if(p.mode==='A')items.push(['02 · 结果说明','自选房间不等于自选室友，截止后空床由系统补齐。',r.result?.score!=null?'与现有室友的契合度 '+r.result.score+' 分':''])
 return '<div class="steps">'+stepsHead('规则计算 · 非模型思考')+stepList(items)+'</div>'
}
/* 偏好预演：直接读服务端 preview，展示改一项之后候选的增减与进出房号 */
function previewBlock(){
 const a=s.audit
 const airRows=airPreviewHint()
 if(!s.preview.length&&!airRows)return ''
 const rows=s.preview.map(t=>{
  const delta=t.total-a.eligible
  const list=t.ids.map(id=>by(id)).filter(Boolean)
  const tail=list.length?(t.hard?'失去 ':'新增 ')+roomNos(list)+(t.ids.length>list.length?'':'') :'候选不变'
  return '<div class="pvRow"><span class="pvH">'+e(t.h)+'</span><span class="pvDir">改设为'+(t.hard?'强禁区':'介意项')+'</span><b class="'+(delta<0?'down':delta>0?'up':'')+'">'+a.eligible+' → '+t.total+'</b><small>'+tail+'</small></div>'
 }).join('')
 return '<div class="reason pv"><strong>如果我改了主意呢？</strong><p>每次只试改一项，你的原偏好和当前床位都保留。数字是改完之后还能选的房间数。</p>'+rows+airRows+
  '<small>常见演示：把「夜间语音」从介意项改设为强禁区，301 会从候选里消失；把空调从怕热改成怕冷，排斥与加入的房间会即时列出。</small></div>'
}
/* T3 预演空调闭环：优先渲染服务端 preview 中的 air 项（kind==='air' / h==='空调' / field==='air'）；
   后端 T1 未落地时，用本地“空调草稿”提示去编辑偏好，不改原偏好、不在前端算分。 */
function airPreviewHint(){
 const p=my(),cur=AIR_VALUES.includes(p.air)?p.air:AIR_DEFAULT
 const airItems=(s.preview||[]).filter(t=>t&&(t.kind==='air'||t.h==='空调'||t.field==='air'))
 if(airItems.length){
  return airItems.map(t=>{
   const baseline=(t.before??s.audit?.eligible??0),after=(t.total??baseline)
   const delta=after-baseline
   const from=t.from||cur,to=t.to||(AIR_VALUES.find(x=>x!==from)||AIR_DEFAULT)
   return '<div class="pvRow"><span class="pvH">空调偏好</span><span class="pvDir">'+e(from)+' → '+e(to)+'</span><b class="'+(delta<0?'down':delta>0?'up':'')+'">'+e(String(baseline))+' → '+e(String(after))+'</b><small>'+(t.note||'候选房间已按空调偏好重新计算')+'</small></div>'
  }).join('')
 }
 return '<div class="pvRow airDraft"><span class="pvH">空调偏好</span><span class="pvDir">'+e(cur)+' → 怕冷</span><small>在「编辑我的偏好」里切换空调，保存后推荐会按新偏好重算</small></div>'
}
function advisor(){
 const a=s.audit,p=my()
 if(s.closed){
   const r=p.room?by(p.room):null
   return modal('小栖 · 分配回顾',`<div class="robot">${bot(p.pet)}<div><strong>${r?'你住进了 '+r.no+' 室':'暂时没有合适床位'}</strong><p>${r?(p.mode==='B'?'系统在可选房间中计算了生活习惯的契合度。':'你选择的床位已锁定，系统只填补余位。'):'请联系学校协调，系统不会绕过强禁区。'}</p></div></div>
   <h3>本轮分配</h3><p>已锁定 ${s.total-s.remaining-s.assignedB} 个自选床位，系统补位 ${s.assignedB} 人，待协调 ${s.remaining} 人。</p>${r?result(r):''}
   ${stepsAfter(p)}`)
 }
 const options=s.quality.map(id=>by(id))
 modal('小栖 · 选房建议',`<div class="robot">${bot(p.pet)}<div><strong>我查了同楼的 ${a.total} 间候选寝室</strong><p>已满 ${a.full} 间，强禁区排除 ${a.blocked} 间，还可选择 ${a.eligible} 间。以下只推荐已有成员的房间。</p></div></div>
 <h3>你的匹配条件</h3>${tags([p.sleep+' 入睡',p.clean+'打扫',p.social,...p.likes])}
 <p class="quiet">强禁区 · ${p.avoid.join('、')||'无'}<br>介意项 · ${p.mind.join('、')||'无'}</p>
 ${stepsBefore(p)}
 ${previewBlock()}
 ${options.map((r,i)=>btn('jump','<b>0'+(i+1)+'</b><strong>'+r.no+' 室</strong><span>余 '+(r.cap-r.used)+' 床</span>'+ic('right',16),'recommend',r.id)).join('')||'<p>暂无有室友的候选寝室，可查看空房或等待调剂。</p>'}
 <p class="quiet">以上步骤均由代码执行，推荐不占床；查看寝室详情仍需在寝成员授权。</p>
 ${btn('profile','调整我的偏好','primary wide')}`)
}
document.addEventListener('change',ev=>{
 const k=ev.target.name
 if(ev.target.closest('#obForm')){
   if(['ob_avoid','ob_mind'].includes(k)&&ev.target.checked){
     const alt=k==='ob_avoid'?'ob_mind':'ob_avoid'
     for(const item of document.querySelectorAll('#obForm input[name="'+alt+'"]'))if(item.value===ev.target.value)item.checked=false
   }
   updateObCard();return
 }
 if(ev.target.id==='schoolPick'){
   const to=ev.target.value
   if(to===schoolId())return
   ev.target.value=schoolId()
   ask('切换到 '+e(schoolOf(to).name)+'？','本校档案和选房记录会保留在本次会话中。首次进入另一所学校需单独建档。','确认切校',()=>changeSchool(to))
   return
 }
 if(ev.target.closest('#searchFilters')){
   const [g,range,hour]=[...$('searchFilters').querySelectorAll('select')].map(x=>x.value)
   campusHelper(range+'找'+g+' · '+hour);return
 }
 if(ev.target.closest('#activityEdit')&&k==='game'){
   $('activityEdit').elements.role.innerHTML=s.activities.roles[ev.target.value].map(x=>'<option>'+x+'</option>').join('');return
 }
 if(['avoid','mind'].includes(k)&&ev.target.checked){
   const alt=k==='avoid'?'mind':'avoid'
   for(const item of document.querySelectorAll('#profileEdit input[name="'+alt+'"]'))if(item.value===ev.target.value)item.checked=false
 }
})
function grid(){
 const all=s.rooms.filter(r=>r.building===b&&r.floor===f)
 const pool=[...new Set(all.flatMap(r=>r.tags||[]))].sort((a,c)=>a.localeCompare(c,'zh'))
 if(tagPick&&!pool.includes(tagPick))tagPick=''
 const list=tagPick?all.filter(r=>(r.tags||[]).includes(tagPick)):all
 const free=list.reduce((n,r)=>n+r.cap-r.used,0),p=my()
 const path=p.room?'已入住 '+by(p.room).no:s.closed?'待协调':p.mode==='A'?'自主选房':'系统托管'
 let note=b!==p.building?'其他楼栋可以浏览。你的分组在'+buildingShort(p.building)+'。':s.closed?(p.room?'分配已完成，来看看你的室友和匹配理由。':'没有符合硬性条件的床位，已转入待协调。'):p.room?'截止前可改选或转为托管，空位由系统补齐。':p.mode==='B'?'已加入托管池，截止后查看结果。你也可以在截止前自己选房。':'选个有空床的房间和室友聊聊，也可以交给我来匹配。'
 const modeBar=(b===p.building&&!s.closed&&!p.room)
  ?`<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 12px;padding:12px 14px;border-radius:12px;background:linear-gradient(135deg,#e8f5f1,#f4fbf8);border:1px solid #cfe8e1">
     <div style="flex:1;min-width:0"><div style="font-size:11.5px;letter-spacing:.5px;color:#5c7a76">选房方式 · ${p.mode==='B'?'系统托管':'自主选房'}</div><div style="font-size:13px;color:#36535b;margin-top:2px">${p.mode==='B'?'截止后按你的偏好自动分配床位与室友':'自己挑房间，或交给系统帮你分配'}</div></div>
     ${btn('mode',p.mode==='B'?'改为自主选房':ic('spark',15)+'交给系统托管分配','primary',p.mode==='B'?'A':'B','style="white-space:nowrap"')}
    </div>`
  :''
 const filterBar=pool.length?`<div class="tagFilter"><span>按室友习惯筛选</span><div class="tagOpts">${btn('tagPick','全部','chip'+(tagPick?'':' on'),'')}${pool.map(t=>btn('tagPick',e(t),'chip'+(tagPick===t?' on':''),t)).join('')}</div><small>标签来自室友主动公开的信息</small></div>`:''
 return `<div class="floorHead">${heading(f+' 层房间', '<span class="label">'+path+'</span>')}
 <div class="sub">共 ${list.length} 间 <span>·</span> ${free} 个空床位${tagPick?' · 已筛选“'+e(tagPick)+'”':''}</div></div>
 ${modeBar}
 ${filterBar}
 <div class="roomGrid">${list.map(r=>{
   const left=r.cap-r.used
   const tags=(r.tags||[]).slice(0,4).map(t=>'<span>'+e(t)+'</span>').join('')
   return btn('room',`<div class="row spread"><strong>${r.no}</strong><span>${r.self?'我的':!left?'已满':'余 '+left+' 床'}</span></div>
   ${tags?'<div class="roomTags">'+tags+'</div>':''}
   <div class="pips">${Array.from({length:r.cap},(_,i)=>'<i class="'+(i<r.used?'taken':'')+'">'+ic('bed',17)+'</i>').join('')}</div>`,'roomTile '+(r.self?'mine':left?'':'full'),r.id,'aria-label="'+r.no+' 房间"')
 }).join('')}</div>
 <div class="legend"><i></i>空床位<i></i>已占用</div>
 ${p.air?'':'<div class="airNotice" style="display:flex;gap:7px;align-items:center;flex-wrap:wrap;min-width:0;margin:10px 0;padding:9px 11px;border-radius:10px;background:var(--soft,#f1f3f9);color:var(--muted,#667);font-size:13px"><span>空调偏好未填写，按适中参与匹配。填写后可改善最弱一对与推荐。</span>'+btn('profile','现在设置','soft')+'</div>'}
 ${studyBlock(b,f)}
 <div class="panelFoot">
 <div class="robot">${btn('pet',bot(p.pet),'pet','','aria-label="装扮小栖"')}<div><div class="row spread"><strong>小栖</strong>${btn('advisor',(s.closed?'分配回顾':'选房建议')+ic('right',13),'tiny')}</div><p>${note}</p></div></div>
 ${b!==p.building?btn('changeBuilding','回到'+buildingShort(p.building),'primary wide',p.building):p.room?btn('room',ic('home')+'查看我的寝室 '+by(p.room).no,'primary wide',p.room):s.closed?btn('advisor','查看本轮分配','primary wide'):btn('mode',ic('spark')+(p.mode==='B'?'改为自主选房':'交给系统托管分配'),'primary wide',p.mode==='B'?'A':'B')}
 ${btn('profile',ic('edit',16)+'编辑我的偏好','textBtn wide')}</div>`
}
function result(r){
 const o=r.result
 if(!o)return ''
 const facts=Array.isArray(o.facts)?o.facts:[],gaps=Array.isArray(o.gaps)?o.gaps:[]
 const body=(facts.length?facts:gaps).join('。')||'分组符合硬性约束。'
 const desc=r.self&&s.closed&&exp?exp:{source:'规则说明',body:body+'。'}
 /* 最弱一对：weak 必须是两名有效成员且 min 有数值才显示；null/缺字段一律隐藏，绝不显示 "null"。
    weak 只有 {id,name}，用不到学生对象，避免带出 avoid/mind/does。窄屏用 flex-wrap 防溢出。 */
 const weak=Array.isArray(o.weak)&&o.weak.length===2&&o.weak[0]&&o.weak[1]?o.weak:null
 const weakLine=weak&&typeof o.min==='number'
  ?'<p class="weakLine" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;min-width:0;margin:6px 0">'+ic('spark',14)+'<span>最弱一对 <b>'+o.min+'</b> 分 · '+e(weak[0].name)+' 与 '+e(weak[1].name)+'</span></p>'
  :''
 /* 评分依据：标签数组与分数须一一对应才渲染，scores.length !== 7 时自动降级（6 项用旧标签，其他长度不显示），不崩、不错位。 */
 const scores=Array.isArray(o.scores)?o.scores:[]
 const labels=scoreLabels(scores.length)
 const showScores=scores.length>0&&labels.length===scores.length
 const scoreBlock=showScores?'<details class="scoreDetail"><summary>查看评分依据</summary>'+scores.map((v,i)=>'<div class="row spread"><span>'+labels[i]+'</span><b>'+v+'</b></div>').join('')+'<small>'+(scores.length===7?SCORE_NOTE_NEW:SCORE_NOTE_OLD)+'</small></details>':''
 return `<div class="reason">${heading(o.score===null||o.score===undefined?'等待室友':'契合度 '+o.score+' 分','<small>'+e(desc.source)+'</small>')}${weakLine}<p>${e(desc.body)}</p>
 ${scoreBlock}
 ${s.closed&&r.self&&s.ai&&!exp&&showScores?btn('explain',ic('spark')+'生成 AI 理由','soft wide'):''}</div>`
}
function whyText(r){
 if(r.why==='床位已满')return '这间已经住满（'+r.cap+' / '+r.cap+' 床），在「小栖的执行步骤」里记为满房排除。'
 if(r.why==='强禁区冲突')return '这间与你或对方存在强禁区冲突，已排除。只说明冲突，不显示对方未公开的习惯。'
 return r.why+'，暂时不能选择这间。'
}
function detail(r){
 const p=my(),full=r.used===r.cap,others=b!==p.building
 const canChat=!s.closed&&!r.self&&!others&&!full&&r.used>0
 return `${back()}${heading(r.no+' 寝室','<span class="label">'+r.used+' / '+r.cap+' 床</span>')}
 <p class="sub">${buildingShort(r.building)} · ${r.floor} 层 · ${r.cap} 人间</p>
 ${roomDiagram(r,{roomId:r.id,selected:r.self?null:bedPick[r.id]||null,swap:r.self,pickable:!s.closed&&!others&&!r.why&&!full})}
 ${bedPick[r.id]?'<p class="quiet">已选第 '+bedPick[r.id]+' 床 · 点「选择这间房」提交，或再点一次取消</p>':''}
 ${r.self&&s.closed?stepsAfter(p):''}
 ${r.self?'<div class="reason"><strong>'+ (s.closed?'已正式分配':'已选定床位')+'</strong> · '+(p.mode==='B'?'系统托管':'自主选房')+(p.bed?' · 第 '+p.bed+' 床':'')+(s.closed?'':'<p>想换床位？直接点房型图里的空床即可，立即生效。</p>')+'</div>':''}
 ${r.mates&&r.mates.length?'<div class="mateList"><h3>已入住室友 · 公开信息</h3>'+r.mates.map(q=>'<div class="mate">'+face(q)+'<div><strong>'+e(q.name)+'</strong>'+(q.intro?'<p>'+e(q.intro)+'</p>':'')+tags(q.tags.length?q.tags:['习惯未公开'])+'</div></div>').join('')+'<small>仅展示本人主动公开的信息，不含禁区、介意项与私密行为。</small></div>':''}
 ${r.visible?result(r)+r.occupants.map(card).join(''):r.used?'<div class="privacy">'+ic('lock',28)+'<strong>寝室详情已保护</strong><p>经在寝成员授权后可查看公开习惯与契合度。聊天与选房互相独立。</p></div>':empty('还没有人选这间房。')}
 ${canChat?'<div class="actions">'+btn('talk',ic('chat',17)+'去聊聊','soft',r.id)+(r.visible?'':btn('access','申请查看','soft',r.id))+'</div>':''}
 ${s.closed?'<p class="quiet">本轮选房已截止</p>':r.self?btn('mode','退房并改为系统托管','soft wide','B'):others?'<p class="quiet">其他楼栋仅供浏览</p>':r.why?'<p class="warning">'+whyText(r)+'</p>':btn('choose',ic('door')+(p.room?'改选这间房':'选择这间房'),'primary wide',r.id)}
 ${r.self&&s.closed?btn('helper',ic('spark')+'找搭子或申请换寝','soft wide'):''}
 ${r.self&&!s.closed&&!full?btn('tab','去广场邀请同学','textBtn wide','board'):''}`
}
function board(){
 const p=my()
 return `${heading('室友广场','<span class="label">'+s.board.length+' 张名片</span>')}<p class="quiet">${e(schoolName())} · ${buildingShort(p.building)} · 只展示同校同学自愿公开的信息</p>
 ${s.closed?empty('本轮已截止，公告栏已收起。'):(p.room?'<p class="reason">你已选 '+by(p.room).no+'，可邀请同学加入协商。</p>':btn('list',p.listed?'撤下我的名片':'发布我的名片','primary wide'))}
 ${s.board.map(q=>'<div class="boardCard">'+card(q)+(p.id===q.id?btn('profile','修改我的资料','textBtn'):p.room&&!by(p.room).why&&by(p.room).used<by(p.room).cap?btn('invite','邀请到 '+by(p.room).no+' 聊聊','soft wide',q.id):'')+'</div>').join('')}`
}
function messages(){
 const c=s.chats.find(t=>t.id===chat)
 if(!c)return heading('协商消息')+'<p class="quiet">每位申请人拥有独立的寝室群聊。</p>'+(s.chats.length?s.chats.slice().reverse().map(t=>btn('openChat',face(t.person)+'<div><strong>'+by(t.room).no+' · '+e(t.person.name)+(t.move?(t.moved?' · 已换寝':'的换寝意向'):'的申请')+'</strong><p>'+e(t.messages.at(-1)?.body)+'</p></div>'+ic('right',15),'thread',t.id)).join(''):empty('还没有消息。进入有空床的寝室，和大家打个招呼。')+btn('tab','前往选房大厅','soft wide','lobby'))
 const p=my(),own=c.applicant===p.id,grant=c.grants.includes(p.id),r=by(c.room),readonly=(s.closed&&!c.move)||c.joined
 const granted=c.members.filter(m=>c.grants.includes(m.id)).length
 const grantLine=own?(granted?'已获得 '+granted+' / '+c.members.length+' 位成员授权':'0 / '+c.members.length+' 位成员授权，暂时看不到寝室习惯'):(grant?'你已授权 '+e(c.person.name)+' 查看本寝室':'你还没有授权')
 const shareNote=own?'另一位申请人有独立的会话，你看不到他的消息。':'每位申请人各有独立会话与授权，彼此看不到对方的协商。'
 return `${back('threads')}${heading(r.no+' · '+e(c.person.name)+(c.move?(c.moved?' · 已换寝':'的换寝意向'):'的申请'))}
 <div class="grantBox"><div class="row spread"><strong>本次协商 · 独立通道</strong><span class="label">${c.members.length+1} 人可见</span></div>
 <p>申请人 ${e(c.person.name)} · 在寝 ${c.members.map(q=>e(q.name)).join('、')}。${shareNote}</p>
 <p class="grantState ${granted||grant?'on':''}">${ic('lock',13)} 寝室习惯查看：${grantLine}</p></div>
 ${c.move?moveActions(c,own,r):''}
 ${!own&&c.person.tags.length?tags(c.person.tags):''}
 ${!readonly&&!p.visible?'<details><summary>指定好友查看我的标签</summary><p class="quiet">仅共享习惯和兴趣，不影响房间授权与选房。</p>'+(own?c.members:[c.person]).map(q=>btn('share',e(q.name)+' · '+(p.shared.includes(q.id)?'收回分享':'允许查看'),'textBtn wide',q.id)).join('')+'</details>':''}
 ${!readonly?(own?(r.visible?'<small>已获得查看权限</small>':c.request?'<small>等待成员授权查看详情</small>':btn('ask','申请查看寝室信息','soft wide')):c.request?btn('permit',grant?'撤回我的授权':'授权查看寝室信息','soft wide',grant?'off':'on'):''):''}
 <div id="log">${c.messages.map(m=>'<div class="bubble '+(m.author===p.id?'self':'')+'"><small>'+e(m.name)+'</small><p>'+e(m.body)+'</p></div>').join('')}</div>
 ${readonly?'<p class="quiet">协商已结束</p>':'<form id="send"><input name="body" placeholder="说说你的生活习惯…" maxlength="300" autocomplete="off" required><button class="primary" aria-label="发送">'+ic('send')+'</button></form>'}
 ${btn('room','查看 '+r.no+' 寝室 '+ic('arrow',15),'textBtn wide',r.id)}`
}
function render(){
 document.body.classList.toggle('onboarding',!!s.needsOnboarding)
 $('onboard').hidden=!s.needsOnboarding
 if(s.needsOnboarding){onboarding();$('onboard').scrollTop=0;return}
 $('onboard').replaceChildren()
 header();hud();sidebar()
 const panel=$('panel'),main=$('pane-main')
 const isModule=tab==='board'||tab==='news'||tab==='admin'
 main.hidden=isModule
 const key=[tab,room,chat,f,b,my().id,s.closed].join(',')
 const old=main.dataset.key===key?panel.scrollTop:0
 const draft=main.dataset.key===key?$('send')?.elements.body.value:''
 if(!isModule)main.innerHTML=tab==='chats'?messages():room?detail(by(room)):grid()
 main.dataset.key=key;panel.scrollTop=old
 mountModule('social','pane-social');mountModule('news','pane-news');mountModule('admin','pane-admin')
 if($('log'))$('log').scrollTop=1e6
 if(draft&&$('send')) $('send').elements.body.value=draft
}
const pick=(key,vals,cur,multi=false)=>'<div class="picks">'+vals.map(v=>'<label><input type="'+(multi?'checkbox':'radio')+'" name="'+key+'" value="'+v+'" '+((multi?asList(cur).includes(v):cur===v)?'checked':'')+'><span>'+v+'</span></label>').join('')+'</div>'
/* 多选字段（学习地点）统一按数组读，兼容老档案里的单个字符串。 */
const asList=v=>Array.isArray(v)?v:(v==null||v===''?[]:[v])
const box=(name,value,label)=>'<label class="check"><input type="checkbox" name="'+name+'" '+(value?'checked':'')+'>'+label+'</label>'
/* T3 空调维度：后端未返回 air 时按"适中"兜底；评分标签顺序须与 T0 契约（engine.pair 的 scores）一致。
   契约 7 项在"兴趣"和"介意项"之间插入"空调"；旧后端 6 项时自动去掉空调标签，不错位、不崩。 */
const AIR_VALUES=['怕冷','适中','怕热'],AIR_DEFAULT='适中'
const scoreLabels=n=>n===7?['作息','卫生','学习','社交','兴趣','空调','介意项']:['作息','卫生','学习','社交','兴趣','介意项']
const SCORE_NOTE_OLD='寝室两两评分取平均，四舍五入。分数只作规则参考。'
const SCORE_NOTE_NEW='最弱一对占 55%、整体平均占 45%。分数只作规则参考。'

/* ---------- 首次建档 ---------- */
/* 公开名片只由昵称 + 主动公开的偏好构成；实名/学院/学号/强禁区/介意项/私密行为绝不进入。 */
function publicTagsFrom(d){
 const out=[]
 for(const k of ['sleep','clean','study','social'])if(d[k])out.push(d[k])
 if(d.air&&d.air!==AIR_DEFAULT)out.push(d.air)
 if(d.likes)out.push(...d.likes)
 return out
}
function onboarding(){
 const sid=schoolId(),p={sleep:'23:00',clean:'每周三次',study:'图书馆',social:'喜欢安静',likes:[],does:[],avoid:[],mind:[]}
 const schoolsHTML=schools().map(x=>'<button type="button" class="ob-school'+(x.id===sid?' chosen':'')+'" data-act="obSchool" data-v="'+e(x.id)+'"><strong>'+e(x.name)+'</strong><small>'+e(x.campus)+'</small></button>').join('')
 $('onboard').innerHTML=`<div class="ob-card">
  <div class="ob-head"><div class="ob-brand"><img src="mark.svg" alt="">栖遇</div><span class="label">首次使用 · 新生建档</span>
   <h1>先认识你，再认识室友</h1><p class="quiet">填写的资料仅保存在本机演示环境。带 <b class="lockTag">${ic('lock',13)}仅本人与本校授权管理员可见</b> 的字段不会出现在公开名片、群聊或给小栖的输入里。</p></div>
  <form id="obForm" autocomplete="off">
   <section class="ob-sec"><h2>${ic('home',17)} 1 · 选择学校</h2><p class="quiet">不同学校的名册、房源与消息彼此隔离，首次进入各校需分别建档。</p><div class="ob-schools">${schoolsHTML}</div></section>
   <section class="ob-sec"><h2>${ic('users',17)} 2 · 公开名片</h2>
    <p class="quiet">这是同校同学能看到的部分。昵称必填，不会用实名代替。</p>
    <label class="ob-field">公开昵称 <span class="req">必填</span><input name="nickname" maxlength="12" placeholder="同学称呼你的名字" required></label>
    <label class="ob-field">自我介绍 <textarea name="intro" maxlength="72" placeholder="一句话介绍自己"></textarea></label>
    ${box('visible',true,'向同校同学公开我的生活习惯与兴趣（可随时在个人资料里关闭）')}
    <div class="ob-preview"><span class="label">公开名片预览</span><div id="obCard" class="ob-cardPreview"><b class="pname">你的昵称</b><p class="pintro">填完昵称和偏好后显示</p><div class="tags"><span>习惯未公开</span></div></div></div>
   </section>
   <section class="ob-sec ob-private"><h2>${ic('lock',17)} 3 · 私密资料 <span class="pvTag">仅本人与本校授权管理员可见</span></h2>
    <p class="quiet">只用于核验本校身份，不参与匹配，也不进入任何公开标签。</p>
    <label class="ob-field">姓名 <input name="realName" required maxlength="20" placeholder="虚构姓名即可"></label>
    <label class="ob-field">学院 <input name="college" required maxlength="30" placeholder="所在学院"></label>
    <label class="ob-field ob-field-row"><span>学号 <input name="studentNo" required maxlength="24" placeholder="演示用虚拟学号"></span><small>请使用虚构信息</small></label>
   </section>
   <section class="ob-sec"><h2>${ic('spark',17)} 4 · 生活偏好 <span class="pvTag soft">用于匹配 · 公开与否由上一步决定</span></h2>
    ${['sleep','clean','study','social'].map((k,i)=>'<h3>'+['入睡时间','卫生频率','学习地点','社交偏好'][i]+(k==='study'?' <span class="pvTag soft">可多选</span>':'')+'</h3>'+pick('ob_'+k,s.fields[k],k==='study'?asList(p[k]):p[k],k==='study')).join('')}
    <h3>空调偏好 <span class="pvTag soft">怕冷 / 适中 / 怕热</span></h3>${pick('ob_air',AIR_VALUES,p.air||AIR_DEFAULT)}
    <h3>兴趣爱好</h3>${pick('ob_likes',s.interests,p.likes,true)}
   </section>
   <section class="ob-sec ob-private"><h2>${ic('lock',17)} 5 · 边界与禁区 <span class="pvTag">只用于匹配，绝不公开展示</span></h2>
    <p class="quiet">强禁区会排除冲突寝室，介意项只扣分，私密行为只作匹配参考。三者都不会拼进公开名片。</p>
    <h3>我的行为（私密）</h3>${pick('ob_does',s.habits,p.does,true)}
    <h3>强禁区 · 不能接受室友有这些行为</h3>${pick('ob_avoid',s.habits,p.avoid,true)}
    <h3>介意项 · 只扣分</h3>${pick('ob_mind',s.habits,p.mind,true)}
   </section>
   <p id="obError" role="alert" class="warning" tabindex="-1"></p>
   <button type="submit" class="primary wide ob-submit" ${s.closed?'disabled':''}>${s.closed?'本轮已截止，暂不能建档':'完成建档，进入选房大厅 '+ic('arrow',16)}</button>
   <p class="ob-foot quiet">虚构数据 · 本机演示 · 栖望遇见你 · <a href="admin" target="_blank" rel="noopener">进入学校管理</a></p>
  </form></div>`
 updateObCard()
}
function updateObCard(){
 const f=$('obForm');if(!f||!$('obCard'))return
 const d=Object.fromEntries(new FormData(f)),vis=f.elements.visible.checked
 $('obCard').querySelector('.pname').textContent=d.nickname?d.nickname:'你的昵称'
 $('obCard').querySelector('.pintro').textContent=d.intro?d.intro:'填完昵称和偏好后显示'
 const tags=vis?publicTagsFrom({sleep:d.ob_sleep,clean:d.ob_clean,study:d.ob_study,social:d.ob_social,air:d.ob_air||AIR_DEFAULT,likes:f.querySelectorAll('input[name="ob_likes"]:checked')?[...f.querySelectorAll('input[name="ob_likes"]:checked')].map(x=>x.value):[]}):[]
 $('obCard').querySelector('.tags').innerHTML=tags.length?tags.map(t=>'<span>'+e(t)+'</span>').join(''):'<span>习惯未公开</span>'
}
async function submitOnboarding(form){
 if(waiting)return
 const d=new FormData(form)
 const values={}
 for(const k of ['nickname','realName','college','studentNo','intro'])values[k]=d.get(k).trim()
 for(const k of Object.keys(s.fields)){
  if(k==='study'){
   // 学习地点多选：FormData 同名只留最后一个，按勾选逐项收集，至少一项。
   values[k]=d.getAll('ob_study')
   if(!values[k].length){entryError('学习地点至少选一项，可多选');return}
   continue
  }
  values[k]=d.get('ob_'+k)
 }
 for(const k of ['likes','does','avoid','mind'])values[k]=d.getAll('ob_'+k)
 values.air=AIR_VALUES.includes(d.get('ob_air'))?d.get('ob_air'):AIR_DEFAULT
 values.visible=d.has('visible')
 const button=form.querySelector('.ob-submit')
 waiting=true;button.disabled=true
 try{
  const j=await api('onboard',{...values,schoolId:schoolId()})
  if(!j.data?.onboarded||!j.data.me||j.data.schoolId!==schoolId())throw Error('未能确认建档，请刷新核对')
  applyData(j);render();toast('建档完成，欢迎 '+my().name)
 }catch(err){entryError(err.message)}
 finally{waiting=false;button.disabled=false}
}
function profile(){
 const p=my()
 modal('我的生活偏好',`<div class="row">${face(p)}<b>${e(p.name)} · ${buildingShort(p.building)}</b>${btn('pet','装扮小栖','textBtn')}</div>
 ${s.myPrivate?'<details><summary>我的身份信息 · 仅本人和本校管理员可见</summary><p>'+[s.myPrivate.realName,s.myPrivate.college,s.myPrivate.studentNo].map(e).join(' · ')+'</p></details>':''}
 <form id="profileEdit"><fieldset ${s.closed?'disabled':''}>
 <h3>广场自我介绍</h3><input name="intro" maxlength="72" value="${e(p.intro)}">
 ${box('visible',p.visible,'对同组公开习惯和兴趣。取消后可在协商中指定好友查看')}
 ${p.shared.length?btn('unshare','收回全部标签分享（'+p.shared.length+' 人）','textBtn wide'):''}
 ${Object.keys(s.fields).map((k,i)=>'<h3>'+['入睡时间','卫生频率','学习地点','社交偏好'][i]+(k==='study'?' <span class="pvTag soft">可多选</span>':'')+'</h3>'+pick(k,s.fields[k],k==='study'?asList(p[k]):p[k],k==='study')).join('')}
 <h3>空调偏好 <span class="pvTag soft">怕冷 / 适中 / 怕热</span></h3>${pick('air',AIR_VALUES,p.air||AIR_DEFAULT)}
 ${p.air?'':'<p class="quiet airHint">'+ic('spark',14)+' 未填写，按适中参与匹配。选择后可改变最弱一对与推荐。</p>'}
 <h3>兴趣爱好</h3>${pick('likes',s.interests,p.likes,true)}
 <p class="quiet">下列信息仅参与计算，不对其他同学展示。</p>
 <h3>我的行为</h3>${pick('does',s.habits,p.does,true)}
 <h3>强禁区 · 不能接受室友有这些行为</h3>${pick('avoid',s.habits,p.avoid,true)}
 <h3>介意项 · 只扣分</h3>${pick('mind',s.habits,p.mind,true)}
 <button class="primary wide">${s.closed?'本轮已截止':'保存偏好'}</button></fieldset></form>`)
}
function demo(){
 const c=s.config
 modal('演示控制',`<p class="quiet">仅限本机虚构身份 · ${buildingShort(buildings()[0])}为实景参考，房号与床位为模拟配置。两种选房路径共用硬性规则。</p>
 <h3>体验不同身份</h3><div class="actors">${s.actors.map(p=>btn('actor',face(p)+'<span>'+e(p.name)+'<small>'+(p.room?by(p.room).no+' 室':'未入住')+'</small></span>',p.id===my().id?'chosen':'',p.id)).join('')}</div>
 <h3>分配进度</h3><p>共 ${s.total} 人 · 已入住 ${s.total-s.remaining} 人 · ${s.closed?'待协调':'未选房'} ${s.remaining} 人</p>
 ${s.pools.map(q=>'<p class="quiet">'+q.building+' 号楼 · '+q.used+' / '+q.beds+' 床已占 · '+q.partial+' 间未满'+(q.shortfall?' · 缺 '+q.shortfall+' 床':'')+'</p>').join('')}
 ${s.closed?'<div class="reason">本轮已完成 · 系统分配 '+s.assignedB+' 人，待协调 '+s.remaining+' 人。</div>':btn('finish',ic('spark')+'模拟截止，开始匹配','primary wide')}
 <details><summary>楼栋和选房窗口</summary>
 <form id="config">${box('single',c.single,'允许托管学生单人入住')}${box('cross',c.cross,'允许托管学生跨楼调剂')}
 <h3>从保存起算，自动截止</h3>${pick('minutes',['0','1','5','10','30','60'],'0')}<small>单位为分钟，0 表示手动截止</small>
 ${!s.closed?'<button class="soft wide">保存调剂与截止设置</button>':''}
 ${box('tight',c.tight,'模拟床位紧张 · '+buildingName(buildings()[0])+'仅余三个自选床位')}<h3>${buildingName(buildings()[0])}每间床位数</h3>${pick('cap',[...new Set(['4','6',String(c.cap)])],String(c.cap))}
 <h3>每层演示房间数</h3>${pick('perFloor',[...new Set(['4','6','8',String(c.perFloor)])],String(c.perFloor))}
 ${btn('setup','重建演示楼栋','soft wide')}</form></details>
 <details><summary>模型与规则边界</summary><p class="quiet">DeepSeek · ${s.ai?'已配置，点击后发送脱敏事实':'未配置密钥，使用本地规则说明'}。代码执行床位、双向禁区、分配和评分。解释不能修改名单。任何同学均可按先后选房，协商不设入住审批。</p></details>
 ${btn('reset','重置本轮演示','textBtn wide')}`)
}
function tick(){
 if(!s)return
 if($('timer')&&s.config.endAt&&!s.closed){
   const d=Math.max(0,Math.ceil((s.config.endAt-Date.now())/1000))
   $('timer').textContent=' · '+Math.floor(d/60)+':'+String(d%60).padStart(2,'0')
 }
}
function setLight(t){
 light.target=((t%24)+24)%24
 light.play=false
 if(Math.abs(light.t-light.target)<.001)return
 lightLast=performance.now()
 if(!lightRaf)lightRaf=requestAnimationFrame(lightTick)
}
function lightPos(t){
 const h=((t%24)+24)%24,day=h>=6&&h<18
 const k=day?h-6:(h>=18?h-18:h+6)
 return {day,prog:clamp01(k/12),el:Math.sin(k/12*Math.PI)}
}
function skyUpdate(t){
 const L=lightInfo(t)
 const sky=$('sky')||document.querySelector('.sky');if(!sky)return
 sky.style.backgroundImage='linear-gradient(180deg,'+L.sky[0]+','+L.sky[1]+')'
}
function syncLightPanel(){
 const time=$('lightTime'),angle=$('lightAngle')
 if(!time)return
 $('sunTrack').setAttribute('aria-valuenow',String(light.t))
 const p=lightPos(light.t),L=lightInfo(light.t)
 if(!lightDrag){time.value=light.t;angle.value=p.day?Math.round(p.prog*180):0}
 const lab=$('lightNowLabel');if(lab)lab.textContent=fmtT(light.t)
 const ang=$('lightAngleLabel');if(ang)ang.textContent=p.day?Math.round(p.prog*180)+'°':'—'
 const dot=$('sunDot');if(dot){dot.className=p.day?'sunDot':'moonDot';dot.style.left=p.prog*100+'%'}
 const pix=$('skyPreview');if(pix)pix.style.background='linear-gradient(180deg,'+L.sky[0]+','+L.sky[1]+')'
 const sL=$('skyDot');if(sL){sL.className=p.day?'sun':'moon';sL.style.left=p.prog*100+'%';sL.style.top=Math.round(70-p.el*54)+'%'}
 const play=$('lightPlayBtn');if(play)play.innerHTML=ic('spark')+(light.play?'暂停流转':'自动流转')
}
function lightTick(now){
 const dt=Math.min(120,(now-lightLast)/1000);lightLast=now
 if(light.play)light.t=(light.t+dt*.4)%24
 else{
  const d=light.target-light.t
  light.t+=d*Math.min(1,dt*5)
  if(Math.abs(d)<.001)light.t=light.target
 }
 const nightNow=isNight()
 document.body.classList.toggle('night',nightNow)
 const icon=$('lightIcon')
 if(icon&&icon.dataset.n!==(nightNow?'1':'')){icon.dataset.n=nightNow?'1':'';icon.innerHTML=ic(nightNow?'moon':'sun',17)}
 const lab=$('lightLabel');if(lab)lab.textContent=fmtT(light.t)
 skyUpdate(light.t)
 world?.light?.(light.t)
 if(dialog.open)syncLightPanel()
 const done=!light.play&&Math.abs(light.target-light.t)<.001
 lightRaf=done?0:requestAnimationFrame(lightTick)
}
function lightPanel(){
 const p=lightPos(light.t)
 modal('采光控制',`<p class="quiet">方位按示意图模拟，实际朝向待校方核实。太阳 6:00 东升、12:00 正午、18:00 西落，夜晚由月亮补光。拖动轨迹或滑块，观察寝室窗面采光与天空的连续变化。</p>
 <div class="skyPreview" id="skyPreview"><i id="skyDot" class="${p.day?'sun':'moon'}" style="left:${p.prog*100}%;top:${Math.round(70-p.el*54)}%"></i></div>
 <div class="sunTrack" id="sunTrack" role="slider" aria-label="太阳轨迹" aria-valuemin="0" aria-valuemax="24" aria-valuenow="${light.t}"><i class="t0">6:00 · 东升</i><i class="t1">12:00 · 正午</i><i class="t2">18:00 · 西落</i><span id="sunDot" class="${p.day?'sunDot':'moonDot'}" style="left:${p.prog*100}%"></span></div>
 <div class="lightRow"><span>${ic('clock',16)}时刻</span><input type="range" id="lightTime" min="0" max="24" step=".05" value="${light.t}" aria-label="时刻"><b id="lightNowLabel">${fmtT(light.t)}</b></div>
 <div class="lightRow"><span>${ic('rotate',16)}太阳方位</span><input type="range" id="lightAngle" min="0" max="180" step="1" value="${p.day?Math.round(p.prog*180):0}" aria-label="太阳方位角"><b id="lightAngleLabel">${p.day?Math.round(p.prog*180)+'°':'—'}</b></div>
 <div class="lightRow preset">${[['清晨',6.5,'sun'],['正午',12,'sun'],['黄昏',17.5,'sun'],['夜晚',20.5,'moon']].map(([t,v,i])=>btn('lightPreset',ic(i)+t,'soft',v)).join('')}</div>
 <div class="actions">${btn('lightNow',ic('clock')+'回到此刻','soft')}${btn('lightPlay',ic('spark')+(light.play?'暂停流转':'自动流转'),'primary','','id="lightPlayBtn"')}</div>`,'compact')
 const time=$('lightTime'),angle=$('lightAngle'),track=$('sunTrack')
 const onDrag=()=>{lightDrag++}
 time.addEventListener('pointerdown',onDrag);angle.addEventListener('pointerdown',onDrag)
 time.addEventListener('input',()=>{setLight(+time.value)})
 angle.addEventListener('input',()=>{setLight(6+angle.value/180*12)})
 const pick=e=>setLight(6+clamp01((e.clientX-track.getBoundingClientRect().left)/track.clientWidth)*12)
 track.addEventListener('pointerdown',e=>{track.setPointerCapture(e.pointerId);pick(e)})
 track.addEventListener('pointermove',e=>{if(e.buttons)pick(e)})
 syncLightPanel()
}
window.addEventListener('pointerup',()=>lightDrag=0)
window.addEventListener('pointercancel',()=>lightDrag=0)
function setCompass(rad){
 const n=$('compassNeedle')
 if(n)n.style.transform='rotate('+rad*180/Math.PI+'deg)'
}
function toPanel(){
 if(matchMedia('(max-width:800px)').matches)$('panel').scrollIntoView({behavior:'smooth',block:'start'})
}
function aBusy(a){return !['close','night','plus','minus','home','turn'].includes(a)}
document.addEventListener('click',event=>{
 const el=event.target.closest('button[data-act]')
 if(!el||!s||(!s.me&&el.dataset.act!=='obSchool'))return
 if(waiting&&aBusy(el.dataset.act)){toast('正在更新，请稍候');return}
 const {act:a,v}=el.dataset
 const p=my(),r=by(v)
 switch(a){
  case 'close':dialog.close();return
  case 'ok':dialog.close();confirmAct?.();return
  case 'obSchool':return changeSchool(v)
  case 'logout':ask('退出本次会话？','退出后本机将无法恢复这次建档。已选床位会保留到服务重启。','退出',logout);return
  case 'tab':tab=v;room='';chat='';break
  case 'overview':world?.act('overview');return
  case 'askBot':campusHelper();return
  case 'admin':tab='admin';room='';chat='';break
  case 'room':lobby(v);break
  case 'tagPick':tagPick=v;room='';break
  case 'bed':{
   // data-v 形如 "7-301:3"：房号 + 床号。未入住时只记在本机，选房时一起提交；
   // 已在本寝室时点空床即为换床，直接提交（只改床号，不换房、不释放房位）。
   const [rid,ns]=String(v||'').split(':'),n=+ns
   const rr=by(rid)
   if(!rr||!n||s.closed)return
   const slot=(rr.beds||[]).find(x=>x.n===n)
   if(slot&&slot.taken){toast('第 '+n+' 床已经有人了，换个空床试试');return}
   if(rr.self){
    if(n===my().bed){toast('你就睡在这张床');return}
    return run('bed',{id:rid,bed:n},()=>toast('已换到第 '+n+' 床'))
   }
   if(rr.building!==my().building){toast('其他楼栋仅供浏览，回到本楼再选床');return}
   if(rr.why){toast(whyText(rr));return}
   bedPick[rid]=bedPick[rid]===n?null:n
   if(room===rid)render();else lobby(rid)
   return
  }
  case 'back':lobby();break
  case 'threads':chat='';break
  case 'openChat':chat=v;break
  case 'floor':selectFloor(+v);toPanel();return
  case 'light':lightPanel();return
  case 'lightPreset':setLight(+v);break
  case 'lightNow':{const d=new Date();setLight(d.getHours()+d.getMinutes()/60+.0001);break}
  case 'lightPlay':light.play=!light.play;light.target=light.t;lightLast=performance.now();if(!lightRaf)lightRaf=requestAnimationFrame(lightTick);break
  case 'building':modal('浏览公寓',buildings().map(n=>btn('changeBuilding',ic('home')+(n===b?'本楼选房':buildingName(n)+' · 示意浏览'),'soft wide',n)).join(''),'compact');return
  case 'changeBuilding':dialog.close();pickBuilding(v);return
  case 'image':modal(buildingShort(buildings()[0])+' · 实景参考','<img class="real" src="/campus.jpg" alt="宿舍楼实景"><p class="quiet">队伍提供的实景照片。楼层、房号和可选床位均为演示示意，具体以本校配置为准。</p>');return
  case 'advisor':advisor();return
  case 'jump':dialog.close();lobby(v);break
  case 'profile':profile();return
  case 'demo':demo();return
  case 'pet':showPets();return
  case 'helper':campusHelper(v);return
  case 'askMatch':return askMatch(v)
  case 'dmPeer':return run('dmOpen',{peerId:v},j=>{
   // 私聊会话窗在学生广场的社交模块里；这里直接跳过去并打开对应会话，避免停在寝室群聊空态。
   const tid=j.open||j.threadId
   if(tid)navigate('social',tid);else toast('已打开私聊')
  })
  case 'meet':return run('meet',{id:v},()=>campusHelper('查看邀约'))
  case 'noMeet':case 'yesMeet':return run('replyMeet',{id:+v,yes:a==='yesMeet'},()=>campusHelper('查看邀约'))
  case 'hidePost':return run('postActivity',{on:false},()=>campusHelper('我的活动卡'))
  case 'transfer':return run('transfer',{id:v},j=>{tab='chats';chat=j.open;locate(v)})
  case 'agreeMove':return run('agreeMove',{chat,on:v==='on'})
  case 'draftMove':return run('draftMove',{chat},()=>moveDraft(s.chats.find(c=>c.id===chat)))
  case 'draftFile':return run('draftMove',{chat},()=>moveDraft(s.chats.find(c=>c.id===chat)))
  case 'moveIn':return run('moveIn',{chat},()=>toast('换寝完成，已搬入目标寝室'))
  case 'skin':return run('pet',{n:+v},()=>toast('小栖换了新装'))
  case 'choose':{
   const bed=bedPick[v]||null
   ask('确认选择 '+r.no+' 寝室？','<b>自选房间 ≠ 自选室友</b><br>每人独立占一张床，按提交成功顺序选房。聊天不锁床，也无需其他成员审批。未满床位在截止后由系统补齐。'+(bed?'<br>你选的是<b>第 '+bed+' 床</b>。':'<br>未指定床位，系统会安排一张空床。')+(p.room?'<br>本次成功后释放原床位。':''),'确认选房',()=>run('join',{id:v,agree:true,...(bed?{bed}:{})},()=>{delete bedPick[v];lobby(v);toast('已选定 '+r.no+' 寝室'+(bed?' · 第 '+bed+' 床':''))}))
   return
  }
  case 'mode':ask(v==='B'?'加入系统托管？':'改为自主选房？',v==='B'?(p.room?'当前床位将被释放。':'')+'截止时系统将按你的偏好分配床位与室友。':'截止前可以自行选房。截止时仍无床位将自动参加系统分配。','确认',()=>run('mode',{mode:v},()=>{lobby();toast('已更新选房方式')}));return
  case 'list':return run('list',{on:!p.listed},()=>toast(p.listed?'名片已撤下':'名片已发布'))
  case 'talk':case 'invite':case 'access':return run('chat',{id:a==='invite'?p.room:v,person:a==='invite'?v:null,ask:a==='access'},j=>{tab='chats';chat=j.open})
  case 'share':return run('share',{id:v,on:!p.shared.includes(v)},()=>toast('已更新标签可见范围'))
  case 'unshare':return run('unshare',{},()=>toast('已收回指定分享'))
  case 'permit':return run('permit',{chat,on:v==='on'})
  case 'ask':return run('ask',{chat})
  case 'actor':return run('actor',{id:v},()=>{exp=null;lobby(my().room||'');toast('正在以'+my().name+'的身份体验')})
  case 'finish':ask('现在截止选房？','将锁定自选床位，按双向禁区、可用床位和习惯偏好，为所有未入住的同学分房。本轮仅能通过重置重新开放。','确认分配',()=>run('finish',{},()=>{lobby(my().room||'');toast('分配完成 · '+s.remaining+' 人待协调')}));return
  case 'reset':ask('重置本轮演示？','这会恢复初始虚构名册，当前选房和群聊将清空。','恢复初始演示',()=>run('reset',{},()=>{setLight(12);b=7;selectFloor(3);world?.act('home')}));return
  case 'setup':{
    const data=Object.fromEntries(new FormData($('config')))
    ask('重建演示楼栋？','按选定容量重新生成模拟数据，当前群聊与选房记录将清空。','重建',()=>run('setup',{...data,cap:+data.cap,perFloor:+data.perFloor},()=>{setLight(12);b=7;selectFloor(3);world?.act('home')}));return
  }
  case 'explain':dialog.close();el.disabled=true;el.textContent='正在生成…';return run('explain')
  default:world?.act(a);return
 }
 render();if(['room','tab'].includes(a))toPanel()
})
dialog.addEventListener('close',()=>{if(!dialog.open)dialog.replaceChildren()})
dialog.addEventListener('click',evt=>{if(evt.target===dialog&&evt.clientX<dialog.getBoundingClientRect().left)dialog.close()})
document.addEventListener('submit',evt=>{
 evt.preventDefault()
 const form=evt.target,d=new FormData(form),data=Object.fromEntries(d)
 if(form.id==='obForm'){submitOnboarding(form);return}
 if(form.id==='helper'){campusHelper(data.q);return}
 if(form.id==='activityEdit'){run('postActivity',{...data,on:true},()=>campusHelper('我的活动卡'));return}
 if(form.id==='send'){
  if(!data.body.trim()||waiting)return
  run('send',{chat,body:data.body},()=>{form.reset()}).then(()=>$('send')?.elements.body.focus())
 }
 if(form.id==='profileEdit'){
  for(const k of ['likes','does','avoid','mind'])data[k]=d.getAll(k)
  // 学习地点多选：同样按勾选收集，至少一项，否则不提交并提示
  data.study=d.getAll('study')
  if(!data.study.length){toast('学习地点至少选一项');return}
  run('save',data,()=>{toast('偏好已保存 · 推荐已更新');if(tab==='lobby'&&!s.closed)advisor()})
 }
 if(form.id==='config')run('settings',{minutes:+data.minutes,single:!!data.single,cross:!!data.cross},()=>toast('已更新本轮配置'))
})
async function refresh(){
 if(!s||waiting||document.hidden||dialog.open||document.body.classList.contains('onboarding'))return
 const before=s
 try{const j=await api('sync');if(!j.same&&before===s&&!waiting&&!dialog.open){
 const focused=document.activeElement===$('send')?.elements.body
 applyData(j);render()
 if(focused)$('send')?.elements.body.focus()
 }}catch{}
}
async function boot(){
 const start=api('start')
 try{
   const {campus,lightAt}=await import('./scene.js')
   lightFn=lightAt;skyUpdate(light.t)
   /* campus(host, 选层回调, 选楼回调)：选楼回调按 06 约定新增，王的 scene 未实现前传参也无副作用 */
   world=campus($('stage'),n=>{if(s?.me){selectFloor(n);toPanel()}},n=>{if(s?.me)pickBuilding(n)})
   world.onview=setCompass
 }catch(error){
   console.warn('WebGL 不可用',error);fallback=true
   $('stage').innerHTML='<img class="realFallback" src="/campus.jpg" alt="宿舍楼实景">'
 }
 try{
  applyData(await start)
  // 清除旧版仅用于演示的本地身份副本。
  try{
   for(const id of new Set(['ZTBU','DEMO',...schools().map(x=>x.id)]))localStorage.removeItem('qiyu-profile:'+id)
   localStorage.removeItem('qiyu-school')
  }catch{}
  render()
  window.setInterval(refresh,1500);window.setInterval(tick,1000)
 }catch(err){$('panel').innerHTML='<h2>暂时无法连接本机服务</h2><p>请运行启动脚本后重新加载。</p>';console.error(err)}
}
boot()
