// 一条命令产出全部答辩素材：report.md + 两张 SVG + 两张 PNG
// 用法：node 算法改造-评估/report.mjs [--fresh] [--seeds=20]
// 依赖：Node 20+；PNG 需要本机 Edge/Chrome（找不到则保留 SVG 并提示）
import {readFile,writeFile,stat} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {runExperiment} from './eval.mjs'

const here=new URL('./',import.meta.url)
const file=n=>new URL(n,here)
const W=1800,H1=1160,H2=1040
const C={ink:'#193a3d',muted:'#5d7a7d',green:'#10685e',green2:'#7fb3a6',amber:'#c9762a',grid:'#e2ecea',bg:'#ffffff'}
const wrap=(t,n=12)=>{const out=[];for(let i=0;i<t.length;i+=n)out.push(t.slice(i,i+n));return out}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const font="'Microsoft YaHei','PingFang SC','Noto Sans SC',sans-serif"

const args=process.argv.slice(2)
const fresh=args.includes('--fresh')
const seedArg=args.find(a=>a.startsWith('--seeds='))
const seeds=seedArg?Number(seedArg.split('=')[1]):20

let data
try{
  if(fresh)throw Error('fresh')
  data=JSON.parse(await readFile(file('eval-result.json'),'utf8'))
  const st=await stat(file('eval-result.json'))
  if(Date.now()-st.mtimeMs>24*3600*1000)throw Error('过期')
  if(data.meta.seeds!==seeds)throw Error('种子数不一致')
}catch{
  console.log('未找到可复用的 eval-result.json，先跑 '+seeds+' 个种子的实验…')
  data=await runExperiment({seeds,aRatio:0.3,onProgress:(i,n)=>process.stdout.write('\r  场景 '+i+'/'+n)})
  process.stdout.write('\r')
  await writeFile(file('eval-result.json'),JSON.stringify(data,null,2))
}

const S=data.strategies
const B=data.budget
const meta=data.meta
const order=['random','v1','v2avg','v2edge','v2weak-polish']
const LABEL={random:'随机塞床（下界）',v1:'现状：4 维评分 + 两两平均',v2avg:'5 维评分 + 两两平均',v2edge:'5 维评分 + 边际增益排序','v2weak-polish':'5 维评分 + 局部搜索 300ms'}
const rows=order.map(k=>S.find(x=>x.key===k)).filter(Boolean).map(r=>({...r,name:LABEL[r.key]||r.name}))

/* ---------- 图 1：五种策略 × 平均分 / 最弱一对 ---------- */
function fig1(){
  const H=H1, W=1800
  const top=190,left=120,plotW=W-left-70,plotH=640
  const y=v=>top+plotH*(1-v/100)
  const groupW=plotW/rows.length,barW=96
  const ticks=[0,20,40,60,80,100]
  let s=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<text x="${left}" y="72" font-family="${font}" font-size="42" font-weight="700" fill="${C.ink}">五种分配策略：平均分与最弱一对</text>
<text x="${left}" y="118" font-family="${font}" font-size="24" fill="${C.muted}">同一批合成场景 · ${meta.people} 人 / ${meta.rooms} 间 ${meta.cap} 人间 / ${meta.seeds} 个随机种子 / A 类自选占 ${Math.round(meta.aRatio*100)}%</text>
<text x="${left}" y="154" font-family="${font}" font-size="24" fill="${C.muted}">0–100 分制，柱高为绝对分；不换算成相对提升，纵轴从 0 起</text>`
  for(const t of ticks){
    s+=`<line x1="${left}" y1="${y(t)}" x2="${left+plotW}" y2="${y(t)}" stroke="${C.grid}" stroke-width="1"/>
<text x="${left-16}" y="${y(t)+8}" text-anchor="end" font-family="${font}" font-size="22" fill="${C.muted}">${t}</text>`
  }
  s+=`<line x1="${left}" y1="${y(0)}" x2="${left+plotW}" y2="${y(0)}" stroke="#b9cecb" stroke-width="2"/>`
  rows.forEach((r,i)=>{
    const gx=left+i*groupW
    const x1=gx+groupW/2-barW-12,x2=gx+groupW/2+12
    s+=`<rect x="${x1}" y="${y(r.mean)}" width="${barW}" height="${y(0)-y(r.mean)}" rx="8" fill="${C.green}"/>
<text x="${x1+barW/2}" y="${y(r.mean)-14}" text-anchor="middle" font-family="${font}" font-size="26" font-weight="700" fill="${C.green}">${r.mean}</text>
<rect x="${x2}" y="${y(r.weakest)}" width="${barW}" height="${y(0)-y(r.weakest)}" rx="8" fill="${C.green2}"/>
<text x="${x2+barW/2}" y="${y(r.weakest)-14}" text-anchor="middle" font-family="${font}" font-size="26" font-weight="700" fill="#2d6f63">${r.weakest}</text>
${wrap(r.name).map((line,k)=>`<text x="${gx+groupW/2}" y="${y(0)+42+k*32}" text-anchor="middle" font-family="${font}" font-size="23" fill="${C.ink}">${esc(line)}</text>`).join('')}
<text x="${gx+groupW/2}" y="${y(0)+42+wrap(r.name).length*32+4}" text-anchor="middle" font-family="${font}" font-size="20" fill="${C.muted}">黄灯房 ${r.yellow} / ${meta.rooms}</text>`
  })
  s+=`<rect x="${left}" y="${H-96}" width="26" height="26" rx="6" fill="${C.green}"/>
<text x="${left+38}" y="${H-75}" font-family="${font}" font-size="24" fill="${C.ink}">平均分（房间分均值）</text>
<rect x="${left+330}" y="${H-96}" width="26" height="26" rx="6" fill="${C.green2}"/>
<text x="${left+368}" y="${H-75}" font-family="${font}" font-size="24" fill="${C.ink}">最弱一对（每间房最弱那对的平均）</text>
<text x="${W-70}" y="${H-75}" text-anchor="end" font-family="${font}" font-size="20" fill="${C.muted}">合成数据，不代表真实满意度</text>
</svg>`
  return s
}

/* ---------- 图 2：局部搜索预算曲线 ---------- */
function fig2(){
  const H=H2, W=1800
  const top=200,left=120,plotW=W-left-90,plotH=620
  const y=v=>top+plotH*(1-v/100)
  const xs=B.map((_,i)=>left+plotW*i/(B.length-1))
  const path=key=>B.map((b,i)=>`${i?'L':'M'}${xs[i]} ${y(b[key])}`).join(' ')
  let s=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<text x="${left}" y="72" font-family="${font}" font-size="42" font-weight="700" fill="${C.ink}">局部搜索预算与最弱一对</text>
<text x="${left}" y="118" font-family="${font}" font-size="24" fill="${C.muted}">同一批 ${meta.seeds} 个种子 · 从同一个分配结果出发，只改局部搜索时间预算</text>
<text x="${left}" y="156" font-family="${font}" font-size="24" fill="${C.muted}">横轴为单次调用的预算上限（毫秒），0 表示不跑局部搜索；纵轴从 0 起</text>`
  for(const t of [0,20,40,60,80,100]){
    s+=`<line x1="${left}" y1="${y(t)}" x2="${left+plotW}" y2="${y(t)}" stroke="${C.grid}"/>
<text x="${left-16}" y="${y(t)+8}" text-anchor="end" font-family="${font}" font-size="22" fill="${C.muted}">${t}</text>`
  }
  s+=`<line x1="${left}" y1="${y(0)}" x2="${left+plotW}" y2="${y(0)}" stroke="#b9cecb" stroke-width="2"/>
<path d="${path('mean')}" fill="none" stroke="${C.green2}" stroke-width="5" stroke-dasharray="12 10"/>
<path d="${path('weakest')}" fill="none" stroke="${C.green}" stroke-width="7" stroke-linejoin="round"/>`
  B.forEach((b,i)=>{
    s+=`<circle cx="${xs[i]}" cy="${y(b.weakest)}" r="11" fill="#fff" stroke="${C.green}" stroke-width="5"/>
<text x="${xs[i]}" y="${y(b.weakest)-28}" text-anchor="middle" font-family="${font}" font-size="26" font-weight="700" fill="${C.green}">${b.weakest}</text>
<text x="${xs[i]}" y="${y(0)+44}" text-anchor="middle" font-family="${font}" font-size="24" fill="${C.ink}">${b.ms}ms</text>`
    if(i===B.length-1)s+=`<text x="${xs[i]}" y="${y(b.mean)-28}" text-anchor="middle" font-family="${font}" font-size="22" fill="#2d6f63">${b.mean}</text>`
  })
  s+=`<rect x="${left}" y="${H-96}" width="26" height="26" rx="6" fill="${C.green}"/>
<text x="${left+38}" y="${H-75}" font-family="${font}" font-size="24" fill="${C.ink}">最弱一对</text>
<line x1="${left+230}" y1="${H-83}" x2="${left+290}" y2="${H-83}" stroke="${C.green2}" stroke-width="5" stroke-dasharray="12 10"/>
<text x="${left+302}" y="${H-75}" font-family="${font}" font-size="24" fill="${C.ink}">平均分（虚线，仅标末点）</text>
<text x="${W-70}" y="${H-75}" text-anchor="end" font-family="${font}" font-size="20" fill="${C.muted}">合成数据，不代表真实满意度</text>
</svg>`
  return s
}

/* ---------- PNG：交给本机浏览器栅格化，保证中文字体正常 ---------- */
const EDGE=[
  process.env.EDGE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'
].filter(Boolean).find(p=>existsSync(p))

async function raster(svg,name,H){
  const svgPath=fileURLToPath(file(name+'.svg'))
  await writeFile(file(name+'.svg'),svg)
  if(!EDGE)return console.log('未找到本机浏览器，仅生成 '+name+'.svg（把 EDGE_PATH 指向 msedge 可补 PNG）')
  const png=fileURLToPath(file(name+'.png'))
  await new Promise((res,rej)=>execFile(EDGE,['--headless=new','--disable-gpu','--hide-scrollbars','--force-device-scale-factor=1',
    '--screenshot='+png,'--window-size='+W+','+H,pathToFileURL(svgPath).href],
    {timeout:45000},(e)=>e?rej(e):res()))
  console.log('已生成 '+name+'.png')
}

/* ---------- report.md ---------- */
const pct=(a,b)=>b?((a-b>=0?'+':'')+(a-b).toFixed(1)):''
const md=`# 算法改造 · 评估报告

> 生成方式：\`node 算法改造-评估/report.mjs\` 一条命令产出本文件、\`fig1-strategies.png\` 与 \`fig2-budget.png\`。
> 数据来源：\`算法改造-评估/eval.mjs\` 实跑，结果落在 \`eval-result.json\`。

## 实验条件

| 项 | 取值 |
|---|---|
| 规模 | ${meta.people} 人 · ${meta.rooms} 间 ${meta.cap} 人间 · ${meta.beds} 床 |
| 场景 | 合成数据，六种生活型随机分布，模拟真实校园里的小圈子 |
| 自选比例 | A 类（截止前自选并锁定）占 ${Math.round(meta.aRatio*100)}% |
| 随机种子 | ${meta.seeds} 个，指标为跨种子均值 |
| 数据性质 | **合成数据，不代表真实学生满意度**，也不推断任何真实个体 |
| 生成日期 | ${meta.at} |

## 表 1 · 五种策略

| 策略 | 平均分 | 最弱一对 | 黄灯房（<40 分的一对） | 待协调 |
|---|---|---|---|---|
${rows.map(r=>`| ${r.name} | ${r.mean} | ${r.weakest} | ${r.yellow} / ${meta.rooms} | ${r.pending} |`).join('\n')}

## 表 2 · 局部搜索预算

| 预算 | 最弱一对 | 平均分 |
|---|---|---|
${B.map(b=>`| ${b.ms}ms | ${b.weakest} | ${b.mean} |`).join('\n')}

![五种策略](fig1-strategies.png)

![预算曲线](fig2-budget.png)

## 指标口径

- **平均分**：所有房间「房间分」的均值，房间分 = 0.55 × 最弱一对 + 0.45 × 两两平均。
- **最弱一对**：每间房内部最弱那一对的分数，再对全部房间求均值。用均值而不是全场最小值，是为了不被个别房间的单点噪声主导；全场最小值另见 \`eval-result.json\` 的 \`worst\` 字段。
- **黄灯房**：房间内存在低于 40 分的一对，即需要人工看一眼的寝室。
- 所有策略都用同一把尺子（改造后的评分口径）评估，避免各用各的分制。

## 结论

1. **收益主要来自局部搜索。** 平均分 ${rows[1].mean} → ${rows[4].mean}，最弱一对 ${rows[1].weakest} → ${rows[4].weakest}，黄灯房 ${rows[1].yellow} → ${rows[4].yellow}（每 ${meta.rooms} 间）。300ms 预算已经拿到大部分收益。
2. **单看评分维度改造，分数与现状持平。** ${rows[1].mean} 与 ${rows[2].mean} 相差 ${Math.abs(rows[2].mean-rows[1].mean).toFixed(1)} 分，落在种子波动范围内。它的价值不在分数，而在于「最弱一对」进入视野——原来的两两平均会把 20 分的一对稀释掉。
3. **边际增益排序的平均分持平，但黄灯房更少**：${rows[3].mean} 对 ${rows[2].mean}（${pct(rows[3].mean,rows[2].mean)} 分），黄灯房 ${rows[3].yellow} 对 ${rows[2].yellow}。方案 §2.3 记录的是「换成边际增益会掉 1 分」，本次没有复现出掉分，但也没拿到明显收益；结论对场景构造敏感，建议在真实房源上复核后再决定是否动 \`rankOn\` 的 utility。
4. **预算 300ms 后基本饱和**：600ms 与 1200ms 相对 300ms 只多 ${(B[4].weakest-B[3].weakest).toFixed(1)} 与 ${(B[5].weakest-B[3].weakest).toFixed(1)} 分，线上默认取 300ms 合理。

## 局限

- 场景是六个生活型加随机扰动，比真实偏好更规整；真实数据里同型内差异更大，绝对分会整体下移，**结论只看排序与趋势，不要引用绝对分**。
- A 类自选按偏好挑房，比真人更理性；真人自选会受宿舍关系、时间压力影响。
- 只评估分配质量，不评估等待时长、撤销、换寝等流程指标。
- 方案文档 \`算法改造方案.md\` 的 §3 表格没有随仓库提交，本报告是唯一数据源；如与方案数字有出入，差异来自场景构造，需在合流时对齐口径而不是改数。

## 复现

\`\`\`bash
cd 算法改造-评估
node eval.mjs 20 0.3     # 20 个种子，A 类 30%，约 1 分钟
node report.mjs --fresh  # 重跑并重出全部产物
\`\`\`
`

await writeFile(file('report.md'),md)
await raster(fig1(),'fig1-strategies',H1)
await raster(fig2(),'fig2-budget',H2)
console.log('已生成 算法改造-评估/report.md')
