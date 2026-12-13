// 从应用目录运行 node 对照实验.mjs 。只使用合成数据，不发送网络请求。
import {seed,fields,plan,pair,check,roomPeople,validate,interests} from './engine.mjs'
import {strict as assert} from 'node:assert'
import {cpus} from 'node:os'
function rng(n){
 return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}
}
function fixture(n){
 const s=seed(),random=rng(n+13059),sample=xs=>xs[Math.floor(random()*xs.length)]
 const names=['7-301','7-302','7-303','7-304']
 const rooms=Object.fromEntries(names.map(id=>[id,{...s.rooms[id],ids:[]}]))
 const people={}
 for(let i=0;i<16;i++){
  const id='U'+String(i+1).padStart(2,'0')
  const p=people[id]={...s.people.lin,id,name:id,room:i<4?names[i]:null,mode:i<4?'A':'B',
    does:[],avoid:[],mind:[],likes:[...new Set([sample(interests),sample(interests)])]}
  if(p.room)rooms[p.room].ids.push(id)
  for(const [k,v] of Object.entries(fields))p[k]=sample(v)
  const x=random()
  if(x<.2)p.does=['夜间语音']
  else if(x<.38)p.avoid=['夜间语音']
  else if(x<.6)p.mind=['夜间语音']
 }
 return {...s,people,rooms}
}
function baseline(state,n){
 const s=structuredClone(state),random=rng(n+75557)
 const shuffle=xs=>{for(let i=xs.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[xs[i],xs[j]]=[xs[j],xs[i]]}return xs}
 const free=shuffle(Object.values(s.people).filter(p=>!p.room))
 for(const p of free){
  const slots=Object.values(s.rooms).flatMap(r=>Array(r.cap-r.ids.length).fill(r))
  const r=shuffle(slots).find(r=>!check(p,r,roomPeople(s,r)))
  if(!r){s.pending.push(p.id);continue}
  p.room=r.id;r.ids.push(p.id)
 }
 s.closed=true;validate(s);return s
}
// 仅对出现待协调的样本做穷举校对。四间各已住一人，枚举每间可加入的三人组。
function possible(s){
 const rooms=Object.values(s.rooms),pool=Object.values(s.people).filter(p=>!p.room)
 const sets=rooms.map(r=>{
  const choices=[]
  for(let a=0;a<10;a++)for(let b=a+1;b<11;b++)for(let c=b+1;c<12;c++){
   const g=roomPeople(s,r)
   if([a,b,c].every(i=>{if(check(pool[i],r,g))return false;g.push(pool[i]);return true}))choices.push((1<<a)|(1<<b)|(1<<c))
  }
  return choices
 }).sort((a,b)=>a.length-b.length)
 const seen=new Set()
 function visit(i,used){
  if(i===4)return used===4095
  if(seen.has(used))return false
  seen.add(used)
  return sets[i].some(mask=>!(used&mask)&&visit(i+1,used|mask))
 }
 return visit(0,0)
}
function stats(s){
 let sum=0,pairs=0
 for(const r of Object.values(s.rooms)){
  const g=roomPeople(s,r)
  for(let i=0;i<g.length;i++)for(const other of g.slice(i+1)){sum+=pair(g[i],other).score;pairs++}
 }
 return {sum,pairs,left:s.pending.length}
}
const trials=200,arm=()=>({sum:0,pairs:0,left:0,full:0,matchedSum:0})
const results={trials,studentsPerTrial:16,placedInitially:4,random:arm(),algorithm:arm(),unresolved:[],bothFull:0,wins:0,draws:0}
// 按实测人数、耗时和机器记录，只反映本机单机串行运算，不代表并发成绩或真实满意度。
const measure={node:process.version,platform:process.platform,arch:process.arch,
  cpuCount:cpus().length,startedAt:new Date().toISOString()}
const clock=()=>Number(process.hrtime.bigint())
let randomMs=0,algorithmMs=0
for(let i=1;i<=trials;i++){
 const s=fixture(i)
 let t=clock();const a=baseline(s,i);randomMs+=clock()-t
 t=clock();const b=plan(s);algorithmMs+=clock()-t
 for(const x of [a,b]){
  validate(x)
  for(const p of Object.values(s.people))if(p.room)assert.equal(p.room,x.people[p.id].room)
 }
 const A=stats(a),B=stats(b)
 if(B.left)results.unresolved.push({scenario:i,remaining:B.left,possible:possible(s)})
 for(const [r,d] of [[results.random,A],[results.algorithm,B]]){
  r.sum+=d.sum;r.pairs+=d.pairs;r.left+=d.left
  if(!d.left)r.full++
 }
 if(!A.left&&!B.left){
  assert(A.pairs===24&&B.pairs===24);results.bothFull++
  results.random.matchedSum+=A.sum;results.algorithm.matchedSum+=B.sum
  if(B.sum>A.sum)results.wins++
  if(B.sum===A.sum)results.draws++
 }
}
Object.assign(results,{
  measure:{...measure,students:trials*results.studentsPerTrial},
  elapsedMs:{random:Math.round(randomMs/1e6*100)/100,algorithm:Math.round(algorithmMs/1e6*100)/100},
  note:'本机单机串行实测耗时，房源容量不等于并发成绩，分数不代表真实满意度'
})
console.log(JSON.stringify(results,null,2))
