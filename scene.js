import * as T from './vendor/three.module.js'
const PI=Math.PI
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const mix=(a,b,k)=>a+(b-a)*k
const mixC=(a,b,k)=>new T.Color(a).lerp(new T.Color(b),k)
const hourOf=t=>{const h=((t%24)+24)%24;const day=h>=6&&h<18;const th=day?(h-6)/12*Math.PI:0;return {h,day,th,elev:Math.sin(th),night:h>=19||h<5.5}}
const SUN_R=62
const sunArc=th=>new T.Vector3(-Math.cos(th)*SUN_R,4+Math.sin(th)*50,-8-Math.sin(th)*20)
// 采光计算：太阳东升西落轨迹（6:00 东 → 12:00 中天 → 18:00 西），夜晚月亮沿同弧运行
export function lightAt(t){
 const {h,day,th,elev,night}=hourOf(t)
 const dayMix=clamp(1-Math.abs(h-12)/6,0,1)
 const dusk=clamp(1-Math.abs(h-17.5)/1.5,0,1),dawn=clamp(1-Math.abs(h-6.5)/1.2,0,1)
 const sky=day?[mixC(0x9cc8ef,0x6fb2e8,dayMix),mixC(0xeaf6ff,0xf6f3e8,dayMix)]
  :night?[new T.Color(0x0f1836),new T.Color(0x2a3a5e)]
  :[mixC(0x5b6fa8,0xff9d5c,Math.max(dusk,dawn)),mixC(0xffc08a,0x2a3a5e,clamp(dusk*.6+dawn*.4,0,1))]
 const moonTh=((h>=18?h-18:h+6)/12)*Math.PI
 return {h,day,th,elev,night,dayMix,dusk,dawn,
  sun:sunArc(th),moon:sunArc(moonTh),
  sky:[sky[0].getStyle(),sky[1].getStyle()],
  azDeg:day?Math.round(th/Math.PI*180):(h>=18?180:0),elevDeg:day?Math.round(th/Math.PI*180):0}
}
export function campus(host,select){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.65))
 const canvas=renderer.domElement
 canvas.setAttribute('aria-label','拖动旋转公寓，点击外墙选择楼层')
 host.replaceChildren(canvas)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-25,25,20,-20,.1,260)
 const sun=new T.DirectionalLight(0xffedd4,2.25),moon=new T.DirectionalLight(0x9db4ff,0),ambient=new T.HemisphereLight(0xfff6ed,0xc4cedc,1.82)
 scene.add(ambient,sun,moon)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-33,right:33,top:35,bottom:-35,near:1,far:120})
 sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.03;sun.shadow.bias=-.00018
 sun.target.position.set(0,6,0);scene.add(sun.target)
 const sunDisc=new T.Mesh(new T.CircleGeometry(2.6,48),new T.MeshBasicMaterial({color:0xffe7b0,transparent:true,opacity:0,depthWrite:false}))
 const moonDisc=new T.Mesh(new T.CircleGeometry(1.8,48),new T.MeshBasicMaterial({color:0xeaf0ff,transparent:true,opacity:0,depthWrite:false}))
 sunDisc.frustumCulled=moonDisc.frustumCulled=false
 scene.add(sunDisc,moonDisc)
 let seed=43
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const boxGeo=new T.BoxGeometry(1,1,1),ballGeo=new T.DodecahedronGeometry(.5,0),coneGeo=new T.ConeGeometry(.5,1,8)
 const base=new T.MeshStandardMaterial({roughness:.82})
 const batches=new Map(),v=new T.Object3D()
 function object(x,y,z,w,h,d,color,rot=0,g=boxGeo,mat=base,shade=true){
   v.position.set(x,y,z);v.scale.set(w,h,d);v.rotation.set(0,rot,0);v.updateMatrix()
   const key=g.id+':'+mat.id+shade
   if(!batches.has(key))batches.set(key,{g,mat,shade,items:[]})
   batches.get(key).items.push([v.matrix.clone(),new T.Color(color)])
 }
 const B=object
 function flush(){
   for(const {g,mat,items,shade} of batches.values()){
    const m=new T.InstancedMesh(g,mat,items.length)
    m.receiveShadow=true;m.castShadow=shade
    items.forEach(([a,c],i)=>{m.setMatrixAt(i,a);m.setColorAt(i,c)})
    scene.add(m)
   }
   batches.clear()
 }
 function texture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
 }
 const brick=texture(512,256,(c,w,h)=>{
   c.fillStyle='#aa6d59';c.fillRect(0,0,w,h)
   for(let i=0;i<32;i++)for(let j=-1;j<17;j++){
    c.fillStyle=['#9c5141','#984c3d','#9d5443','#a15945','#9a4f43'][Math.floor(rand()*5)]
    c.fillRect(j*32+i%2*16,i*8,31.4,7.3)
   }
 })
 function wall(x,z,w,h,d){
   const m=brick.clone();m.wrapS=m.wrapT=T.RepeatWrapping;m.repeat.set(w/5.5,h/2.85);m.needsUpdate=true
   B(x,h/2,z,w,h,d,'white',0,boxGeo,new T.MeshStandardMaterial({map:m}))
 }
 // Cutaway landscape. Road follows the end wall, pedestrian path follows the long wall.
 B(0,-.8,0,40,.94,25,'#93aaa5')
 B(0,-.36,0,40,.32,25,'#b8ab8d')
 B(0,-.14,0,40,.26,25,'#8fae7f')
 B(17.5,0,0,5,.06,25,'#566677')
 B(-2.5,0,9.75,35,.07,4.3,'#677585')
 for(let z=-12;z<13;z+=2)B(17.5,.04,z,.09,.02,.95,'#ffe2a1')
 for(let x=-19;x<15;x+=2.2)B(x,.05,9.75,1.1,.02,.065,'#efca82')
 for(const z of [7.78,11.72])B(-2.5,.05,z,35,.02,.07,'#e7e7d3')
 for(let i=0;i<9;i++)B(12.7,.06,8.22+i*.39,1.8,.02,.21,'#f3f1dc')
 for(let i=0;i<10;i++)B(15.55+i*.43,.06,5.7,.23,.02,1.6,'#f5f1e2')
 B(-1,.035,-.6,29,.12,12.2,'#d9ccb1')
 B(14.12,.05,0,1.77,.12,25,'#d5c19f')
 B(-2.6,.06,6.73,35,.12,1.52,'#e0cfb4')
 for(let i=-19;i<15;i++)B(i,.125,6.73,.02,.01,1.49,'#b5a98f')
 B(-1,.14,-1,27.1,.26,9.6,'#bba688')
 const ox=-1,oz=-1,H=14.4,F=2.4
 wall(ox,oz,26,H,8.5)
 wall(ox,oz,23.3,H,9)
 B(ox,1.34,oz,26.06,2.58,8.59,'#e7d4ac')
 B(ox,1.34,oz,23.37,2.58,9.1,'#e5d3af')
 for(let side of [-1,1]){
  const x=ox+side*13.04
  B(x,2.5,oz,.09,4.97,8.53,'#ecd9b2')
  for(let j=-4;j<=4;j++)B(x+side*.055,2.55,oz+j*.92,.025,4.91,.018,'#afa084')
  for(let j=1;j<=6;j++)B(x+side*.055,j*.76,oz,.02,.025,8.53,'#b19c7b')
  B(x+side*.1,7.05,oz,.16,13.75,2.47,'#183c58')
  for(let j=0;j<16;j++)for(let i=-1;i<=1;i++)B(x+side*.19,.62+j*.825,oz+i*.79,.032,.79,.759,['#356fa6','#4a8dbb','#346494','#488aba'][Math.floor(j/4)],0,boxGeo,base,false)
  for(const j of [-1,1])B(x+side*.16,7.18,oz+j*1.36,.09,H,.088,'#ddd7ba')
  B(x+side*.24,4.91,oz,.06,.25,2.56,'#e2ceaa')
 }
 const sign=new T.Mesh(new T.PlaneGeometry(1.13,4.9),new T.MeshBasicMaterial({transparent:true,depthWrite:false}))
 sign.rotation.y=PI/2;sign.position.set(12.18,10.6,-3.54);scene.add(sign)
 function mark(b){
  if(sign.material.map)sign.material.map.dispose()
  sign.material.map=texture(180,780,(ctx,w)=>{
    ctx.fillStyle='white';ctx.textAlign='center';ctx.font='900 154px "Microsoft YaHei", sans-serif';ctx.shadowColor='#301c20';ctx.shadowBlur=6;ctx.shadowOffsetY=6
    ;[...(b===7?'七':'八')+'号公寓'].forEach((s,i)=>ctx.fillText(s,w/2,155+i*189))
  });sign.material.needsUpdate=true
 }
 for(const [height,w,d,h,col] of [[14.45,26.8,9.19,.26,'#f7e4bd'],[14.68,26.96,9.3,.16,'#394551'],[14.91,26.45,8.89,.33,'#505963'],[15.19,25.6,8.21,.24,'#3f4855'],[15.37,25.1,7.68,.14,'#56606a']]){
  B(ox,height,oz,w,h,d,col);B(ox,height,oz,w-2.55,h+.015,d+.58,col)
 }
 for(let j=0;j<5;j++){
  B(-11+j*4.8,15.54,-2.3,1.5,.32,.67,'#838b8c')
  B(-11+j*4.8,15.72,-2.3,1.6,.08,.73,'#b5b5a7')
 }
 const ac=texture(128,84,c=>{
   c.fillStyle='#efe9da';c.fillRect(0,0,128,84);c.fillStyle='#52616b';c.beginPath();c.arc(47,42,35,0,PI*2);c.fill()
   c.strokeStyle='#c1c6c0';c.lineWidth=2
   for(let j=5;j<35;j+=4){c.beginPath();c.arc(47,42,j,0,PI*2);c.stroke()}
   c.fillStyle='#458bc4';c.fillRect(93,10,24,10)
 })
 const acMat=new T.MeshLambertMaterial({map:ac})
 const windows=[]
 for(const side of [1,-1]){
  for(let j=0;j<12;j++){
   const x=ox+(j-5.5)*2.12,z=oz+(j===0||j===11?4.31:4.56)*side
   const dir=j%2===0?-1:1
   if(j%2===1)B(x+1.01,.5*H,z+side*.16,.055,H,.06,'#e3cdad')
   for(let f=0;f<6;f++){
    const y=f*F+1.48,xx=x-dir*.22
    B(xx,y,z,1.32,1.39,.15,'#28394a')
    B(xx,y-.71,z+side*.052,1.45,.08,.29,'#c8b9a2')
    B(xx,y+.32,z+side*.135,1.22,.043,.04,'#213749')
    for(const off of [-.32,.33])B(xx+off,y,z+side*.138,.04,1.28,.05,'#273643')
    windows.push({x:xx,y,z:z+.098*side,f:f+1,j,side,rand:rand()})
    const ax=x+dir*.69
    B(ax,y-.84,z+side*.23,.83,.09,.58,f===0?'#d6c7ac':'#9c5b4d')
    B(ax,y-.58,z+side*.3,.65,.41,.36,'#f6f4e8',0,boxGeo,acMat)
   }
  }
 }
 const pane=new T.InstancedMesh(boxGeo,new T.MeshBasicMaterial(),windows.length)
 windows.forEach(({x,y,z},i)=>{v.position.set(x,y,z);v.scale.set(1.18,1.24,.023);v.rotation.set(0,0,0);v.updateMatrix();pane.setMatrixAt(i,v.matrix)})
 scene.add(pane)
 // Paths, low hedges, reading pergola and small lamps
 function tree(x,z,h,tone){
   B(x,h*.29,z,.15,h*.58,.16,'#755343')
   const col=tone||['#6a926d','#416f61','#99ad66','#d79046','#739859'][Math.floor(rand()*5)]
   for(let j=0;j<6;j++){
    const a=j/5*PI*2
    const dx=j===5?0:Math.cos(a)*.53,dz=j===5?0:Math.sin(a)*.55
    B(x+dx,h*(j===5?.88:.69)+rand()*.24,z+dz,h*.38,h*.48,h*.38,col,a,ballGeo)
   }
 }
 for(let i=0;i<37;i++){
  const x=-14+i*.72;B(x,.36+rand()*.12,4.79,.98,.67+rand()*.31,.85,i%3?'#4f7850':'#689953',rand(),ballGeo)
 }
 for(const x of [-14.6,-9.1,-3.4,3.1,9.1,12.1])tree(x,5,2.6+rand()*1.6)
 for(let i=0;i<13;i++)tree(-17+i*2.4,-8.9,3.6+rand()*3)
 for(let i=0;i<6;i++)tree(-18.2,i*2.6-9,3.6+rand()*2)
 for(let j=0;j<3;j++)tree(12.7,j*3.8-6,2.9,'#9ca45f')
 for(const x of [-13,-2,10.8]){
  B(x,2,7.25,.077,4,.077,'#364553');B(x+.37,4,7.25,.86,.082,.14,'#435d67');B(x+.51,3.92,7.25,.58,.07,.13,'#fff3ae')
 }
 for(const x of [-6,.4,6.4]){
   for(const offset of [-.64,.64])B(x+offset,.34,5.8,.1,.45,.45,'#384456')
   B(x,.61,5.8,1.8,.12,.49,'#935439')
 }
 B(-16.1,.12,1.45,2.9,.21,8,'#cabcab')
 for(let i=0;i<5;i++){
  for(const x of [-17.3,-14.9])B(x,1.55,i*1.7-2,.14,3,.15,'#f4e9cb')
  B(-16.1,3,i*1.7-2,2.54,.14,.15,'#f4e9cb')
 }
 for(let j=0;j<8;j++)B(-17.25+j*.33,3.11,1.4,.13,.08,7,'#b3885d')
 flush()
 const hit=new T.Box3(new T.Vector3(ox-13,0,oz-4.56),new T.Vector3(ox+13,H,oz+4.56))
 const band=new T.Mesh(new T.BoxGeometry(26.34,2.35,9.47),new T.MeshBasicMaterial({color:0xffc059,transparent:true,opacity:.095,depthWrite:false}))
 const outline=new T.LineSegments(new T.EdgesGeometry(band.geometry),new T.LineBasicMaterial({color:0xffdf8b,transparent:true,opacity:.88}))
 band.add(outline);scene.add(band)
 let angle=.66,tilt=.39,zoom=1,width=0,height=0,activeFloor=3,block=null,sceneState='',frame=0
 let onview=null
 const render=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;renderer.render(scene,camera)})}
 let timeT=12
 function applyLight(t){
  if(Math.abs(t-timeT)<1e-4)return
  timeT=t
  const L=lightAt(t)
  sun.position.copy(L.sun);sun.intensity=L.day?0.35+2.15*Math.pow(L.elev,.75):0
  sun.color.set(L.elev<.3?0xff9a55:0xfff2d9)
  moon.position.copy(L.moon);moon.intensity=(L.night?0.55:clamp((6-L.h)/1.5,0,1)*0.55)
  moon.color.set(0x9db4ff)
  ambient.intensity=0.55+1.35*L.dayMix+0.15*Math.max(L.dusk,L.dawn)
  if(L.day)ambient.color.copy(mixC(0xfff6ed,0xfffbf0,L.dayMix))
  else if(L.night)ambient.color.set(0x93a7dd)
  else ambient.color.copy(mixC(0xffd9b8,0x93a7dd,clamp((L.h-18.5)/1.5,0,1)))
  sunDisc.position.copy(L.sun).multiplyScalar(1.45);sunDisc.lookAt(camera.position)
  sunDisc.material.opacity=L.day?clamp(L.elev*6,0,.95):0
  moonDisc.position.copy(L.moon).multiplyScalar(1.45);moonDisc.lookAt(camera.position)
  moonDisc.material.opacity=L.night?0.8:clamp((6-L.h)/1.5,0,1)*0.8
  render()
 }
 function pose(){
  const ratio=width/height
  const span=Math.max(51,ratio*34)/zoom
  Object.assign(camera,{left:-span/2,right:span/2,top:span/ratio/2,bottom:-span/ratio/2})
  const y=6.65
  camera.position.set(80*Math.sin(angle)*Math.cos(tilt),y+80*Math.sin(tilt),80*Math.cos(angle)*Math.cos(tilt))
  camera.lookAt(-.65,y,.1);camera.updateProjectionMatrix();render()
  if(onview)onview(angle+Math.PI)
 }
 function resize(){width=host.clientWidth||1;height=host.clientHeight||1;renderer.setSize(width,height);pose()}
 new ResizeObserver(resize).observe(host);resize()
 let press
 canvas.onpointerdown=e=>{press=[e.clientX,e.clientY,angle,tilt];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
  if(!press)return
  const dx=e.clientX-press[0],dy=e.clientY-press[1]
  if(Math.hypot(dx,dy)>4){press[4]=1;angle=press[2]-dx*.007;tilt=T.MathUtils.clamp(press[3]+dy*.004,.09,1.05);pose()}
 }
 canvas.onpointercancel=()=>press=null
 canvas.onpointerup=e=>{
  const p=press;press=null;if(!p||p[4])return
  const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster()
  camera.updateMatrixWorld();ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-2*(e.clientY-rect.top)/rect.height),camera)
  const point=ray.ray.intersectBox(hit,new T.Vector3())
  if(point)select(T.MathUtils.clamp(Math.floor(point.y/F)+1,1,6))
 }
 function act(op){
  if(op==='home'){zoom=1;angle=.66;tilt=.39}
  if(op==='plus'||op==='minus')zoom=T.MathUtils.clamp(zoom+(op==='plus'?.12:-.12),.77,1.63)
  if(op==='turn')angle+=PI/2
  pose()
 }
 let wasClosed=false,anim=0,paintNow=null
 const glowMap=texture(64,64,c=>{let g=c.createRadialGradient(32,32,0,32,32,31);g.addColorStop(0,'rgba(255,196,105,.48)');g.addColorStop(.5,'rgba(255,154,58,.12)');g.addColorStop(1,'rgba(255,150,45,0)');c.fillStyle=g;c.fillRect(0,0,64,64)})
 const glow=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:glowMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}),windows.length)
 glow.frustumCulled=false;scene.add(glow)
 function update(s,f,b,t,room){
  applyLight(t)
  const night=hourOf(timeT).night
  const key=[s.version,f,b,timeT.toFixed(2),s.me.id,room].join(',')
  if(sceneState===key)return;sceneState=key
  if(block!==b){mark(b);block=b}
  activeFloor=f;band.position.set(ox,(activeFloor-.5)*F,oz)
  const on=s.closed||night
  const reveal=s.closed&&!wasClosed&&!matchMedia('(prefers-reduced-motion: reduce)').matches
  wasClosed=s.closed;cancelAnimationFrame(anim)
  const focus=room
  function paint(t){
  let lights=0
  const sunDir=sun.position.clone().normalize()
  const dayM=lightAt(timeT).dayMix
  windows.forEach((w,i)=>{
   const n=1+Math.floor((w.side===1?w.j:11-w.j)*s.config.perFloor/12)
   const room=s.rooms.find(q=>q.building===b&&q.no===w.f*100+n)
   const warm=t>=(w.f-1)*.12+w.j*.02&&(room.id===focus||room.self||(on&&room.used&&w.rand<.35+.6*room.used/room.cap)||(!on&&w.rand<.13&&room.used))
   if(warm){v.position.set(w.x,w.y,w.z+.127*w.side);v.rotation.set(0,0,0);v.scale.set(night?3.75:2.1,night?3.85:2.1,1);v.updateMatrix();glow.setMatrixAt(lights++,v.matrix)}
   // 窗面采光：受光墙 + 沿楼体轴向的早晚斜射（东升照亮东端，西落照亮西端）
   const sunIn=clamp(.5+.4*Math.max(0,w.side===1?sunDir.z:-sunDir.z)+.55*(sunDir.x*w.x/13)*(1-Math.abs(sunDir.y))*dayM,0,1.25)
   pane.setColorAt(i,new T.Color(warm?(room.self?0xffaf37:w.rand>.45?0xffc16c:0xffe4a6):(w.f===f?0x9ddfdb:(night?0x30456c:mixC([0x6991a8,0x527590,0x355b77,0x80a2b6][i%4],0xfff1c8,sunIn*.75)))))
  });glow.count=lights;glow.instanceMatrix.needsUpdate=true;pane.instanceColor.needsUpdate=true;render()
  }
  if(reveal){
   const start=performance.now()
   function step(now){const t=Math.min(1,(now-start)/1800);paint(t);if(t<1)anim=requestAnimationFrame(step)}
   anim=requestAnimationFrame(step)
  }else paint(1)
  paintNow=paint
 }
 return {act,update,light:t=>{applyLight(t);if(paintNow)paintNow(1)},view:()=>angle+Math.PI,set onview(fn){onview=fn}}
}
