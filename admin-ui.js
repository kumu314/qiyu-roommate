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

function renderConfig(data) {
  const config = data.config || {}
  setText('dashboard-title', data.schools?.find(s => s.schoolId === data.schoolId)?.schoolName || '管理后台')
  setText('dashboard-subtitle', `${config.schoolName || ''} · ${config.campusName || ''} · 已建档 ${data.registered ?? 0} 人`)
  $('closed-badge').hidden = !data.closed

  for(const sel of ['#settings-form','#capacity-form']) {
    for(const item of $(sel.slice(1)).elements)item.disabled=!!data.closed
  }
  $('finish-button').disabled=!!data.closed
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
    minutes: Number($('minutes-select').value),
    cross: $('cross-input').checked,
    single: $('single-input').checked
  }, '截止与调剂设置已保存')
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
  if (!window.confirm('确定立即截止并结算当前学校吗？该操作会生成分配结果。')) return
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
