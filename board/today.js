// Pick a form, open the full text, copy it, and mark what has been sent. Without a script the suggested draft is simply there.
const q = (s, e = document) => e.querySelector(s), qq = (s, e = document) => [...e.querySelectorAll(s)]
const stories = qq('.story'), DRAFTS = 'faix-board-lab-drafts'
function fill(t, text) {
  t.replaceChildren(...text.split('\n\n').flatMap((x, i) => i ? ['\n', Object.assign(document.createElement('span'), { className: 'gap', textContent: '\n' }), x] : [x]))
}
// Text that an editor changed on the desk is the text to copy here too.
const originals = new Map(qq('.story .text').map(t => [t, t.textContent]))
function syncDrafts() {
  let own
  try { own = JSON.parse(localStorage.getItem(DRAFTS)) ?? {} } catch { return }
  for (const story of stories) {
    for (const t of qq('.text', story)) {
      const key = story.dataset.key + '/' + t.dataset.form
      const mine = own[key]
      const source = originals.get(t)
      t.toggleAttribute('data-stale', typeof mine === 'string' && mine !== source && own['source:' + key] !== source)
      const text = typeof mine === 'string' ? mine : originals.get(t)
      if (t.textContent !== text) fill(t, text)
    }
    fit(story)
  }
}
addEventListener('storage', e => { if (e.key === DRAFTS || e.key === null) syncDrafts() })
addEventListener('pageshow', syncDrafts)
syncDrafts()
async function copy(text, button) {
  const name = button.dataset.name ??= button.textContent
  button.textContent = await copyDraftText(text) ? '已复制' : '没复制成'
  clearTimeout(button.timer); button.timer = setTimeout(() => { button.textContent = name }, 1600)
}
function fit(s) {
  const d = q('.draft', s), t = q('.text:not([hidden])', s), more = q('.more', s)
  let notice = q('.revision', s)
  if (t.hasAttribute('data-stale') && !notice) {
    notice = document.createElement('a')
    notice.className = 'revision'
    notice.href = q('h2 a', s).href
    notice.textContent = '编辑稿版本待核对，去选题台查看原稿'
    q('.tabs', d).after(notice)
  } else if (!t.hasAttribute('data-stale')) notice?.remove()
  more.hidden = !d.classList.contains('open') && t.scrollHeight <= t.clientHeight + 2
  more.textContent = d.classList.contains('open') ? '收起' : '展开全文'
}
function count() {
  const all = marks(), n = stories.filter((s) => all[s.dataset.key]?.mark === 'done').length
  stories.forEach((s) => {
    const on = all[s.dataset.key]?.mark === 'done', b = q('.done', s)
    s.classList.toggle('sent', on); b.setAttribute('aria-pressed', on); b.textContent = on ? '已发，点此撤销' : '标为已发'
  })
  if (stories.length) q('.sent-count').textContent = `今天 ${stories.length} 件` + (n ? `，已发 ${n} 件` : '')
}
stories.forEach((s) => {
  qq('[data-tab]', s).forEach((b) => b.onclick = () => {
    qq('[data-tab]', s).forEach((x) => x.setAttribute('aria-pressed', x === b))
    qq('.text', s).forEach((t) => { t.hidden = t.dataset.form !== b.dataset.tab }); fit(s)
  })
  q('.more', s).onclick = () => { q('.draft', s).classList.toggle('open'); fit(s) }
  q('.copy', s).onclick = (e) => { syncDrafts(); copy(q('.text:not([hidden])', s).textContent, e.currentTarget) }
  q('.done', s).onclick = () => {
    const ok = setMark(s.dataset.key, 'done')
    count()
    if (!ok) q('.done', s).textContent = '标记未保存，请重试'
  }
  fit(s)
})
if (q('.copy-all')) q('.copy-all').onclick = (e) => {
  syncDrafts()
  const fields = stories.map(s => q('[data-form=group]', s))
  const text = fields.map(t => t.textContent).join('\n\n')
  if (confirmGroupCopy(fields)) copy(text, e.currentTarget)
}
addEventListener('storage', count); addEventListener('resize', () => stories.forEach(fit)); count()
