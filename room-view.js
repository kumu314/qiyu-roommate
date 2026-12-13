// 上床下桌床位示意 · 原创 SVG
// 床位号与占用情况来自服务端 room.beds；不含姓名、内部物品或实景照片，仅为房型示意。
// 空床在 pickable 时可点击选中（data-act="bed"），已占床位不可选。

const CN = ['零','一','二','三','四','五','六','七','八','九','十']
const bedLabel = n => CN[n] || String(n)

// 单个上床下桌单元：上铺床板 + 下铺书桌 + 立梯。taken 决定配色，绝不渲染姓名。
function unit(bed, opt){
  const n = bed.n
  const taken = !!bed.taken
  const mine = !!bed.mine
  const selected = !mine && !!opt.selected && opt.selected === n
  const fill = taken ? 'var(--rv-taken)' : 'var(--rv-free)'
  const desk = taken ? 'var(--rv-taken-2)' : 'var(--rv-free-2)'
  const line = taken ? 'var(--rv-taken-line)' : 'var(--rv-free-line)'
  const status = mine ? '我的床' : taken ? '已占' : selected ? '已选' : '空位'
  const svg = `<svg viewBox="0 0 120 116" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <rect x="6" y="8" width="108" height="28" rx="6" fill="${fill}" stroke="${line}" stroke-width="1.6"/>
    <rect x="11" y="13" width="28" height="18" rx="4" fill="${line}" opacity=".55"/>
    <path d="M90 17h19M90 26h19" stroke="${line}" stroke-width="1.4" opacity=".7"/>
    <rect x="6" y="48" width="108" height="28" rx="5" fill="${desk}" stroke="${line}" stroke-width="1.4"/>
    <path d="M17 54v16M103 54v16" stroke="${line}" stroke-width="1.2" opacity=".5"/>
    <circle cx="60" cy="88" r="7" fill="none" stroke="${line}" stroke-width="1.6"/>
    <text x="60" y="26" text-anchor="middle" class="rv-num">${n}</text>
   </svg>
   <span class="rv-state">${status}</span>`
  const cls = 'rv-unit' + (taken ? ' taken' : '') + (selected || mine ? ' selected' : '') + (mine ? ' mine' : '')
  // 只有空床且允许点选时才做成按钮；已占/只读场景保持纯展示，避免误点。
  if (!taken && opt.pickable) {
    return `<button type="button" class="${cls}" data-act="bed" data-v="${opt.roomId}:${n}" aria-pressed="${selected}" aria-label="第${bedLabel(n)}床 ${selected ? '已选中，再点取消' : '空位，点击选中'}">${svg}</button>`
  }
  return `<div class="${cls}" aria-label="第${bedLabel(n)}床 ${mine ? '我的床位' : status}">${svg}</div>`
}

// opt: {roomId, selected, pickable}
export function roomDiagram(r, opt = {}){
  const cap = Math.max(1, Math.min(10, Number(r.cap) || 6))
  const used = Math.max(0, Math.min(cap, Number(r.used) || 0))
  // 服务端 beds 为 [{n,taken,mine}]；缺失时按“前 used 张已占”兜底，保证旧数据也能渲染。
  const beds = Array.from({length:cap}, (_,i) => {
    const hit = Array.isArray(r.beds) ? r.beds.find(b => b && b.n === i+1) : null
    return hit ? {n:i+1, taken:!!hit.taken, mine:!!hit.mine} : {n:i+1, taken:i < used}
  })
  const opts = {roomId:r.id || r.no, selected:opt.selected || null, pickable:opt.pickable !== false}
  const cells = beds.map(b => unit(b, opts)).join('')
  const free = beds.filter(b => !b.taken).length
  const note = opts.pickable
    ? (opt.swap ? '点任意空床即可换到该床，立即生效；已占床位不可选。' : '空床可直接点选，选中后按「选择这间房」提交；')
    : ''
  return `<div class="roomView" role="img" aria-label="${r.no} 房型示意，共 ${cap} 床，已占 ${cap - free}，空位 ${free}">
   <div class="rv-head"><strong>${r.no} · ${cap} 人间上床下桌示意</strong><span class="label">房型示意 · 非实景</span></div>
   <div class="rv-grid${opts.pickable ? ' pickable' : ''}">${cells}</div>
   <div class="rv-legend"><span><i class="rv-dot taken"></i>已占 ${cap - free}</span><span><i class="rv-dot"></i>空位 ${free}</span>${opts.selected ? '<span class="rv-picked">已选第 ' + opts.selected + ' 床</span>' : ''}</div>
   <p class="rv-note">${note}具体床位以入住确认为准，不显示室友姓名与私人物品。</p>
  </div>`
}

export default { roomDiagram }
