// 刘/丁 专项测试：算法改造 8 项契约（issue #12 · T4）
// 运行：node --test tests/algorithm.mjs
// 契约未合入前（#9 #10 未落地），自动对 算法改造-评估/engine-v2.mjs 自检，
// 保证测试本身可判；合入后自动切换到主 engine.mjs，无需改测试。
import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import * as main from '../engine.mjs'
import {check,validate} from '../engine.mjs'
import {scenario,planV2} from '../算法改造-评估/engine-v2.mjs'

const contractReady=typeof main.roomStats==='function'&&Array.isArray(main.fields?.air)
const M=contractReady?main:await import('../算法改造-评估/engine-v2.mjs')
console.log(contractReady?'算法测试目标：主 engine.mjs（契约已合入）':'算法测试目标：算法改造-评估/engine-v2.mjs（契约未合入，自检模式）')

const mk=(id,extra={})=>({
  id,name:id,school:'ZTBU',sex:'女',building:7,room:null,
  sleep:'23:00',clean:'每周三次',study:'图书馆',social:'随和',air:'适中',
  likes:[],does:[],avoid:[],mind:[],visible:true,shared:[],...extra
})

test('1 空调三档：同档 12、差一档 7、差两档 2',()=>{
  const s=(x,y)=>M.pair(mk('a',{air:x}),mk('b',{air:y})).scores[5]
  assert.equal(s('适中','适中'),12,'同档应为 12')
  assert.equal(s('怕冷','适中'),7,'差一档应为 7')
  assert.equal(s('怕冷','怕热'),2,'差两档应为 2')
})

test('2 缺省值兜底：没有 air 字段按适中算，不抛错',()=>{
  const a=mk('a');delete a.air
  const b=mk('b',{air:'适中'})
  let r
  assert.doesNotThrow(()=>{r=M.pair(a,b)},'缺 air 不能抛错')
  assert.equal(r.scores[5],12,'缺省应等于适中 vs 适中')
  const c=mk('c');delete c.air
  assert.equal(M.pair(c,mk('d')).scores[5],12,'两边都缺省也应按适中')
})

test('3 分项顺序：7 项，兴趣在第 5、空调第 6、介意项第 7 且为负',()=>{
  const a=mk('a',{likes:['篮球','阅读'],mind:['夜间语音']})
  const b=mk('b',{likes:['篮球','阅读'],does:['夜间语音']})
  const r=M.pair(a,b)
  assert.equal(r.scores.length,7,'scores 必须是 7 项')
  assert.equal(r.scores[4],10,'第 5 项是兴趣，两项共同兴趣应为 10')
  assert.equal(r.scores[5],12,'第 6 项是空调')
  assert.ok(r.scores[6]<0,'第 7 项介意项必须是负数')
  assert.equal(r.scores[6],-12,'一项介意扣 12')
})

test('4 混合分单调：有极弱一对时，房间分向最弱靠而不是被平均掩盖',()=>{
  const weakA=mk('A',{sleep:'22:30',clean:'每天',study:'图书馆',social:'喜欢安静',air:'怕冷'})
  const weakB=mk('B',{sleep:'01:00',clean:'每周一次',study:'宿舍',social:'喜欢热闹',air:'怕热'})
  const group=[weakA,weakB,mk('C'),mk('D'),mk('E'),mk('F')]
  const st=M.roomStats(group)
  assert.ok(st.min<40,'构造里应存在一对明显弱分，实际 '+st.min)
  assert.ok(st.score<st.mean,'房间分必须低于平均值，实际 '+st.score+' vs '+st.mean)
  assert.ok(st.score-st.min<st.mean-st.min,'必须比平均值更靠近最弱一对')
  const formula=Math.round(0.55*st.min+0.45*st.mean)
  assert.ok(Math.abs(st.score-formula)<=1,'score 应为 0.55*min+0.45*mean，实际 '+st.score+' vs '+formula)
})

test('5 weak 不泄露：摘要不出现 avoid / mind / does，weak 只有 id 与 name',()=>{
  const group=[mk('A',{mind:['夜间语音']}),mk('B',{does:['夜间语音'],avoid:['烟味']}),mk('C'),mk('D')]
  const out=M.summary(group)
  const text=JSON.stringify(out)
  for(const leak of ['avoid','mind','does'])assert.ok(!text.includes(leak),'摘要不能包含字段名 '+leak)
  assert.ok(Array.isArray(out.weak)&&out.weak.length===2,'weak 应是最弱的一对')
  for(const w of out.weak){
    assert.deepEqual(Object.keys(w).sort(),['id','name'],'weak 每一项只能有 id 和 name')
    assert.equal(typeof w.id,'string')
    assert.equal(typeof w.name,'string')
  }
})

test('6 未公开降级：有人 visible=false 时 weak 为 null、scores 为空、facts 仍给建议',()=>{
  const group=[mk('A'),mk('B'),mk('C',{visible:false}),mk('D')]
  const out=M.summary(group)
  assert.equal(out.weak,null,'未公开时不能给出最弱一对')
  assert.equal(out.scores.length,0,'未公开时不给分项')
  assert.ok(out.facts.length>0,'facts 仍要有协商建议')
  assert.ok(!JSON.stringify(out).includes('C'),'摘要不能带出未公开成员的痕迹')
})

test('7 polish 尊重锁定：锁定成员在任何交换后都不动',()=>{
  const people={}
  const add=p=>{people[p.id]=p;return p}
  add(mk('x',{air:'怕冷',sleep:'23:00'}))
  add(mk('y',{air:'怕热',sleep:'01:00',locked:true}))
  add(mk('z',{air:'怕热',sleep:'01:00'}))
  add(mk('w',{air:'怕冷',sleep:'23:00'}))
  const s={
    rooms:{
      R1:{id:'R1',building:7,floor:1,no:101,school:'ZTBU',sex:'女',cap:6,ids:['x','y']},
      R2:{id:'R2',building:7,floor:1,no:102,school:'ZTBU',sex:'女',cap:6,ids:['z','w']}
    },
    people,config:{cross:false,single:false},pending:[],closed:true,reasons:{}
  }
  for(const id of ['x','y'])people[id].room='R1'
  for(const id of ['z','w'])people[id].room='R2'
  const out=M.polish(s,{budgetMs:300,threshold:2})
  assert.equal(people.y.room,'R1','锁定成员不能换房')
  for(const p of Object.values(people))if(p.locked)assert.equal(p.room,people.y.room,'所有锁定成员保持原位')
  assert.ok(out.swaps>=0)
  // 全员锁定时不产生任何交换
  for(const p of Object.values(people))p.locked=true
  const none=M.polish(s,{budgetMs:300})
  assert.equal(none.swaps,0,'全员锁定时不应发生交换')
})

test('8 polish 守恒与幂等：288 人 48 间，交换后守恒、可收敛、超预算即返回',()=>{
  const base=planV2(scenario({people:288,rooms:48,cap:6,seed:42,aRatio:0.3}))
  const before={}
  for(const p of Object.values(base.people))if(p.locked)before[p.id]=p.room
  const s=structuredClone(base)
  // 幂等必须用固定随机源验证：契约默认 rand=Math.random，每次抽样顺序不同会震荡，
  // 用同一 LC 种子连跑两次才可判定实现是否收敛（见 PR #16 诊断）。
  const fixedRand=(()=>{let x=42;return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)})()
  M.polish(s,{budgetMs:2000,threshold:2,rand:fixedRand})
  validate(s)
  for(const [id,room] of Object.entries(before))assert.equal(s.people[id].room,room,'锁定成员交换前后必须一致')
  const again=M.polish(s,{budgetMs:2000,threshold:2,rand:fixedRand})
  assert.equal(again.swaps,0,'固定随机源下收敛后第二次调用应 0 交换')
  // 耗时断言对机器负载敏感：跑三次取中位数，避免偶发抖动把测试变 flaky
  const runs=[]
  let timed
  for(let i=0;i<3;i++){
    timed=structuredClone(base)
    runs.push(M.polish(timed,{budgetMs:50,threshold:2}).ms)
  }
  const sorted=runs.slice().sort((a,b)=>a-b)
  assert.ok(sorted[1]<=80,'预算 50ms 时中位耗时不能超过 80ms，三次实测 '+runs.join(' / ')+'ms')
  validate(timed)
  for(const r of Object.values(timed.rooms))assert.ok(r.ids.length<=r.cap,'交换不能超出房容量')
  for(const r of Object.values(timed.rooms)){
    const group=r.ids.map(id=>timed.people[id])
    assert.ok(group.every((p,i)=>!check(p,r,group.filter((_,j)=>j!==i),timed.config)),'交换后不能破坏硬规则')
  }
})
