import * as T from './vendor/three.module.js'

const PI = Math.PI
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const mixC=(a,b,k)=>new T.Color(a).lerp(new T.Color(b),k)
const hourOf=t=>{const h=((t%24)+24)%24;const day=h>=6&&h<18;const th=day?(h-6)/12*Math.PI:0;return {h,day,th,elev:Math.sin(th),night:h>=19||h<5.5}}
const SUN_R=62
const sunArc=th=>new T.Vector3(Math.cos(th)*SUN_R,4+Math.sin(th)*50,8+Math.sin(th)*20)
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
const FLOOR = 2.4
const MIN_ZOOM = .77
const MAX_ZOOM = 1.63
const singleView = { angle: .66, tilt: .39, zoom: 1 }
const districtView = { angle: .21, tilt: 1.04, zoom: 1 }

function roomSummary(state, buildings, floors) {
  const totals = new Map(buildings.map(id => [id,
    Array.from({ length: floors }, () => ({ used: 0, beds: 0 }))
  ]))
  for (const room of state.rooms) {
    const level = totals.get(room.building)?.[room.floor - 1]
    if (!level || !room.cap) continue
    level.used += room.used
    level.beds += room.cap
  }
  return totals
}

function texture(width, height, draw) {
  const surface = document.createElement('canvas')
  surface.width = width
  surface.height = height
  draw(surface.getContext('2d'), width, height)
  const map = new T.CanvasTexture(surface)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function disposeGroup(group) {
  const materials = new Set()
  const geometries = new Set()
  group.traverse(child => {
    if (child.isInstancedMesh) child.dispose()
    if (child.material) materials.add(child.material)
    if (child.geometry && !child.isSprite) geometries.add(child.geometry)
  })
  for (const mat of materials) {
    mat.map?.dispose()
    mat.dispose()
  }
  for (const geometry of geometries) geometry.dispose()
  group.removeFromParent()
}

// Build the geometry once per view. In the overview all buildings share the same
// instanced draws, including the facade, roof, and floor status windows.
function model(sites, floors, overview, lightMode) {
  const group = new T.Group()
  const height = floors * FLOOR
  const boxGeo = new T.BoxGeometry()
  const base = new T.MeshStandardMaterial({ roughness: .82 })
  const batches = new Map()
  const temp = new T.Object3D()
  const windows = []
  const labels = []
  const volumes = []
  const bounds = new T.Box3()
  let transform = new T.Matrix4()
  let seed = 43
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647

  function B(x, y, z, w, h, d, color, mat = base, shade = true) {
    temp.position.set(x, y, z)
    temp.scale.set(w, h, d)
    temp.rotation.set(0, 0, 0)
    temp.updateMatrix()
    const key = mat.id + ':' + shade
    if (!batches.has(key)) batches.set(key, { mat, shade, items: [] })
    batches.get(key).items.push([temp.matrix.clone().premultiply(transform), new T.Color(color)])
  }

  const brick = texture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#aa6d59'
    ctx.fillRect(0, 0, w, h)
    const colors = ['#9c5141', '#984c3d', '#9d5443', '#a15945', '#9a4f43']
    for (let i = 0; i < 32; i++) for (let j = -1; j < 17; j++) {
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)]
      ctx.fillRect(j * 32 + i % 2 * 16, i * 8, 31.4, 7.3)
    }
  })
  brick.wrapS = brick.wrapT = T.RepeatWrapping
  brick.repeat.set(4.7, height / 2.85)
  const wall = new T.MeshStandardMaterial({ map: brick })
  const acMat = overview ? null : new T.MeshLambertMaterial({ map: texture(128, 84, ctx => {
    ctx.fillStyle = '#efe9da'
    ctx.fillRect(0, 0, 128, 84)
    ctx.fillStyle = '#52616b'
    ctx.beginPath()
    ctx.arc(47, 42, 35, 0, PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#c1c6c0'
    ctx.lineWidth = 2
    for (let j = 5; j < 35; j += 4) {
      ctx.beginPath()
      ctx.arc(47, 42, j, 0, PI * 2)
      ctx.stroke()
    }
    ctx.fillStyle = '#458bc4'
    ctx.fillRect(93, 10, 24, 10)
  }) })

  function numberSign(id) {
    const number = '〇一二三四五六七八九十'[id] || String(id)
    const map = texture(180, 780, (ctx, w) => {
      ctx.fillStyle = 'white'
      ctx.textAlign = 'center'
      ctx.font = '900 154px "Microsoft YaHei", sans-serif'
      ctx.shadowColor = '#301c20'
      ctx.shadowBlur = 6
      ctx.shadowOffsetY = 6
      const line = [number, '号', '公', '寓']
      line.forEach((word, i) => ctx.fillText(word, w / 2, 155 + i * 189, 174))
    })
    const sign = new T.Mesh(new T.PlaneGeometry(1.13, 4.9),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
    sign.rotation.y = PI / 2
    sign.position.set(12.18, height * .74, -3.54)
    sign.scale.y = Math.min(1, height / 10)
    group.add(sign)
  }

  function roofLabel(site, top) {
    const map = texture(252, 112, (ctx, w, h) => {
      ctx.fillStyle = '#fffefa'
      ctx.beginPath()
      ctx.roundRect(4, 4, w - 8, h - 8, 40)
      ctx.fill()
      ctx.lineWidth = 6
      ctx.strokeStyle = '#21675f'
      ctx.stroke()
      ctx.textAlign = 'center'
      ctx.font = 'bold 62px "Microsoft YaHei", sans-serif'
      ctx.fillStyle = '#124842'
      ctx.fillText(site.id + ' 号楼', w / 2, 78, w - 33)
    })
    const label = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false, depthWrite: false }))
    label.position.set(site.x, top + .35, site.z)
    label.userData.id = site.id
    label.renderOrder = 5
    labels.push(label)
    group.add(label)
  }

  function building(site) {
    const reduced = overview || lightMode
    const scaleY = overview ? .66 : 1
    transform = new T.Matrix4().makeRotationY(site.yaw)
    transform.scale(new T.Vector3(site.length / 26, scaleY, 1))
    transform.setPosition(site.x, 0, site.z)
    const inverse = transform.clone().invert()
    // A recessed end and a slightly deeper middle have distinct front planes.
    // Pick the nearest surface instead of treating the roof as a sixth floor.
    for (const [width, depth] of [[26.16, 8.64], [23.38, 9.14]]) {
      const box = new T.Box3(new T.Vector3(-width / 2, 0, -depth / 2),
        new T.Vector3(width / 2, height + 1.05, depth / 2))
      volumes.push({ id: site.id, inverse, box, transform })
      bounds.union(box.clone().applyMatrix4(transform))
    }
    B(0, .14, 0, 27.1, .26, 9.6, '#bba688')
    B(0, height / 2, 0, 26, height, 8.5, 'white', wall)
    B(0, height / 2, 0, 23.3, height, 9, 'white', wall)
    B(0, 1.32, 0, 26.06, 2.58, 8.59, '#e7d4ac')
    B(0, 1.32, 0, 23.37, 2.58, 9.1, '#e5d3af')
    const plinth = Math.min(4.97, height * .4)
    for (const side of [-1, 1]) {
      const x = side * 13.04
      B(x, plinth / 2, 0, .09, plinth, 8.53, '#ecd9b2')
      B(x + side * .1, height / 2, 0, .16, height * .965, 2.47, '#20547c')
      for (const j of [-1, 1]) B(x + side * .16, height / 2, j * 1.36, .09, height, .088, '#ddd7ba')
      if (!reduced) {
        for (let j = -4; j <= 4; j++) B(x + side * .055, plinth / 2, j * .92, .025, plinth, .018, '#afa084')
        for (let j = 1; j <= 6; j++) B(x + side * .055, j * plinth / 6.5, 0, .02, .025, 8.53, '#b19c7b')
        for (let j = 0; j < 16; j++) for (let i = -1; i <= 1; i++) {
          B(x + side * .19, (j + .65) * height / 16.7, i * .79, .032, height / 17.6,
            .759, ['#356fa6', '#4a8dbb', '#346494', '#488aba'][Math.floor(j / 4)], base, false)
        }
        B(x + side * .24, plinth, 0, .06, .25, 2.56, '#e2ceaa')
      }
    }

    const roof = [[.05, 26.8, 9.19, .26, '#f7e4bd'], [.28, 26.96, 9.3, .16, '#394551'],
      [.51, 26.45, 8.89, .33, '#505963'], [.79, 25.6, 8.21, .24, '#3f4855'], [.97, 25.1, 7.68, .14, '#56606a']]
    for (const [dy, w, d, h, color] of roof) {
      B(0, height + dy, 0, w, h, d, color)
      B(0, height + dy, 0, w - 2.55, h + .015, d + .58, color)
    }
    if (!reduced) for (let j = 0; j < 5; j++) {
      B(-10 + j * 4.8, height + 1.14, -1.3, 1.5, .32, .67, '#838b8c')
      B(-10 + j * 4.8, height + 1.32, -1.3, 1.6, .08, .73, '#b5b5a7')
    }
    if (overview) roofLabel(site, (height + 1.05) * scaleY)
    else numberSign(site.id)

    for (const side of [1, -1]) {
      for (let j = 0; j < 12; j++) {
        const x = (j - 5.5) * 2.12
        const z = 4.56 * side
        const dir = j % 2 === 0 ? -1 : 1
        if (!reduced && j % 2 === 1) B(x + 1.01, .5 * height, z + side * .16, .055, height, .06, '#e3cdad')
        for (let f = 0; f < floors; f++) {
          const y = f * FLOOR + 1.48
          const xx = x - dir * .22
          B(xx, y, z, 1.32, 1.39, .15, '#28394a', base, false)
          if (!reduced) {
            B(xx, y - .71, z + side * .052, 1.45, .08, .29, '#c8b9a2')
            B(xx, y + .32, z + side * .135, 1.22, .043, .04, '#213749')
            for (const off of [-.32, .33]) B(xx + off, y, z + side * .138, .04, 1.28, .05, '#273643')
            B(x + dir * .69, y - .84, z + side * .23, .83, .09, .58, f === 0 ? '#d6c7ac' : '#9c5b4d')
          }
          if (!overview) B(x + dir * .69, y - .58, z + side * .3, .65, .41, .36, '#f6f4e8', acMat, false)
          const matrix = new T.Matrix4().makeTranslation(xx, y, z + .098 * side).premultiply(transform)
          // Deterministic, dispersed sample positions on each side. No room number mapping.
          const order = (j * 5 + f * 7 + (side > 0 ? 0 : 3)) % 12
          windows.push({ id: site.id, floor: f, order, matrix, side, j })
        }
      }
    }
  }

  for (const site of sites) building(site)
  transform.identity()
  if (overview) {
    const center = bounds.getCenter(new T.Vector3())
    const size = bounds.getSize(new T.Vector3())
    const width = size.x + 12
    const depth = size.z + 13
    B(center.x, -.63, center.z, width, 1.1, depth, '#90aa94')
    B(center.x, -.05, center.z, width, .09, depth, '#94b493')
    for (const site of sites) {
      // Ground-level shade and paving stay below the first-floor hit zone.
      B(site.x + .95, .003, site.z - 1.15, site.length + 2.4, .015, 11.1, '#729278')
      B(site.x, .022, site.z, site.length + 3, .035, 11.8, '#e4d9c1')
      B(site.x, .056, site.z + 5.2, site.length + 2, .04, .04, '#c9b696')
      if (!lightMode) {
        for (let dx = -site.length / 2; dx < site.length / 2; dx += 2) {
          B(site.x + dx, .047, site.z + 5.36, .035, .015, 1.05, '#c8bba7')
        }
      }
    }
    for (const z of [center.z - depth / 2 + 2.7, center.z + depth / 2 - 2.7]) {
      B(center.x, .01, z, width, .04, 3.9, '#71818b')
      for (let x = center.x - width / 2 + 2; x < center.x + width / 2 - 1; x += 3) {
        B(x, .05, z, 1.48, .02, .1, '#fae5aa')
      }
    }
    if (sites.some(site => site.x < 10) && sites.some(site => site.x > 10)
        && sites.every(site => Math.abs(site.x - 11.5) > site.length / 2 + 2.5)) {
      B(11.5, .024, center.z, 4.2, .04, depth - 5.4, '#71818b')
      for (const x of [8.8, 14.2]) B(x, .04, center.z, 1.2, .023, depth - 9.3, '#e4d9c1')
      const east = sites.filter(site => site.x > 11.5).sort((a,b) => a.z - b.z)
      for (let i = 1; i < east.length; i++) {
        const z = (east[i - 1].z + east[i].z) / 2
        const roadEnd = center.x + width / 2
        B((roadEnd + 13.6) / 2, .06, z, roadEnd - 13.6, .03, 2.75, '#75838c')
        for (let x = 14.95; x < 18; x += .48) B(x, .085, z, .19, .012, 2.23, '#faf4dd')
      }
      for (const side of [-1, 1]) {
        for (let x = 9.8; x <= 13.3; x += .48) {
          B(x, .075, center.z + side * (depth / 2 - 6.2), .21, .02, 1.95, '#faf4dd')
        }
      }
      for (let z = center.z - depth / 2 + 6; z < center.z + depth / 2 - 4; z += 3) {
        B(11.5, .05, z, .1, .02, 1.5, '#fae5aa')
      }
    }
  } else {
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
  }
  for (const { mat, items, shade } of batches.values()) {
    const mesh = new T.InstancedMesh(boxGeo, mat, items.length)
    mesh.receiveShadow = true
    mesh.castShadow = shade
    items.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, color)
    })
    group.add(mesh)
  }
  const pane = new T.InstancedMesh(boxGeo, new T.MeshBasicMaterial(), windows.length)
  const paneScale = new T.Matrix4().makeScale(1.18, 1.24, .023)
  windows.forEach((window, i) => pane.setMatrixAt(i, window.matrix.clone().multiply(paneScale)))
  group.add(pane)
  let band, glow
  if (!overview) {
    band = new T.Mesh(new T.BoxGeometry(26.6, 2.35, 9.6),
      new T.MeshBasicMaterial({ color: 0xffbf47, transparent: true, opacity: .13, depthWrite: false }))
    band.add(new T.LineSegments(new T.EdgesGeometry(band.geometry),
      new T.LineBasicMaterial({ color: 0xffdf8b, transparent: true, opacity: .95 })))
    group.add(band)
    if (!lightMode) {
      const map = texture(64, 64, ctx => {
        const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 31)
        gradient.addColorStop(0, 'rgba(255,196,105,.48)')
        gradient.addColorStop(.5, 'rgba(255,154,58,.12)')
        gradient.addColorStop(1, 'rgba(255,150,45,0)')
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, 64, 64)
      })
      glow = new T.InstancedMesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({
        map, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide
      }), windows.length)
      glow.frustumCulled = false
      group.add(glow)
    }
  }
  return { group, labels, bounds, volumes, pane, windows, glow, band, height }
}

function pick(raycaster, siteModel, overview) {
  if (overview) {
    const label = raycaster.intersectObjects(siteModel.labels, false)[0]
    if (label) return label.object.userData.id
  }
  let distance = Infinity
  let nearest = null
  for (const { id, box, inverse, transform } of siteModel.volumes) {
    const ray = raycaster.ray.clone().applyMatrix4(inverse)
    const point = ray.intersectBox(box, new T.Vector3())
    if (!point) continue
    const worldPoint = point.clone().applyMatrix4(transform)
    const d = worldPoint.distanceToSquared(raycaster.ray.origin)
    if (d < distance) {
      distance = d
      nearest = { id, y: point.y }
    }
  }
  if (!nearest) return null
  if (overview) return nearest.id
  if (nearest.y >= siteModel.height || nearest.y < .12) return null
  return Math.floor(nearest.y / FLOOR) + 1
}

function readConfig(state) {
  const { schoolId, buildings, floors } = state.config
  // The original two-argument V5 caller has no buildings or floors in config.
  const ids = [...new Set(buildings ?? state.rooms.map(room => room.building))]
  const count = floors ?? state.rooms.reduce((max, room) => Math.max(max, room.floor), 1)
  return { schoolId, ids, count, key: JSON.stringify([schoolId, ids, count]) }
}

// The V5 shell already handles unavailable WebGL. A 06 shell can also use this
// compact selector when a context is lost, without depending on the 3D assets.
function flatSelector(host, selectFloor, selectBuilding) {
  let config, current, overview = false
  const panel = document.createElement('div')
  panel.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;justify-content:center;max-width:78%'
  host.replaceChildren(panel)
  function render() {
    if (!config) return
    const title = document.createElement('strong')
    title.style.cssText = 'width:100%;text-align:center'
    title.textContent = overview ? '楼位示意 · 选择楼栋' : current + ' 号楼 · 选择楼层'
    panel.replaceChildren(title)
    const options = overview ? config.ids : Array.from({ length: config.count }, (_, i) => i + 1)
    for (const id of options) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = id + (overview ? ' 号楼' : ' 层')
      button.style.cssText = 'color:#15463e;background:white;border-radius:10px;padding:12px 18px'
      button.onclick = () => {
        if (!overview) return selectFloor(id)
        current = id
        overview = false
        render()
        selectBuilding(id)
      }
      panel.append(button)
    }
  }
  return {
    update(state, f, b) {
      const next = readConfig(state)
      if (config && (config.key !== next.key || current !== b)) overview = false
      config = next
      current = config.ids.includes(b) ? b : config.ids[0]
      render()
    },
    act(op) {
      if (op === 'overview' || op === 'detail') {
        overview = op === 'overview'
        render()
      }
    },
    dispose() { panel.remove() }
  }
}

export function campus(host, selectFloor, selectBuilding) {
  const lightMode = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4
  let renderer
  try {
    renderer = new T.WebGLRenderer({ antialias: !lightMode, alpha: true, preserveDrawingBuffer: true })
  } catch (error) {
    if (!selectBuilding) throw error
    return flatSelector(host, selectFloor, selectBuilding)
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, lightMode ? 1 : 1.65))
  renderer.shadowMap.type = T.PCFShadowMap
  const canvas = renderer.domElement
  const caption = document.createElement('span')
  caption.textContent = '楼位示意'
  caption.hidden = true
  caption.style.cssText = 'position:absolute;top:4%;left:50%;transform:translateX(-50%);padding:5px 11px;background:#fffffff0;color:#285550;border-radius:15px;font:600 13px system-ui;pointer-events:none'
  host.replaceChildren(canvas, caption)
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-25, 25, 20, -20, .1, 640)
  const sun = new T.DirectionalLight(0xffedd4, 2.25)
  const ambient = new T.HemisphereLight(0xfff6ed, 0xc4cedc, 1.82)
  const moon = new T.DirectionalLight(0x9db4ff, 0)
  scene.add(ambient, sun, moon)
  let onview, timeT = NaN
  function light(t) {
    if (disposed || !siteModel || t === timeT) return
    timeT = t
    const L = lightAt(t)
    night = L.night
    sun.position.copy(L.sun)
    sun.intensity = L.day ? .35 + 2.15 * Math.pow(L.elev, .75) : 0
    sun.color.set(L.elev < .3 ? 0xff9a55 : 0xfff2d9)
    moon.position.copy(L.moon)
    moon.intensity = L.day ? 0 : .55
    ambient.intensity = .85 + 1.15 * L.dayMix + .15 * Math.max(L.dusk, L.dawn)
    ambient.color.set(L.night ? 0x93a7dd : L.day ? 0xfffbf0 : 0xffd9b8)
    paint(1)
  }
  sun.position.set(-22, 41, 24)
  sun.castShadow = !lightMode
  Object.assign(sun.shadow.camera, { left: -33, right: 33, top: 35, bottom: -35, near: 1, far: 106 })
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.normalBias = .03
  sun.shadow.bias = -.00018

  let config, current, floor, totals, layout, siteModel, press, fallback
  let overview = false, night = false, closed = false, disposed = false
  let frame = 0, animation = 0, view = { ...singleView }
  let requestId = 0, pendingOverview = false
  let lastRoom = '', lastRooms, lastVersion
  const target = new T.Vector3()
  const raycaster = new T.Raycaster()
  const color = new T.Color()
  const dayTint = new T.Color(0xffdfae)
  const glowMatrix = new T.Matrix4()
  const scale = new T.Vector3()

  function render() {
    if (frame || !siteModel || disposed) return
    frame = requestAnimationFrame(() => {
      frame = 0
      renderer.render(scene, camera)
    })
  }

  function pose() {
    if (!siteModel) return
    const width = host.clientWidth || 1
    const height = host.clientHeight || 1
    const ratio = width / height
    const { angle, tilt, zoom } = view
    onview?.(-angle)
    let span = Math.max(51, ratio * Math.max(34, siteModel.height + 18)) / zoom
    target.set(-.65, siteModel.height * .46, .1)
    if (overview) {
      siteModel.bounds.getCenter(target)
      const size = siteModel.bounds.getSize(new T.Vector3())
      const sin = Math.abs(Math.sin(angle)), cos = Math.abs(Math.cos(angle))
      const w = (size.x + 12) * cos + (size.z + 13) * sin
      const h = ((size.x + 12) * sin + (size.z + 13) * cos) * Math.sin(tilt) + size.y * Math.cos(tilt)
      span = Math.max(w * 1.08, h * ratio * 1.17) / zoom
      const labelWidth = T.MathUtils.clamp(span * 65 / width, 6, 14)
      for (const label of siteModel.labels) label.scale.set(labelWidth, labelWidth / 2.25, 1)
    }
    Object.assign(camera, { left: -span / 2, right: span / 2, top: span / ratio / 2, bottom: -span / ratio / 2 })
    camera.position.set(Math.sin(angle) * Math.cos(tilt), Math.sin(tilt), Math.cos(angle) * Math.cos(tilt))
    camera.position.multiplyScalar(240).add(target)
    camera.lookAt(target)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
    render()
  }

  function resize() {
    renderer.setSize(host.clientWidth || 1, host.clientHeight || 1, false)
    pose()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()

  function paint(progress) {
    const { windows, pane, glow, band } = siteModel
    if (band) band.position.set(-1, (floor - .5) * FLOOR, -1)
    let lights = 0
    for (let i = 0; i < windows.length; i++) {
      const window = windows[i]
      const level = totals.get(window.id)[window.floor]
      const occupancy = level.beds ? level.used / level.beds : 0
      const fraction = closed || night ? 1 : .14
      const count = Math.ceil(12 * occupancy * fraction)
      const lit = window.order < count && progress >= (window.floor + window.j / 12) / config.count
      const selected = !overview && floor === window.floor + 1
      let tint = night ? 0x253958 : [0x6991a8, 0x527590, 0x355b77, 0x80a2b6][i % 4]
      if (selected) tint = 0x82e5de
      if (lit) tint = window.order % 2 ? 0xffc16c : 0xffe4a6
      color.setHex(tint)
      if (!night && !selected && !lit && Number.isFinite(timeT)) {
        const exposure = window.side * sun.position.z / 28 + sun.position.x / 62 * (window.j / 12 - .5)
        color.lerp(dayTint, Math.max(0, exposure) * .32)
      }
      pane.setColorAt(i, color)
      if (lit && glow) {
        glowMatrix.copy(window.matrix)
        glowMatrix.elements[14] += window.side * .127
        const radius = night ? 3.75 : 2.1
        glowMatrix.scale(scale.set(radius, radius, 1))
        glow.setMatrixAt(lights++, glowMatrix)
      }
    }
    if (glow) {
      glow.count = lights
      glow.instanceMatrix.needsUpdate = true
    }
    pane.instanceColor.needsUpdate = true
    render()
  }

  function refresh(reveal = false) {
    cancelAnimationFrame(animation)
    if (!reveal || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      paint(1)
      return
    }
    const start = performance.now()
    function step(now) {
      const progress = Math.min(1, (now - start) / (lightMode ? 750 : 1800))
      paint(progress)
      if (progress < 1) animation = requestAnimationFrame(step)
    }
    animation = requestAnimationFrame(step)
  }

  function show(isOverview, reset = true) {
    overview = isOverview
    press = null
    caption.hidden = !overview
    canvas.setAttribute('aria-label', overview ? '楼位示意，点击公寓进入单栋' : '拖动旋转公寓，点击外墙选择楼层')
    renderer.shadowMap.enabled = !overview && !lightMode
    if (siteModel) disposeGroup(siteModel.group)
    const sites = overview ? layout : [{ id: current, x: -1, z: -1, length: 26, yaw: 0 }]
    siteModel = model(sites, config.count, overview, lightMode)
    scene.add(siteModel.group)
    if (reset) view = { ...(overview ? districtView : singleView) }
    pose()
  }

  // Load coordinates only for the new multi-building entry. V5 can still serve
  // its original single-building view before the new static route is enabled.
  async function openOverview() {
    if (!selectBuilding) return false
    if (overview && siteModel) return true
    if (!config) {
      pendingOverview = true
      return false
    }
    const request = ++requestId
    if (!layout) {
      try {
        const { campusLayout } = await import('./campus-layout.js')
        if (request !== requestId || disposed) return false
        layout = campusLayout(config.schoolId, config.ids)
      } catch (error) {
        if (request === requestId && !disposed) {
          console.warn('请检查 /campus-layout.js 静态路径', error)
          caption.textContent = '楼位数据加载失败，请检查静态路径'
          caption.hidden = false
        }
        return false
      }
    }
    if (!layout.length) return false
    caption.textContent = '楼位示意'
    show(true)
    refresh()
    return true
  }

  function update(state, f, b, isNight, room) {
    if (fallback) return fallback.update(state, f, b)
    if (disposed) return
    const next = readConfig(state)
    const changed = config?.key !== next.key
    const id = next.ids.includes(b) ? b : next.ids[0]
    const nextFloor = T.MathUtils.clamp(Number(f) || 1, 1, next.count)
    const selectionChanged = current !== id || floor !== nextFloor || (room && room !== lastRoom)
    const replace = changed || !siteModel || current !== id || (overview && selectionChanged)
    const reveal = !changed && !closed && state.closed
    if (!replace && !selectionChanged && lastRoom === room && lastRooms === state.rooms && lastVersion === state.version
        && night === isNight && closed === state.closed) return
    if (changed || selectionChanged) ++requestId
    if (changed) layout = null
    config = next
    current = id
    floor = nextFloor
    lastRoom = room
    lastRooms = state.rooms
    lastVersion = state.version
    night = isNight
    closed = state.closed
    totals = roomSummary(state, next.ids, next.count)
    timeT = NaN
    ambient.intensity = night ? 1.08 : 1.9
    sun.intensity = night ? 1.08 : 2.18
    ambient.color.set(night ? 0xabb6ff : 0xfffbf0)
    sun.color.set(night ? 0xffb67e : 0xffebcb)
    if (!next.ids.length) {
      cancelAnimationFrame(animation)
      if (siteModel) disposeGroup(siteModel.group)
      siteModel = null
      overview = false
      press = null
      caption.hidden = true
      renderer.clear()
      return
    }
    if (replace) show(false, changed || overview)
    refresh(reveal)
    if (pendingOverview) {
      pendingOverview = false
      return openOverview()
    }
  }

  function zoomBy(delta) {
    view.zoom = T.MathUtils.clamp(view.zoom + delta, MIN_ZOOM, MAX_ZOOM)
    pose()
  }

  function act(op) {
    if (fallback) return fallback.act(op)
    if (disposed) return
    if (op === 'overview') return openOverview()
    if (op === 'detail') {
      pendingOverview = false
      ++requestId
      if (overview && siteModel) {
        show(false)
        refresh()
      }
      return
    }
    if (op === 'plus' || op === 'minus') return zoomBy(op === 'plus' ? .12 : -.12)
    if (op === 'home') view = { ...(overview ? districtView : singleView) }
    if (op === 'turn') view.angle += PI / 2
    pose()
  }

  function wheel(event) {
    if (!siteModel || !event.deltaY) return
    event.preventDefault()
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? host.clientHeight : 1
    zoomBy(T.MathUtils.clamp(-event.deltaY * unit * .0012, -.12, .12))
  }
  canvas.addEventListener('wheel', wheel, { passive: false })
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || !siteModel) return
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, angle: view.angle, tilt: view.tilt }
    canvas.setPointerCapture(event.pointerId)
  }
  canvas.onpointermove = event => {
    if (event.pointerId !== press?.id) return
    const dx = event.clientX - press.x, dy = event.clientY - press.y
    if (Math.hypot(dx, dy) > 4) {
      press.dragged = true
      view.angle = press.angle - dx * .007
      view.tilt = overview ? T.MathUtils.clamp(press.tilt + dy * .004, .84, 1.39)
        : T.MathUtils.clamp(press.tilt + dy * .004, .09, 1.05)
      pose()
    }
  }
  canvas.onlostpointercapture = canvas.onpointercancel = () => { press = null }
  canvas.onpointerup = event => {
    if (event.pointerId !== press?.id) return
    const start = press
    press = null
    if (start.dragged || !siteModel || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) return
    const rect = canvas.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    const y = (event.clientY - rect.top) / rect.height
    if (x < 0 || x > 1 || y < 0 || y > 1) return
    raycaster.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), camera)
    const selected = pick(raycaster, siteModel, overview)
    if (selected == null) return
    if (!overview) {
      selectFloor(selected)
      return
    }
    current = selected
    show(false)
    refresh()
    selectBuilding(selected)
  }

  function release() {
    disposed = true
    ++requestId
    observer.disconnect()
    cancelAnimationFrame(frame)
    cancelAnimationFrame(animation)
    canvas.removeEventListener('wheel', wheel)
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.onpointerdown = canvas.onpointermove = canvas.onpointerup = null
    canvas.onlostpointercapture = canvas.onpointercancel = null
    if (siteModel) disposeGroup(siteModel.group)
    sun.shadow.dispose()
    renderer.dispose()
    canvas.remove()
    caption.remove()
  }
  function lost(event) {
    event.preventDefault()
    release()
    fallback = flatSelector(host, selectFloor, selectBuilding)
    if (config) fallback.update({ config: { buildings: config.ids, floors: config.count, schoolId: config.schoolId } }, floor, current)
    if (overview) fallback.act('overview')
  }
  canvas.addEventListener('webglcontextlost', lost)
  return { act, update, light, view:()=>-view.angle, set onview(fn){onview=fn}, dispose() {
    if (fallback) fallback.dispose()
    else if (!disposed) release()
  } }
}
