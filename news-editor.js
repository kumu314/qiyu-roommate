// 05 李同学 · 校闻发布编辑器（交给队长挂载到管理端）
// 角色与学校由服务端会话提供：只用 ctx.state.me 的 admin 身份，界面没有角色输入框。
// ctx = { state, run(action,data,after) }
export function mountNewsEditor(host, ctx) {
  if (!ctx || typeof ctx.run !== 'function') throw new Error('mountNewsEditor 需要 ctx.run')
  const me = ctx.state?.me
  const school = me?.school || 'ZTBU'
  const authorized = me?.role === 'admin' && (me.adminSchools || [school]).includes(school)
  const root = document.createElement('div')
  root.className = 'soc-root news-editor'
  if (!authorized) {
    root.textContent = '当前身份不是本校授权管理员，不能发布校闻。'
    host.appendChild(root)
    return { render() {}, destroy: () => root.remove() }
  }
  const h = document.createElement('h3')
  h.textContent = '发布本校校闻'
  const title = Object.assign(document.createElement('input'), { placeholder: '标题（不超过 80 字）', maxLength: 80 })
  const summary = document.createElement('textarea')
  summary.placeholder = '正文（纯文本，不超过 500 字）'
  summary.maxLength = 500
  summary.rows = 4
  const source = Object.assign(document.createElement('input'), { placeholder: '来源，如：学校官网 / 演示公告', maxLength: 40 })
  const url = Object.assign(document.createElement('input'), { placeholder: '原始链接（可选，https://…）' })
  const date = Object.assign(document.createElement('input'), { type: 'date' })
  const btn = Object.assign(document.createElement('button'), { type: 'button', textContent: '发布到本校' })
  btn.onclick = () => ctx.run('newsPublish', {
    title: title.value, summary: summary.value, source: source.value,
    sourceUrl: url.value, publishedAt: date.value,
  }, () => { title.value = ''; summary.value = ''; source.value = ''; url.value = '' })
  root.append(h, title, summary, source, url, date, btn)
  host.appendChild(root)
  return { render() {}, destroy: () => root.remove() }
}
