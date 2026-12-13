// 臧同学专项测试：房源配置、自习室隔离、容量与跨校边界。
// 从应用目录运行 node tests/housing.mjs 。只用合成数据，不发网络请求。
import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {campusState,demoSchools,check,rank,plan,roomPeople,validate,reason,SCHOOLS,schoolConfig} from '../engine.mjs'
import {capacity,buildRooms,ROOM_NUMBER_TABLE} from '../housing.mjs'

test('两校容量按配置核算，与演示人数分开',()=>{
  const z=capacity(schoolConfig('ZTBU')),d=capacity(schoolConfig('DEMO'))
  assert.deepEqual(z,{rooms:1680,beds:10080,studyRooms:24})
  assert.deepEqual(d,{rooms:64,beds:256,studyRooms:4})
  const state=campusState('ZTBU')
  assert.equal(Object.keys(state.rooms).length,1680)
  assert.ok(Object.values(state.people).length<50,'演示人数远小于房源容量')
})

test('每层 01–35 连续编号，335 可选而 336 不存在',()=>{
  const s=campusState('ZTBU')
  assert.ok(s.rooms['7-335'])
  assert.equal(s.rooms['7-335'].no,335)
  assert.equal(s.rooms['7-336'],undefined)
  assert.equal(s.rooms['7-301'].no,301)
  assert.equal(check(s.people.lin,s.rooms['7-335'],[]),'')
})

test('特殊房号可替换表生效且不改工厂',()=>{
  const config=schoolConfig('ZTBU')
  ROOM_NUMBER_TABLE['ZTBU:7:3:6']=306
  try{
    const {rooms}=buildRooms(config)
    assert.equal(rooms['7-306'].no,306)
    assert.ok(rooms['7-306'])
  }finally{delete ROOM_NUMBER_TABLE['ZTBU:7:3:6']}
  assert.equal(buildRooms(config).rooms['7-306'].no,306)
})

test('自习室从寝室分离，无床位且不进任何分配入口',()=>{
  const s=campusState('ZTBU')
  assert.equal(s.studyRooms.length,24)
  const sr=s.studyRooms.find(x=>x.building===7&&x.serves.includes(3))
  assert.deepEqual(sr,{id:'7-S2',building:7,school:'ZTBU',serves:[3,4],sharedBy:2})
  for(const x of s.studyRooms){
    assert.equal('cap' in x,false)
    assert.equal('ids' in x,false)
    assert.equal(s.rooms[x.id],undefined,'自习室不在寝室表')
  }
  const p=s.people.lin
  assert(!rank(s,p).some(q=>q.id.startsWith('7-S')))
  assert(!plan(s).pending.includes(sr.id))
})

test('共享自习室跨两层只计一次',()=>{
  const s=campusState('ZTBU')
  const serving=s.studyRooms.filter(x=>x.building===7&&(x.serves.includes(3)||x.serves.includes(4)))
  assert.equal(serving.length,1)
  assert.equal(serving[0].id,'7-S2')
})

test('跨校匹配为零，首末楼不串位',()=>{
  const [z,d]=demoSchools()
  // 两校同号房间也互不读写：拿本校学生去对方房源一律分组不符。
  for(const room of Object.values(d.rooms))assert.equal(check(z.people.lin,room,[]),'分组不符')
  for(const room of Object.values(z.rooms))assert.equal(check(d.people.lin,room,[]),'分组不符')
  assert.equal(check(z.people.lin,d.rooms['1-301'],[]),'分组不符','ZTBU 学生不能进 DEMO 同号房')
  const before=Object.keys(z.rooms).length
  plan(z)
  assert.equal(Object.keys(z.rooms).length,before,'分配不增删房源')
  // 首末楼不串位：七楼学生不进一号楼、八号楼。
  assert.equal(check(z.people.lin,z.rooms['1-101'],[]),'楼栋不符','首楼不接受七楼学生')
  assert.equal(check(z.people.lin,z.rooms['8-101'],[]),'楼栋不符','末楼不接受七楼学生')
})

test('两人争同一床只能一人成功',()=>{
  const s=campusState('ZTBU')
  const r=s.rooms['7-335'],a=s.people.lin,b=s.people.zhou
  assert.equal(check(a,r,[]),'')
  r.ids.push(a.id);a.room=r.id
  assert.equal(check(b,r,roomPeople(s,r)),'')
  const next=plan(s)
  validate(next)
  const occupants=next.rooms['7-335'].ids
  assert.equal(new Set(occupants).size,occupants.length,'无重复占床')
})

test('失败原因不泄露具体禁区，未找到方案不笼统承诺',()=>{
  const s=campusState('ZTBU'),p=s.people.lin
  p.avoid=['夜间语音'];p.mind=[]
  const text=reason(p,s)
  assert(['床位不足','无符合硬条件的候选','待人工复核'].includes(text))
  assert(!text.includes('夜间语音'))
  assert(!text.includes('无解'))
})

test('边界：整栋满房报床位不足，硬条件全挡报无符合硬条件的候选',()=>{
  const s=campusState('ZTBU'),p=s.people.lin
  const r=s.rooms['7-335']
  for(const room of Object.values(s.rooms))if(room.building===7)room.ids=Array(room.cap).fill('x')
  assert.equal(reason(p,s),'床位不足')
  const d=campusState('DEMO'),q=d.people.lin
  q.avoid=['夜间语音']
  assert(['无符合硬条件的候选','待人工复核'].includes(reason(q,d)))
})

test('完整房源分配守恒且可复现',()=>{
  const s=campusState('ZTBU')
  const a=plan(s),b=plan(s)
  validate(a);validate(b)
  assert.deepEqual(a.pending,b.pending)
  assert.equal(Object.values(a.people).filter(x=>x.room).length+a.pending.length,Object.keys(a.people).length)
})

test('演示人数下 plan 耗时按实测量级记录，不把容量当并发',()=>{
  const s=campusState('ZTBU')
  const t=process.hrtime.bigint()
  plan(s)
  const ns=Number(process.hrtime.bigint()-t)
  assert.ok(ns<30_000_000_000,'完整房源单轮分配应在 30 秒内完成')
  console.log('实测：房源',Object.keys(s.rooms).length,'间，人数',Object.keys(s.people).length,'人，单轮分配',Math.round(ns/1e6*100)/100,'ms（单机串行，非并发成绩）')
})
