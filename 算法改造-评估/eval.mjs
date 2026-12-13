// 对照实验：同一批合成场景下比较五种分配策略，用同一把尺子（v2 评分）打分。
// 用法：node 算法改造-评估/eval.mjs [种子数=20] [A类比例=0.3]
// 输出：控制台摘要 + 算法改造-评估/eval-result.json（供 report.mjs 出图）
import {writeFile} from 'node:fs/promises'
import {plan as planV1} from '../engine.mjs'
import {planV2,polish,roomStats,pair,scenario,rng,shuffle} from './engine-v2.mjs'

const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null
const round=(x,n=1)=>x==null?null:Math.round(x*10**n)/10**n

/* 统一指标：都按 v2 的 0–100 分制，与分配时用哪套评分无关
   最弱一对 = 每个房间「最弱的一对」的平均（房间级指标，抗单点噪声）
   worst    = 全场最差的一对（保守口径，只作附注） */
export function metrics(s){
  const rooms=Object.values(s.rooms).filter(r=>r.ids.length>=1)
  const groups=rooms.map(r=>r.ids.map(id=>s.people[id])).filter(g=>g.length>=2)
  const stats=groups.map(g=>roomStats(g))
  const pairs=[]
  for(const g of groups)for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++)pairs.push(pair(g[i],g[j]).score)
  return {
    mean:round(mean(stats.map(x=>x.score))),
    weakest:round(mean(stats.map(x=>x.min))),
    worst:pairs.length?Math.min(...pairs):null,
    yellow:groups.filter(g=>{
      for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++)if(pair(g[i],g[j]).score<40)return true
      return false
    }).length,
    pending:s.pending.length
  }
}

/* 下界参考：A 类保留，其余随机塞空床，完全不看偏好 */
function randomFill(base,rand){
  const s=structuredClone(base)
  const free=Object.values(s.rooms).filter(r=>r.ids.length<r.cap)
  const pool=shuffle(Object.values(s.people).filter(p=>!p.room&&!p.locked),rand)
  const pending=[]
  for(const p of pool){
    const r=free.find(x=>x.ids.length<x.cap)
    if(!r){pending.push(p.id);continue}
    p.room=r.id;p.mode='B';p.locked=false;r.ids.push(p.id)
  }
  s.pending=pending;s.closed=true
  return s
}

export const strategies=[
  {key:'random',name:'随机塞床（下界）',run:(base,rand)=>randomFill(base,rand)},
  {key:'v1',name:'现状：4 维评分 + 两两平均',run:base=>planV1(base)},
  {key:'v2avg',name:'5 维评分 + 两两平均',run:base=>planV2(base)},
  {key:'v2edge',name:'5 维评分 + 边际增益排序',run:base=>planV2(base,{ranker:'edge'})},
  {key:'v2weak-polish',name:'5 维评分 + 局部搜索 300ms',run:base=>{const s=planV2(base);const r=polish(s,{budgetMs:300});s.polish=r;return s}}
]

export const budgets=[0,50,150,300,600,1200]

export async function runExperiment({seeds=20,aRatio=0.3,people=288,rooms=48,cap=6,onProgress}={}){
  const per={},curve={}
  for(const st of strategies)per[st.key]={mean:[],weakest:[],worst:[],yellow:[],pending:[]}
  for(const b of budgets)curve[b]={weakest:[],mean:[]}
  for(let i=1;i<=seeds;i++){
    const base=scenario({people,rooms,cap,seed:i,aRatio})
    const rand=rng(1000+i)
    for(const st of strategies){
      const out=st.run(structuredClone(base),rand)
      const m=metrics(out)
      per[st.key].mean.push(m.mean)
      per[st.key].weakest.push(m.weakest)
      per[st.key].worst.push(m.worst)
      per[st.key].yellow.push(m.yellow)
      per[st.key].pending.push(m.pending)
    }
    const graded=planV2(structuredClone(base))
    for(const b of budgets){
      const s=b?structuredClone(graded):graded
      if(b)polish(s,{budgetMs:b,rand:rng(2000+i)})
      const m=metrics(s)
      curve[b].weakest.push(m.weakest)
      curve[b].mean.push(m.mean)
    }
    onProgress?.(i,seeds)
  }
  const pack=o=>({mean:round(mean(o.mean)),weakest:round(mean(o.weakest)),worst:round(Math.min(...o.worst)),yellow:round(mean(o.yellow)),pending:round(mean(o.pending),2)})
  return {
    meta:{seeds,people,rooms,cap,aRatio,beds:rooms*cap,data:'合成数据 · 不代表真实满意度',at:new Date().toISOString().slice(0,10)},
    strategies:strategies.map(st=>({key:st.key,name:st.name,...pack(per[st.key])})),
    budget:budgets.map(b=>({ms:b,weakest:round(mean(curve[b].weakest)),mean:round(mean(curve[b].mean))}))
  }
}

if(process.argv[1]&&process.argv[1].endsWith('eval.mjs')){
  const seeds=Number(process.argv[2]||20),aRatio=Number(process.argv[3]||0.3)
  const t0=Date.now()
  const out=await runExperiment({seeds,aRatio,onProgress:(i,n)=>process.stdout.write('\r场景 '+i+'/'+n)})
  process.stdout.write('\r')
  console.log('种子',seeds,'· A 类占',Math.round(aRatio*100)+'%','· 用时',((Date.now()-t0)/1000).toFixed(1)+'s')
  console.table(out.strategies.map(x=>({策略:x.name,平均分:x.mean,最弱一对:x.weakest,黄灯房:x.yellow,待协调:x.pending})))
  console.table(out.budget.map(x=>({预算ms:x.ms,最弱一对:x.weakest,平均分:x.mean})))
  await writeFile(new URL('./eval-result.json',import.meta.url),JSON.stringify(out,null,2))
  console.log('已写入 算法改造-评估/eval-result.json')
}
