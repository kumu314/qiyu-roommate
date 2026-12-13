// 图纸坐标：+x 向右，+z 向下。朝向以图中长边为基准，yaw 为绕 Y 轴的弧度。
// 依据队内手绘图 9f45585e2cd4104759a0223091b2c7c9.jpeg。比例、间距、楼头朝向待核实。
// 仅提供几何信息，楼号和可见范围始终由当前学校的配置决定。
const lankao = new Map([
  [1, { x: -33, z: 21, length: 24, yaw: 0 }],
  [2, { x: -5,  z: 13, length: 24, yaw: 0 }],
  [3, { x: -33, z:  3, length: 24, yaw: 0 }],
  [4, { x: -5,  z: -5, length: 24, yaw: 0 }],
  [5, { x: -33, z:-15, length: 24, yaw: 0 }],
  [6, { x: -5,  z:-23, length: 24, yaw: 0 }],
  [7, { x:  33, z: 13, length: 32, yaw: 0 }],
  [8, { x:  33, z:-10, length: 32, yaw: 0 }]
])

export function campusLayout(schoolId, buildings) {
  const assigned = schoolId === 'ZTBU' && buildings.every(id => lankao.has(id))
  const columns = Math.ceil(Math.sqrt(buildings.length))
  const rows = Math.ceil(buildings.length / columns)
  return buildings.map((id, i) => {
    if (assigned) return { id, ...lankao.get(id) }
    return {
      id, length: 26, yaw: 0,
      x: (i % columns - (columns - 1) / 2) * 34,
      z: (Math.floor(i / columns) - (rows - 1) / 2) * 23
    }
  })
}
