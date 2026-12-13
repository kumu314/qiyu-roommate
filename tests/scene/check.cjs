// Run with Node and Playwright. Static fixture is local and independent of the API.
const { chromium } = require('playwright')
const { createServer } = require('node:http')
const { readFile } = require('node:fs/promises')
const { resolve, join } = require('node:path')
const assert = require('node:assert/strict')

const root = resolve(__dirname, '../..')
const files = new Set(['/tests/scene/index.html', '/scene.js', '/campus-layout.js',
  '/vendor/three.module.js', '/vendor/three.core.js'])
const server = createServer(async (req, res) => {
  if (!files.has(req.url)) return res.writeHead(404).end()
  res.setHeader('content-type', req.url.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8')
  res.end(await readFile(join(root, req.url)))
})
const viewport = { width: 1440, height: 900 }
const executablePath = process.env.SCENE_CHROMIUM
const options = { executablePath, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] }
const capture = async (page, name) => {
  if (process.env.SCENE_CAPTURES) {
    await page.screenshot({ path: join(process.env.SCENE_CAPTURES, name + '.png') })
  }
}

async function run() {
  await new Promise(done => server.listen(0, '127.0.0.1', done))
  const url = process.env.SCENE_PREVIEW_URL || 'http://127.0.0.1:' + server.address().port + '/tests/scene/index.html'
  const browser = await chromium.launch(options)
  try {
    const page = await browser.newPage({ viewport })
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('pageerror', error => { errors.push(error.message); console.error(error.message) })
    page.on('console', message => { if (message.type() === 'error') console.error(message.text()) })
    await page.goto(url)
    const canvas = page.locator('#stage canvas')
    const ready = async () => {
      await page.getByText('楼位示意', { exact: true }).waitFor()
      await frames()
    }
    const frames = () => page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    const click = selector => page.locator(selector).click()
    const assertHeading = async text => assert.equal(await page.locator('h1').innerText(), text)
    await ready()
    await capture(page, 'overview')
    const rect = await canvas.boundingBox()
    console.log('canvas', rect)
    // Sample visible roof labels, facade and roof edges at the 1440 × 900 reference viewport.
    const district = [[354,578],[561,581],[387,461],[639,456],[414,357],[615,385],[847,620],[853,466]]
    for (const [index, [x,y]] of district.entries()) {
      if (index) {
        await click('#overview')
        await ready()
      }
      await page.mouse.click(x,y)
      const building = index + 1
      await assertHeading(building + ' 号公寓 · 3 层')
      assert.equal(await page.locator('#buildingName').innerText(), building + ' 号楼 · 3 层')
      assert.equal(await page.locator('#rooms button').count(), 35)
      await page.locator('#rooms button').last().click()
      assert.match(await page.locator('#result').innerText(), new RegExp('^' + building + '-335\\b'))
      console.log('楼栋', building, '→', await page.locator('#result b').innerText())
    }
    await click('#overview')
    await ready()
    await page.mouse.click(819,603)
    await frames()
    await capture(page, 'single')
    // Each point was selected from the visible facade in the reference viewport,
    // independently of the scene's picking code. The first row is the ground floor.
    const front = [609,567,526,484,443,401]
    const back = [626,585,543,502,460,419]
    for (const [name, op, x, rows] of [['初始',null,604,front], ['旋转','turn',684,back], ['复位','home',604,front]]) {
      if (op) await click('[data-op=' + op + ']')
      await frames()
      if (op === 'turn') await capture(page, 'turned')
      for (const [index, y] of rows.entries()) {
        const floor = index + 1
        await page.mouse.click(x,y)
        const returned = await page.locator('#floors [aria-pressed=true]').innerText()
        console.log(name, '(' + x + ',' + y + ')', floor + 'F →', returned)
        assert.equal(returned, floor + 'F')
        await assertHeading('7 号公寓 · ' + floor + ' 层')
        assert.equal(await page.locator('#rooms button').count(), 35)
        assert.equal(await page.locator('#rooms b').last().innerText(), floor + '35')
      }
    }

    const canvasImage = async () => {
      await frames()
      // Exclude fractional edge pixels shared with the hover state of the toolbar.
      const { x, y, width, height } = await canvas.boundingBox()
      return page.screenshot({ clip: { x: x + 3, y: y + 3, width: width - 6, height: height - 6 } })
    }
    await page.mouse.click(604,526)
    const start = await canvasImage()
    await page.locator('#rooms button').last().click()
    assert.match(await page.locator('#result').innerText(), /^7-335/)
    assert.equal(await page.locator('#study').innerText(), '自习室 · 3–4 层共用')
    assert(start.equals(await canvasImage()), '同层选房不应改变窗灯')
    await page.mouse.move(606,500)
    await page.mouse.wheel(0,-120)
    const zoomed = await canvasImage()
    assert(!zoomed.equals(start))
    await click('[data-op=home]')
    await click('[data-op=plus]')
    assert(zoomed.equals(await canvasImage()), '上滚应等效于放大按钮')
    await page.mouse.move(606,500)
    await page.mouse.wheel(0,120)
    assert(start.equals(await canvasImage()), '下滚应恢复原视角')
    for (const [op, delta] of [['plus', -120],['minus', 120]]) {
      await click('[data-op=home]')
      await page.mouse.move(606,500)
      for (let i=0; i<7; i++) await page.mouse.wheel(0,delta)
      const limit = await canvasImage()
      await click('[data-op=' + op + ']')
      assert(limit.equals(await canvasImage()), '按钮和滚轮应共用缩放上下限')
    }
    await click('[data-op=home]')
    await page.mouse.move(650,480)
    await page.mouse.down()
    await page.mouse.move(738,515,{steps:5})
    await page.mouse.up()
    assert(!start.equals(await canvasImage()))
    await assertHeading('7 号公寓 · 3 层')
    await click('[data-op=home]')
    assert(start.equals(await canvasImage()))
    await page.mouse.click(620,341)
    await assertHeading('7 号公寓 · 3 层')
    console.log('335、自习室、同层窗灯、双向滚轮、缩放边界、拖动、复位、屋顶排除通过')

    await page.setViewportSize({width:1440,height:630})
    await frames()
    const resized = await canvasImage()
    for (const list of ['#rooms','#buildings']) {
      const pane = page.locator(list)
      const before = await pane.evaluate(el => el.scrollTop)
      const dy = before > 0 ? -320 : 320
      assert(await pane.evaluate(el => el.scrollHeight > el.clientHeight))
      await pane.hover()
      await page.mouse.wheel(0,dy)
      await page.waitForFunction(([selector,old]) => document.querySelector(selector).scrollTop !== old, [list,before])
      assert(resized.equals(await canvasImage()), '列表滚动改变了三维画面')
      console.log(list, '独立滚动', before, '→', await pane.evaluate(el => el.scrollTop))
    }
    // Exercise a long message pane in the left slot without importing the social module.
    await page.locator('#buildings').evaluate(el => {
      el.id = 'messages'
      el.style.overflowY = 'auto'
      el.replaceChildren(...Array.from({length: 50}, (_, i) => {
        const row = document.createElement('p')
        row.textContent = '模拟消息 ' + (i + 1)
        return row
      }))
    })
    await page.locator('#messages').hover()
    await page.mouse.wheel(0, 320)
    await page.waitForFunction(() => document.getElementById('messages').scrollTop > 0)
    assert(resized.equals(await canvasImage()), '消息区滚动改变了三维画面')
    console.log('左侧模拟消息区独立滚动通过')
    await page.locator('#messages').evaluate(el => { el.id = 'buildings'; el.style.overflowY = '' })
    await page.setViewportSize(viewport)
    await frames()
    await click('#closeRound')
    await page.waitForTimeout(1950)
    const finish = await canvasImage()
    assert(!start.equals(finish))
    await click('#night')
    assert(!finish.equals(await canvasImage()))
    await capture(page,'night')
    await page.locator('#school').selectOption('DEMO')
    await ready()
    assert.equal(await page.locator('#buildings button').count(),2)
    assert.equal(await page.locator('#rooms button').count(),8)
    assert.equal(await page.locator('#result b').count(),0)
    await capture(page, 'demo')
    await page.locator('#school').selectOption('ZTBU')
    await ready()
    assert.equal(await page.locator('canvas').count(),1)
    assert.equal(await page.locator('#rooms button').count(),35)
    await click('#night')
    await page.setViewportSize({width:390,height:844})
    await ready()
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await capture(page, 'mobile')
    console.log('日夜、截止亮灯、两校同号数据切换、单画布、窄屏通过')

    await page.setViewportSize(viewport)
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 })
      Object.defineProperty(navigator, 'deviceMemory', { value: 2 })
    })
    await page.reload()
    await ready()
    await page.mouse.click(819,603)
    await page.mouse.click(604,526)
    await assertHeading('7 号公寓 · 3 层')
    await page.mouse.click(604,401)
    await assertHeading('7 号公寓 · 6 层')
    await capture(page, 'low')
    console.log('模拟 2 核 / 2 GB 低配模式通过')
    const canLoseContext = await canvas.evaluate(el => {
      const ext = el.getContext('webgl2').getExtension('WEBGL_lose_context')
      if (ext) ext.loseContext()
      return Boolean(ext)
    })
    if (canLoseContext) {
      await page.locator('#stage').getByText('1 层', {exact:true}).click()
      await assertHeading('7 号公寓 · 1 层')
      console.log('运行中丢失 WebGL 上下文后仍可选层')
    }
    console.log('接下来主动禁用 WebGL，预期浏览器报告无法创建上下文')
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
        return kind.startsWith('webgl') ? null : get.call(this, kind, ...args)
      }
    })
    await page.reload()
    const stage = page.locator('#stage')
    await stage.getByText('8 号楼', {exact:true}).click()
    await stage.getByText('2 层', {exact:true}).click()
    await assertHeading('8 号公寓 · 2 层')
    await click('#overview')
    assert.equal(await stage.locator('button').count(), 8)
    console.log('无 WebGL 降级选择楼栋与楼层通过')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 }).finally(() => server.close())
