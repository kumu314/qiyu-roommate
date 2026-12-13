// 房源配置与唯一工厂。学校配置遵循接口约定，寝室与自习室由同一工厂生成。
// 自习室单独返回，永远不进入寝室数组，因此不参与 rank/join/plan/空床统计。
// 所有房号、人数、身份均为虚构演示数据。

// 两校配置。DEMO 明确标记为虚构，用于验证配置切换与数据隔离。
export const SCHOOLS = {
  ZTBU: {
    schoolId: 'ZTBU', schoolName: '郑州工商学院', campusName: '兰考校区',
    buildings: [1, 2, 3, 4, 5, 6, 7, 8], floors: 6, perFloor: 35, cap: 6,
    bedType: '上床下桌', studyFloorGroups: [[1, 2], [3, 4], [5, 6]], fictional: false,
  },
  DEMO: {
    schoolId: 'DEMO', schoolName: '示例工商学院', campusName: '演示校区',
    buildings: [1, 2], floors: 4, perFloor: 8, cap: 4,
    bedType: '上下铺', studyFloorGroups: [[1, 2], [3, 4]], fictional: true,
  },
}

// 真实跳号或特殊房号的可替换表，默认为空即按层内 01–35 连续编号。
// 键格式 `${schoolId}:${building}:${floor}:${index}`，值为真实房号数字。
// 维护者填入经核实的房号即可覆盖，无需改动生成器；须保证同一学校房号不重复。
export const ROOM_NUMBER_TABLE = {}

export function schoolConfig(id = 'ZTBU') {
  const config = SCHOOLS[id]
  if (!config) throw Error('未知学校配置')
  return structuredClone(config)
}

// V5 小样本配置：仅供原测试与对照实验使用，保留七号楼特殊容量。
export function v5Config(cap = 4, perFloor = 6, tight = false) {
  return {
    schoolId: 'ZTBU', buildings: [7, 8], floors: 6, perFloor, cap: 6,
    capByBuilding: { 7: cap }, tight, studyFloorGroups: [[1, 2], [3, 4], [5, 6]],
  }
}

const roomNo = (config, b, f, j) =>
  ROOM_NUMBER_TABLE[`${config.schoolId}:${b}:${f}:${j}`] ?? 100 * f + j

// 唯一的房源工厂：返回 { rooms, studyRooms }。
// overrides 可临时改变 buildings/floors/perFloor/capByBuilding，用于小样本或反例。
export function buildRooms(config, overrides = {}) {
  const rooms = {}, studyRooms = []
  const buildings = overrides.buildings ?? config.buildings
  const floors = overrides.floors ?? config.floors
  const perFloor = overrides.perFloor ?? config.perFloor
  const capOf = b => overrides.capByBuilding?.[b] ?? config.capByBuilding?.[b] ?? config.cap
  for (const b of buildings) for (let f = 1; f <= floors; f++) for (let j = 1; j <= perFloor; j++) {
    const no = roomNo(config, b, f, j), id = b + '-' + no
    rooms[id] = {
      id, building: b, floor: f, no, school: config.schoolId, sex: '女',
      cap: capOf(b), bedType: config.bedType || '上床下桌', ids: [],
    }
  }
  // 每组服务楼层只生成一条记录，跨两层共享的同一自习室只计一次。
  const groups = config.studyFloorGroups || []
  for (const b of buildings) groups.forEach((serves, i) => {
    studyRooms.push({
      id: `${b}-S${i + 1}`, building: b, school: config.schoolId,
      serves: [...serves], sharedBy: serves.length,
    })
  })
  return { rooms, studyRooms }
}

// 容量核算，供专项测试核对完整房源规模。
export function capacity(config, overrides = {}) {
  const { rooms, studyRooms } = buildRooms(config, overrides)
  const list = Object.values(rooms)
  return {
    rooms: list.length, beds: list.reduce((n, r) => n + r.cap, 0), studyRooms: studyRooms.length,
  }
}
