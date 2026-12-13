// 05 李同学 · 广场 / 私聊 / 消息中心组件（按 06 接口，供刘挂载）
// mountSocial(host,ctx) / mountNews(host,ctx)
// ctx = { state, run(action,data,after), navigate(tab,id) }
// 数据来自真实 V5 状态：state.rooms 数组、state.chats 数组、state.me；
// 社交视图由 socialView(s,p) 提供，经 ctx.state.social 注入。组件不修改 state。
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const el = (tag, cls, text) => {
  const n = document.createElement(tag)
  if (cls) n.className = cls
  if (text != null) n.textContent = text
  return n
}
const avatar = (name, seed = 0) => {
  const color = ['#3457d5', '#e8590c', '#2b8a3e', '#7048e8', '#c2255c', '#0b7285'][seed % 6]
  return `<span class="soc-avatar" style="--av:${color}">${esc(String(name || '?').slice(-1))}</span>`
}

function ensureCtx(ctx) {
  if (!ctx || typeof ctx.run !== 'function') throw new Error('mountSocial 需要 ctx.run(action,data,after)')
  ctx.state = ctx.state || {}
}

// 广场：公开名片 + 真实交集高亮 + 按共同爱好筛选；保留未选房招募 board。
export function mountSocial(host, ctx) {
  ensureCtx(ctx)
  let tab = 'plaza'
  let interest = ''
  let threadId = ''
  const root = el('div', 'soc-root')
  const tabs = el('div', 'soc-tabs')
  const body = el('div', 'soc-body')
  root.append(tabs, body)
  host.appendChild(root)

  const data = () => ctx.state.social || {}
  const cards = () => data().cards || []
  const news = () => ctx.state.news || data().news || []

  function bar(items, active, onPick) {
    const wrap = el('div', 'soc-bar')
    for (const [key, label] of items) {
      const b = el('button', 'soc-chip' + (key === active ? ' on' : ''), label)
      b.type = 'button'
      b.onclick = () => onPick(key)
      wrap.appendChild(b)
    }
    return wrap
  }

  function renderPlaza() {
    body.replaceChildren()
    const d = data()
    const interests = d.interests || []
    const sel = el('select', 'soc-select')
    sel.appendChild(new Option('全部兴趣', ''))
    for (const x of interests) sel.appendChild(new Option(x, x))
    sel.value = interest
    sel.onchange = () => { interest = sel.value; renderPlaza() }
    const filter = el('div', 'soc-filter')
    filter.append(el('span', 'soc-label', '按共同爱好：'), sel)
    body.appendChild(filter)

    const list = el('div', 'soc-grid')
    const shown = interest ? cards().filter((c) => c.likes.includes(interest)) : cards()
    if (!shown.length) list.appendChild(el('p', 'soc-empty', '暂无符合条件的公开名片'))
    shown.forEach((c, i) => {
      const card = el('article', 'soc-card')
      card.innerHTML = `<div class="soc-cardhead">${avatar(c.name, i)}<div><strong>${esc(c.name)}</strong><small>${esc(c.intro || '这位同学还没填写介绍')}</small></div></div>`
      const tags = el('div', 'soc-tags')
      ;(c.likes || []).forEach((t) => tags.appendChild(el('span', 'soc-tag', t)))
      ;(c.tags || []).forEach((t) => tags.appendChild(el('span', 'soc-tag soft', t)))
      card.appendChild(tags)
      if (c.overlapText) card.appendChild(el('div', 'soc-overlap', c.overlapText))
      const canChat = (c.commonLikes || []).length > 0
      const btn = el('button', 'soc-open', canChat ? '私聊' : '暂无共同兴趣')
      btn.type = 'button'
      btn.disabled = !canChat
      btn.onclick = () => ctx.run('dmOpen', { peerId: c.id }, (j) => {
        threadId = j.threadId || j.open
        if (threadId) ctx.navigate('social', threadId) || renderThread()
      })
      card.appendChild(btn)
      list.appendChild(card)
    })
    body.appendChild(list)

    // 原有未选房招募：保留 board，不动 server.mjs 的 list/share 逻辑。
    const board = ctx.state.board || []
    if (board.length) {
      const sec = el('section', 'soc-board')
      sec.appendChild(el('h3', '', '未选房招募'))
      board.forEach((p) => sec.appendChild(el('span', 'soc-pill', esc(p.name))))
      body.appendChild(sec)
    }
  }

  function renderChats() {
    body.replaceChildren()
    const threads = data().threads || []
    if (!threads.length) body.appendChild(el('p', 'soc-empty', '还没有私聊，去广场找同好开一个吧'))
    threads.forEach((t) => {
      const row = el('button', 'soc-thread')
      row.type = 'button'
      row.innerHTML = `<strong>${esc(t.title)}</strong><small>${esc(t.last?.body || '还没有消息')}</small>`
      row.onclick = () => { threadId = t.id; renderThread() }
      body.appendChild(row)
    })
  }

  function renderThread() {
    body.replaceChildren()
    if (!threadId) { renderChats(); return }
    const t = (data().thread && data().thread.id === threadId) ? data().thread : null
    if (!t) {
      ctx.run('socialThread', { threadId }, () => renderThread())
      body.appendChild(el('p', 'soc-empty', '正在加载会话…'))
      return
    }
    const box = el('div', 'soc-msgs')
    t.messages.forEach((m) => {
      const mine = m.author === ctx.state.me?.id || m.author === ctx.state.me
      const row = el('div', 'soc-msg ' + (mine ? 'mine' : ''))
      row.appendChild(el('span', 'soc-who', esc(m.name)))
      row.appendChild(el('p', 'soc-bubble', m.body))
      box.appendChild(row)
    })
    body.appendChild(box)
    const form = el('form', 'soc-form')
    const input = el('input', 'soc-input')
    input.placeholder = '说点什么…'
    input.maxLength = 300
    const send = el('button', 'soc-send', '发送')
    send.type = 'submit'
    form.append(input, send)
    form.onsubmit = (ev) => {
      ev.preventDefault()
      const bodyText = input.value.trim()
      if (!bodyText) return
      ctx.run('dmSend', { threadId, body: bodyText }, () => { input.value = ''; renderThread() })
    }
    body.appendChild(form)
  }

  function renderNews() {
    body.replaceChildren()
    const list = el('div', 'soc-news')
    if (!news().length) list.appendChild(el('p', 'soc-empty', '本校暂无校闻'))
    news().forEach((n) => {
      const card = el('article', 'soc-news-card')
      card.appendChild(el('h4', '', n.title))
      card.appendChild(el('p', 'soc-summary', n.summary))
      const meta = el('div', 'soc-meta')
      meta.append(el('span', '', esc(n.source || '演示公告')), el('span', '', esc(n.publishedAt || '')))
      if (n.sourceUrl) {
        const a = el('a', 'soc-source', '查看来源')
        a.href = n.sourceUrl
        a.target = '_blank'
        a.rel = 'noopener noreferrer'
        meta.appendChild(a)
      }
      card.appendChild(meta)
      list.appendChild(card)
    })
    body.appendChild(list)
  }

  function renderNegotiations() {
    body.replaceChildren()
    const list = data().negotiations || []
    if (!list.length) body.appendChild(el('p', 'soc-empty', '暂无寝室协商'))
    list.forEach((c) => {
      const row = el('div', 'soc-neg')
      row.innerHTML = `<strong>寝室 ${esc(c.room)}</strong><small>${c.count} 条消息${c.request ? ' · 待授权' : ''}</small>`
      if (typeof ctx.navigate === 'function') {
        const b = el('button', 'soc-open', '查看协商')
        b.type = 'button'
        b.onclick = () => ctx.navigate('chats', c.id)
        row.appendChild(b)
      }
      body.appendChild(row)
    })
  }

  const views = { plaza: renderPlaza, chats: renderChats, thread: renderThread, news: renderNews, negotiations: renderNegotiations }
  const order = [['plaza', '广场'], ['news', '校闻'], ['chats', '私聊'], ['negotiations', '寝室协商']]
  const buttons = {}
  function select(next) {
    tab = next
    Object.entries(buttons).forEach(([k, b]) => b.classList.toggle('on', k === tab))
    ;(views[tab] || renderPlaza)()
  }
  order.forEach(([key, label]) => {
    const b = el('button', 'soc-tab', label)
    b.type = 'button'
    b.onclick = () => select(key)
    buttons[key] = b
    tabs.appendChild(b)
  })

  return {
    mount: () => select(tab),
    render: () => select(tab),
    openThread: (id) => { threadId = id; select('thread') },
    destroy: () => root.remove(),
  }
}

// 新闻单独挂载点：默认可见本校校闻，学生只读。
export function mountNews(host, ctx) {
  ensureCtx(ctx)
  const root = el('div', 'soc-news-root')
  host.appendChild(root)
  const render = () => {
    root.replaceChildren()
    const list = ctx.state.news || []
    if (!list.length) root.appendChild(el('p', 'soc-empty', '本校暂无校闻'))
    list.forEach((n) => {
      const card = el('article', 'soc-news-card')
      card.appendChild(el('h4', '', n.title))
      card.appendChild(el('p', 'soc-summary', n.summary))
      const meta = el('div', 'soc-meta')
      meta.append(el('span', '', esc(n.source || '演示公告')), el('span', '', esc(n.publishedAt || '')))
      if (n.sourceUrl) {
        const a = el('a', 'soc-source', '查看来源')
        a.href = n.sourceUrl
        a.target = '_blank'
        a.rel = 'noopener noreferrer'
        meta.appendChild(a)
      }
      card.appendChild(meta)
      root.appendChild(card)
    })
  }
  render()
  return { render, destroy: () => root.remove() }
}
