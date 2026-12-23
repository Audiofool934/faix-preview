// Pick a form, open the full text, copy it, and mark what has been sent. Without a script the suggested draft is simply there.
const q = (s, e = document) => e.querySelector(s), qq = (s, e = document) => [...e.querySelectorAll(s)]
const stories = qq('.story'), DRAFTS = 'faix-board-lab-drafts'
function fill(t, text) {
  t.replaceChildren(...text.split('\n\n').flatMap((x, i) => i ? ['\n', Object.assign(document.createElement('span'), { className: 'gap', textContent: '\n' }), x] : [x]))
}
// Text that an editor changed on the desk is the text to copy here too.
try {
  const own = JSON.parse(localStorage.getItem(DRAFTS)) ?? {}
  stories.forEach((s) => qq('.text', s).forEach((t) => { const mine = own[s.dataset.key + '/' + t.dataset.form]; if (mine !== undefined) fill(t, mine) }))
} catch {}
async function copy(text, button) {
  const name = button.dataset.name ??= button.textContent
  try { await navigator.clipboard.writeText(text); button.textContent = '已复制' } catch { button.textContent = '没复制成' }
  clearTimeout(button.timer); button.timer = setTimeout(() => { button.textContent = name }, 1600)
}
function fit(s) {
  const d = q('.draft', s), t = q('.text:not([hidden])', s), more = q('.more', s)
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
  q('.copy', s).onclick = (e) => copy(q('.text:not([hidden])', s).textContent, e.currentTarget)
  q('.done', s).onclick = () => { setMark(s.dataset.key, 'done'); count() }
  fit(s)
})
if (q('.copy-all')) q('.copy-all').onclick = (e) => copy(stories.map((s) => q('[data-form=group]', s).textContent).join('\n\n'), e.currentTarget)
addEventListener('storage', count); addEventListener('resize', () => stories.forEach(fit)); count()
