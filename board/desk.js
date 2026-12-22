const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)]
const links = $$('.list a[data-key]'), narrow = matchMedia('(max-width:52rem)')
let current
// An event that was merged into another one keeps its old link.
const ALIAS = JSON.parse($('#alias').textContent)
const DRAFTS = 'faix-board-lab-drafts'
const saved = () => { try { return JSON.parse(localStorage.getItem(DRAFTS)) ?? {} } catch { return {} } }
const slot = (t) => t.closest('.case').id + '/' + t.dataset.form
{
  const all = saved()
  $$('textarea').forEach((t) => { if (slot(t) in all) t.value = all[slot(t)] })
}
function keep(t) {
  const all = saved()
  if (t.value === t.defaultValue) delete all[slot(t)]
  else all[slot(t)] = t.value
  try { localStorage.setItem(DRAFTS, JSON.stringify(all)); return true } catch { return false }
}

function show(key, move = true) {
  if (document.activeElement?.closest('.case')) document.activeElement.blur()
  const found = document.getElementById(key)
  if (!found?.classList.contains('case')) return
  current = found
  $$('.case').forEach((c) => c.classList.toggle('on', c === found))
  links.forEach((a) => { a.classList.toggle('on', a.dataset.key === key); a.dataset.key === key ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current') })
  const fold = $('.list a.on')?.closest('.fold')
  if (fold) fold.open = true
  if (move) scrollTo(0, 0)
  if (!narrow.matches) $('.list a.on').scrollIntoView({ block: 'nearest' })
  count()
}
function paint() {
  const all = marks()
  let set = 0, same = 0
  for (const a of links) {
    const m = all[a.dataset.key]?.mark
    a.classList.remove('go', 'done', 'no')
    if (m) { a.classList.add(m); set++; if ((m === 'no') === (a.dataset.says !== '发')) same++ }
    $('em', a).textContent = m ? NAMES[m] : ''
  }
  $$('.marks button').forEach((b) => b.setAttribute('aria-pressed', all[b.closest('.case').id]?.mark === b.dataset.mark))
  const left = links.length - set
  const picks = links.filter((a) => 'pick' in a.dataset), decided = picks.filter((a) => all[a.dataset.key])
  $('.count span').textContent = `今天 ${picks.length} 件，已定 ${decided.length} 件` + (set ? `。和建议一致 ${same} 件，不同 ${set - same} 件` : '')
  const go = links.filter((a) => all[a.dataset.key]?.mark === 'go').length
  $('.tray').hidden = !go
  $('.tray').textContent = `复制 ${go} 条要发的群消息`
}
function mark(value, on = current) {
  const said = $('.said', on)
  if (!setMark(on.id, value)) return void (said.textContent = '浏览器不让保存')
  paint()
  said.textContent = marks()[on.id] ? '' : '已取消标记'
  clearTimeout(said.timer)
  said.timer = setTimeout(() => (said.textContent = ''), 2500)
}
async function put(text, b, fallback) {
  let ok = true
  try { await navigator.clipboard.writeText(text) } catch { fallback.select(); ok = document.execCommand('copy') }
  const was = b.textContent
  b.textContent = ok ? '已复制' : '复制失败，请手动选择'
  setTimeout(() => { b.textContent = was; paint() }, 1500)
}
function digest(b) {
  const all = marks()
  const rows = links.filter((a) => all[a.dataset.key]?.mark === 'go').map((a, i) => `${i + 1}. ${$('textarea[data-form=group]', document.getElementById(a.dataset.key)).value}`)
  put(rows.join('\n\n'), b, area())
}
function area() { return $('textarea:not([data-off])', current) }
function count() {
  const t = area(), changed = t.value !== t.defaultValue
  $('.size', current).textContent = `${[...t.value.replace(/https?:\S+/g, '').replace(/\s/g, '')].length} 字${changed ? '，已改，已保存' : ''}`
  $('.reset', current).hidden = !changed
}
function copy() { const b = $('.copy', current); if (b.textContent === '复制') put(area().value, b, area()) }
function go() {
  let key = location.hash.slice(1)
  key = ALIAS[key] ?? key
  document.body.classList.toggle('open', !!key)
  const known = !key || links.some((a) => a.dataset.key === key)
  $('.lost').hidden = known
  if (!known) show(links[0].dataset.key)
  else if (key || !current) show(key || links[0].dataset.key)
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  if (b.dataset.text) put(b.dataset.text, b, { select() { getSelection().selectAllChildren(b.closest('details')) } })
  else if (b.dataset.mark) mark(b.dataset.mark, b.closest('.case'))
  else if (b.classList.contains('tray')) digest(b)
  else if (b.classList.contains('reset')) { const t = area(); t.value = t.defaultValue; keep(t); count() }
  else if (b.dataset.tab) {
    $$('.tabs button', current).forEach((x) => x.setAttribute('aria-pressed', x === b))
    $$('textarea', current).forEach((t) => t.toggleAttribute('data-off', t.dataset.form !== b.dataset.tab))
    count()
  } else if ('copy' in b.dataset) copy()
  else if (b.classList.contains('back')) { history.replaceState(null, '', location.pathname); document.body.classList.remove('open'); $(`.list a[data-key="${current.id}"]`).scrollIntoView({ block: 'center' }) }
})
document.addEventListener('input', (e) => { const ok = keep(e.target); count(); if (!ok) $('.size', current).textContent = '已改，但浏览器不让保存' })
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches('textarea')) return
  const k = e.key.toLowerCase()
  if (k === 'j' || k === 'k') {
    const n = links.findIndex((a) => a.dataset.key === current.id) + (k === 'j' ? 1 : -1)
    if (links[n]) { history.replaceState(null, '', '#' + links[n].dataset.key); show(links[n].dataset.key) }
  } else if ('123'.includes(k)) mark(['go', 'done', 'no'][k - 1])
  else if (k === 'c') copy()
})
// What changed since this browser last opened the desk. The visit counts as over after 20 quiet minutes.
{
  const SEEN = 'faix-board-lab-seen'
  let seen = {}
  try { seen = JSON.parse(localStorage.getItem(SEEN)) ?? {} } catch {}
  const now = Date.now() / 1000
  if (!seen.last || now - seen.last > 1200) seen.base = seen.last ?? null
  seen.last = now
  try { localStorage.setItem(SEEN, JSON.stringify(seen)) } catch {}
  if (seen.base) {
    const fresh = []
    for (const a of links) {
      const last = JSON.parse(a.dataset.log).filter(([t]) => t > seen.base - 900).at(-1)
      if (!last) continue
      fresh.push(last[1])
      const s = document.createElement('i')
      s.textContent = last[1]
      a.append(s)
    }
    const n = (f) => fresh.filter(f).length
    const words = [[n((x) => x === '新进'), '件新进'], [n((x) => x.endsWith('改为可以发')), '件变成可以发'], [n((x) => x === '找到原文' || x.startsWith('找到原文') && !x.endsWith('可以发')), '件找到原文']]
    const box = $('.news')
    box.textContent = `上次打开以后：${words.filter(([k]) => k).map(([k, w]) => `${k} ${w}`).join('，') || '没有变化'}`
    box.hidden = false
  }
}
addEventListener('hashchange', go)
addEventListener('popstate', go)
addEventListener('storage', paint)
go()
paint()
