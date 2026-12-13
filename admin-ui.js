const state = { token: '', data: null, rosterPage: 1, rosterQuery: '' }

const $ = (id) => document.getElementById(id)
const loginView = $('login-view')
const dashboardView = $('dashboard-view')
const schoolSelect = $('school-select')
const codeInput = $('code-input')
const loginError = $('login-error')
const toast = $('toast')

function showToast(message) {
  toast.textContent = message
  toast.classList.add('show')
  clearTimeout(showToast.timer)
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 3200)
}

function showError(target, message) {
  target.textContent = message
  target.hidden = false
}

function clearError(target) {
  target.textContent = ''
  target.hidden = true
}

async function api(action, extra = {}, options = {}) {
  const body = { action, ...extra }
  if (state.data?.version !== undefined && options.versioned !== false) body.v = state.data.version
  const headers = { 'content-type': 'application/json' }
  if (state.token) headers['x-session'] = state.token
  const response = await fetch('/api', {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  })
  let payload
  try {
    payload = await response.json()
  } catch {
    throw new Error('服务返回了无法解析的响应')
  }
  if (headers['x-session']!==undefined && headers['x-session']!==state.token) throw new Error('会话已切换')
  if (response.status===401){ location.reload(); throw new Error('请重新登录') }
  if (!response.ok) {
    const error = new Error(payload.error || '请求未完成')
    error.status = response.status
    throw error
  }
  return payload
}

function setSchoolOptions(schools, selected) {
  schoolSelect.replaceChildren()
  for (const school of schools || []) {
    const option = document.createElement('option')
    option.value = school.schoolId
    option.textContent = `${school.schoolName} · ${school.campusName}`
    schoolSelect.append(option)
  }
  if (selected) schoolSelect.value = selected
}

function setText(id, value) {
  $(id).textContent = String(value ?? '—')
}

function stat(label, value) {
  const box = document.createElement('div')
  box.className = 'stat'
  const name = document.createElement('span')
  name.className = 'stat-label'
  name.textContent = label
  const number = document.createElement('strong')
  number.className = 'stat-value'
  number.textContent = String(value ?? '—')
  box.append(name, number)
  return box
}

function renderOverview(data) {
  const grid = $('overview-grid')
  grid.replaceChildren(
    stat('总床位', data.beds),
    stat('已入住', data.used),
    stat('学生总数', data.total),
    stat('待分配', data.remaining),
    stat('B 类分配', data.assignedB)
  )

  const wrap = $('pool-table')
  wrap.replaceChildren()
  const table = document.createElement('table')
  const head = document.createElement('thead')
  head.innerHTML = '<tr><th>楼栋</th><th>床位</th><th>已入住</th><th>待分配</th><th>部分入住寝室</th><th>自习室</th><th>缺口</th></tr>'
  const body = document.createElement('tbody')
  for (const pool of data.pools || []) {
    const row = document.createElement('tr')
    for (const value of [pool.building, pool.beds, pool.used, pool.need, pool.partial, pool.studies, pool.shortfall]) {
      const cell = document.createElement('td')
      cell.textContent = String(value)
      row.append(cell)
    }
    body.append(row)
  }
  if (!body.children.length) {
    const row = document.createElement('tr')
    const cell = document.createElement('td')
    cell.colSpan = 7
    cell.className = 'empty-row'
    cell.textContent = '暂无楼栋数据'
    row.append(cell)
    body.append(row)
  }
  table.append(head, body)
  wrap.append(table)
}

function pad(n) {
  return String(n).padStart(2, '0')
}

function clockText(ms) {
  const d = new Date(Number(ms))
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function remainText(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`
}

// 「开始本轮 / 截止」是真正驱动 state 的两个键：这里只读服务端返回的 config 与 closed，
// 不做本地乐观判断，避免按钮和实际轮次状态说两套话。
function renderRound(data) {
  const config = data.config || {}
  const closed = !!data.closed
  const started = Number(config.startAt) > 0
  const bar = $('round-bar')
  if (!bar) return
  bar.dataset.state = closed ? 'closed' : started ? 'open' : 'idle'
  const stateText = $('round-state')
  const detail = $('round-detail')
  if (closed) {
    stateText.textContent = '本轮已截止'
    detail.textContent = `已结算 · 系统分配 ${data.assignedB ?? 0} 人 · 待协调 ${data.remaining ?? 0} 人`
  } else if (started) {
    stateText.textContent = '本轮进行中'
    detail.textContent = config.endAt
      ? `本轮 ${clockText(config.startAt)} 开放 · 剩余 ${remainText(config.endAt - Date.now())} 自动结算`
      : `本轮 ${clockText(config.startAt)} 开放 · 手动截止`
  } else {
    stateText.textContent = '本轮尚未开始'
    detail.textContent = '点「开始本轮」后学生端才进入正式选房'
  }
  $('start-button').textContent = closed ? '开始新一轮' : started ? '重新开始本轮' : '开始本轮'
  $('start-button').disabled = false
  $('finish-button').disabled = closed
}

function tickRound() {
  if (!state.data || state.data.closed) return
  const config = state.data.config || {}
  if (!(Number(config.startAt) > 0) || !config.endAt) return
  $('round-detail').textContent = `本轮 ${clockText(config.startAt)} 开放 · 剩余 ${remainText(config.endAt - Date.now())} 自动结算`
}

function renderConfig(data) {
  const config = data.config || {}
  setText('dashboard-title', data.schools?.find(s => s.schoolId === data.schoolId)?.schoolName || '管理后台')
  setText('dashboard-subtitle', `${config.schoolName || ''} · ${config.campusName || ''} · 已建档 ${data.registered ?? 0} 人`)
  $('closed-badge').hidden = !data.closed

  // 截止后锁住容量与调剂：改容量会让已结算的床位对不上。开始按钮必须保持可点，否则没法开新一轮。
  for (const form of ['settings-form', 'capacity-form']) {
    for (const item of $(form).elements) item.disabled = !!data.closed && item.id !== 'start-button'
  }

  renderRound(data)
  const buildingSelect = $('building-select')
  buildingSelect.replaceChildren()
  for (const building of config.buildings || []) {
    const option = document.createElement('option')
    option.value = building
    option.textContent = `${building} 号楼`
    buildingSelect.append(option)
  }
  const minutes = config.endAt ? Math.max(0, Math.round((config.endAt - Date.now()) / 60000)) : 0
  const closest = [0, 1, 5, 10, 30, 60].reduce((a, b) => Math.abs(b - minutes) < Math.abs(a - minutes) ? b : a, 0)
  $('minutes-select').value = String(closest)
  $('cross-input').checked = !!config.cross
  $('single-input').checked = !!config.single
}

function renderNews(data) {
  const list = $('news-list')
  list.replaceChildren()
  for (const item of data.news || []) {
    const box = document.createElement('article')
    box.className = 'news-item'
    const title = document.createElement('strong')
    title.textContent = item.title
    const summary = document.createElement('p')
    summary.textContent = item.summary
    box.append(title, summary)
    if (item.sourceUrl) {
      const link = document.createElement('a')
      link.href = item.sourceUrl
      link.target = '_blank'
      link.rel = 'noreferrer noopener'
      link.textContent = '查看来源'
      box.append(link)
    }
    list.append(box)
  }
  if (!list.children.length) {
    const empty = document.createElement('p')
    empty.className = 'muted'
    empty.textContent = '本校还没有发布校闻。'
    list.append(empty)
  }
}

function renderRoster(payload) {
  const roster = payload.roster || { page: 1, total: 0, rows: [] }
  state.rosterPage = roster.page || 1
  const body = $('roster-body')
  body.replaceChildren()
  for (const person of roster.rows || []) {
    const row = document.createElement('tr')
    const values = [
      person.name,
      person.realName || '—',
      person.college || '—',
      person.studentNo || '—',
      person.building ?? '—',
      person.room || '未入住',
      person.simulated ? '模拟数据' : '已建档'
    ]
    for (const value of values) {
      const cell = document.createElement('td')
      cell.textContent = String(value)
      row.append(cell)
    }
    body.append(row)
  }
  if (!body.children.length) {
    const row = document.createElement('tr')
    const cell = document.createElement('td')
    cell.colSpan = 7
    cell.className = 'empty-row'
    cell.textContent = '没有匹配的学生'
    row.append(cell)
    body.append(row)
  }
  const totalPages = Math.max(1, Math.ceil((roster.total || 0) / 10))
  $('page-status').textContent = `第 ${state.rosterPage} / ${totalPages} 页 · 共 ${roster.total || 0} 人`
  $('prev-page').disabled = state.rosterPage <= 1
  $('next-page').disabled = state.rosterPage >= totalPages
}

function renderDashboard(data) {
  state.data = data
  loginView.hidden = true
  dashboardView.hidden = false
  $('logout-button').hidden = false
  $('session-status').textContent = '管理员会话已建立'
  renderConfig(data)
  renderOverview(data)
  renderNews(data)
  loadRoster()
}

async function loadRoster() {
  try {
    const payload = await api('adminRoster', { query: state.rosterQuery, page: state.rosterPage }, { versioned: false })
    renderRoster(payload)
  } catch (error) {
    showToast(error.message)
  }
}

async function refresh() {
  try {
    const payload = await api('start', {}, { versioned: false })
    state.token = payload.token || state.token
    if (payload.data?.role === 'admin') renderDashboard(payload.data)
    else {
      state.data = payload.data
      dashboardView.hidden = true
      loginView.hidden = false
      $('logout-button').hidden = true
      $('session-status').textContent = '未登录'
      setSchoolOptions(payload.data?.schools, payload.data?.schoolId)
    }
  } catch (error) {
    showToast(error.message)
  }
}

async function runAdminAction(action, extra, successMessage) {
  try {
    const payload = await api(action, extra)
    if (payload.data) renderDashboard(payload.data)
    if (payload.token) state.token = payload.token
    showToast(successMessage)
    return true
  } catch (error) {
    if (error.status === 409) {
      showToast(error.message)
      await refresh()
    } else {
      showToast(error.message)
    }
    return false
  }
}

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  clearError(loginError)
  const button = event.currentTarget.querySelector('button[type=submit]')
  button.disabled = true
  try {
    const payload = await api('adminLogin', { schoolId: schoolSelect.value, code: codeInput.value }, { versioned: false })
    state.token = payload.token || state.token
    renderDashboard(payload.data)
    codeInput.value = ''
  } catch (error) {
    showError(loginError, error.message)
  } finally {
    button.disabled = false
  }
})

$('settings-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  await runAdminAction('settings', {
    cross: $('cross-input').checked,
    single: $('single-input').checked
  }, '调剂规则已保存')
})

$('start-button').addEventListener('click', async () => {
  const minutes = Number($('minutes-select').value)
  const closed = !!state.data?.closed
  const tail = minutes ? `${minutes} 分钟后自动截止。` : '本轮由你手动截止。'
  const tip = closed
    ? `开始新一轮会清空本轮已选床位与结算结果，学生名册、偏好和校闻保留。${tail}\n确定继续吗？`
    : `确定开始本轮吗？学生端会立即进入正式选房，${tail}`
  if (!window.confirm(tip)) return
  await runAdminAction('startRound', { minutes }, closed ? '新一轮已开始 · 床位已清空' : '本轮已开始')
})

$('capacity-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  await runAdminAction('capacity', {
    building: Number($('building-select').value),
    cap: Number($('capacity-select').value)
  }, '楼栋容量已更新')
})

$('news-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  const ok = await runAdminAction('newsPublish', {
    title: $('news-title-input').value,
    summary: $('news-summary-input').value,
    sourceUrl: $('news-source-input').value
  }, '校闻已发布')
  if (ok) $('news-form').reset()
})

$('finish-button').addEventListener('click', async () => {
  if (!window.confirm('确定立即截止并结算吗？系统会锁定自选床位并为未入住学生分配，截止后可用「开始新一轮」重开。')) return
  await runAdminAction('finish', {}, '已截止并完成结算')
})

$('roster-form').addEventListener('submit', (event) => {
  event.preventDefault()
  state.rosterQuery = $('roster-query').value.trim()
  state.rosterPage = 1
  loadRoster()
})

$('prev-page').addEventListener('click', () => {
  state.rosterPage = Math.max(1, state.rosterPage - 1)
  loadRoster()
})

$('next-page').addEventListener('click', () => {
  state.rosterPage += 1
  loadRoster()
})

$('refresh-button').addEventListener('click', refresh)

// 倒计时每秒刷新；到点后服务端下一次请求会自动结算，这里顺手拉一次数据让界面跟上。
setInterval(() => {
  tickRound()
  const config = state.data?.config
  if (state.data && !state.data.closed && config?.endAt && Date.now() >= config.endAt) refresh()
}, 1000)

$('logout-button').addEventListener('click', async () => {
  try {
    await api('logout', {}, { versioned: false })
  } catch {}
  state.token = ''
  state.data = null
  $('roster-body').replaceChildren()
  $('roster-query').value=''
  state.rosterPage=1
  state.rosterQuery=''
  location.reload()
  dashboardView.hidden = true
  loginView.hidden = false
  $('logout-button').hidden = true
  $('session-status').textContent = '未登录'
  refresh()
})

refresh()
