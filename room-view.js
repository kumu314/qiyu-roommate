// 六套上床下桌示意 · 原创 SVG
// 房间号与占用数来自服务端真实数据；不含姓名、内部物品或实景照片，仅为房型示意。
// 队长接入：在 server.mjs 的 files 白名单加 '/room-view.js':'room-view.js' 即可启用独立组件。

const CN = ['零','一','二','三','四','五','六','七','八','九','十']
const bedLabel = n => CN[n] || String(n)

// 单个上床下桌单元：上铺床板 + 下铺书桌 + 立梯。occupied 决定配色，绝不渲染姓名。
// 每个单元是独立 SVG，可用 CSS grid 自适应排列，窄面板里换行而不被裁切。
function unit(i, occupied){
  const fill = occupied ? 'var(--rv-taken)' : 'var(--rv-free)'
  const desk = occupied ? 'var(--rv-taken-2)' : 'var(--rv-free-2)'
  const line = occupied ? 'var(--rv-taken-line)' : 'var(--rv-free-line)'
  const status = occupied ? '已占' : '空位'
  return `<div class="rv-unit${occupied?' taken':''}" aria-label="第${bedLabel(i+1)}床 ${status}">
   <svg viewBox="0 0 120 116" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <rect x="6" y="8" width="108" height="28" rx="6" fill="${fill}" stroke="${line}" stroke-width="1.6"/>
    <rect x="11" y="13" width="28" height="18" rx="4" fill="${line}" opacity=".55"/>
    <path d="M90 17h19M90 26h19" stroke="${line}" stroke-width="1.4" opacity=".7"/>
    <rect x="6" y="48" width="108" height="28" rx="5" fill="${desk}" stroke="${line}" stroke-width="1.4"/>
    <path d="M17 54v16M103 54v16" stroke="${line}" stroke-width="1.2" opacity=".5"/>
    <circle cx="60" cy="88" r="7" fill="none" stroke="${line}" stroke-width="1.6"/>
    <text x="60" y="26" text-anchor="middle" class="rv-num">${i+1}</text>
   </svg>
   <span class="rv-state">${status}</span>
  </div>`
}

// 生成整间房的床位示意；cap 以服务端房间为准（四人间/六人间均可），used 为已占床位数。
export function roomDiagram(r){
  const cap = Math.max(1, Math.min(10, Number(r.cap) || 6))
  const used = Math.max(0, Math.min(cap, Number(r.used) || 0))
  const cells = Array.from({length:cap}, (_,i)=>unit(i, i<used)).join('')
  const free = cap - used
  return `<div class="roomView" role="img" aria-label="${r.no} 房型示意，共 ${cap} 床，已占 ${used}，空位 ${free}">
   <div class="rv-head"><strong>${r.no} · ${cap} 人间上床下桌示意</strong><span class="label">房型示意 · 非实景</span></div>
   <div class="rv-grid">${cells}</div>
   <div class="rv-legend"><span><i class="rv-dot taken"></i>已占 ${used}</span><span><i class="rv-dot"></i>空位 ${free}</span></div>
   <p class="rv-note">床位仅作示意，具体床位由住宿安排确定；不代选床位，不显示室友姓名与私人物品。</p>
  </div>`
}

export default { roomDiagram }
