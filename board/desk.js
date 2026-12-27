const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)]
const links = $$('.list a[data-key]'), narrow = matchMedia('(max-width:52rem)')
let current
// An event that was merged into another one keeps its old link.
const ALIAS = JSON.parse($('#alias').textContent)
const DRAFTS = 'faix-board-lab-drafts'
function saved() {
  const all = JSON.parse(localStorage.getItem(DRAFTS) ?? '{}')
  if (!all || typeof all !== 'object' || Array.isArray(all)) throw Error('草稿格式异常')
  return all
}
const slot = (t) => t.closest('.case').id + '/' + t.dataset.form
const unsaved = new Set()
const composing = new Map()
const observed = new WeakMap(), conflicts = new WeakMap()
function draftState(t, all) {
  const key = slot(t)
  return JSON.stringify([all[key], all['source:' + key]])
}
// Keep old clients' string values. Store the source in the same atomic write.
function revision(t, all) {
  const key = slot(t)
  const source = all['source:' + key]
  const changed = typeof all[key] === 'string' && all[key] !== t.defaultValue
  t.toggleAttribute('data-stale', changed && source !== t.defaultValue)
  t.toggleAttribute('data-legacy', typeof source !== 'string')
}
function syncDrafts() {
  let all
  try { all = saved() } catch { return }
  for (const t of $$('.case textarea[data-form]')) {
    if (composing.has(t)) continue
    const state = draftState(t, all)
    if (unsaved.has(t)) {
      if (state !== observed.get(t) || conflicts.has(t)) conflicts.set(t, state)
      continue
    }
    observed.set(t, state)
    revision(t, all)
    const value = all[slot(t)]
    const next = typeof value === 'string' ? value : t.defaultValue
    if (t.value !== next) t.value = next
  }
  if (current) count()
}
// Keep in-progress IME text out of the saved draft and other tabs.
document.addEventListener('compositionstart', ({target: t}) => {
  if (t.matches('.case textarea[data-form]')) composing.set(t, t.value)
})
document.addEventListener('compositionend', ({target: t}) => {
  if (!composing.has(t)) return
  const before = composing.get(t)
  composing.delete(t)
  if (t.value !== before) keep(t)
  else syncDrafts()
  count()
})
syncDrafts()
addEventListener('beforeunload', e => {
  if (unsaved.size || composing.size) { e.preventDefault(); e.returnValue = '' }
})
function keep(t, reviewed = false, expected = observed.get(t)) {
  if (composing.has(t)) return
  try {
    const all = saved()
    const key = slot(t)
    const state = draftState(t, all)
    // A storage event may be delayed, or this field may still have IME input.
    if (state !== expected && (expected !== undefined || typeof all[key] === 'string')) {
      conflicts.set(t, state)
      unsaved.add(t)
      return
    }
    if (t.value === t.defaultValue) {
      delete all[key]
      delete all['source:' + key]
    } else {
      if (reviewed || typeof all[key] !== 'string') all['source:' + key] = t.defaultValue
      all[key] = t.value
    }
    localStorage.setItem(DRAFTS, JSON.stringify(all))
    revision(t, all)
    observed.set(t, draftState(t, all))
    conflicts.delete(t)
    unsaved.delete(t)
  } catch { unsaved.add(t) }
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
  if (!setMark(on.id, value)) {
    const status = on.getClientRects().length ? said : $('.count span')
    status.textContent = '浏览器不让保存，标记未更改'
    return
  }
  paint()
  said.textContent = marks()[on.id] ? '' : '已取消标记'
  clearTimeout(said.timer)
  said.timer = setTimeout(() => (said.textContent = ''), 2500)
}
async function put(text, b) {
  const ok = await copyDraftText(text)
  const was = b.dataset.copyLabel ??= b.textContent
  b.textContent = ok ? '已复制' : '复制失败，请手动选择'
  clearTimeout(b.copyTimer)
  b.copyTimer = setTimeout(() => { b.textContent = was; paint() }, 1500)
}
function digest(b) {
  syncDrafts()
  const all = marks()
  const fields = links.filter(a => all[a.dataset.key]?.mark === 'go')
    .map(a => $('textarea[data-form=group]', document.getElementById(a.dataset.key)))
  if (!fields.length) { paint(); return }
  const conflict = fields.find(t => conflicts.has(t) || composing.has(t))
  if (conflict) {
    location.hash = conflict.closest('.case').id
    show(conflict.closest('.case').id)
    $('.tabs [data-tab=group]', current).click()
    conflict.focus()
    return
  }
  const rows = fields.map((t, i) => `${i + 1}. ${t.value}`)
  if (confirmGroupCopy(fields)) put(rows.join('\n\n'), b)
}
function area() { return $('textarea:not([data-off])', current) }
function compareSource(t) {
  let details = $('.revision', current)
  if (conflicts.has(t) || !t.hasAttribute('data-stale')) { details?.remove(); return }
  if (details?.dataset.form === t.dataset.form) return
  details?.remove()
  details = document.createElement('details')
  details.className = 'revision'
  details.dataset.form = t.dataset.form
  const summary = document.createElement('summary')
  summary.textContent = t.hasAttribute('data-legacy') ? '旧草稿，请对照当前原稿' : '原稿有更新，请对照编辑稿'
  const body = document.createElement('p')
  body.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere'
  body.textContent = t.defaultValue
  const confirm = document.createElement('button')
  confirm.type = 'button'
  confirm.style.textDecoration = 'underline'
  confirm.textContent = '已核对，保留编辑稿'
  confirm.onclick = () => { keep(t, true); count() }
  details.append(summary, body, confirm)
  $('.draft .tabs', current).after(details)
}
function compareEdits(t) {
  let box = $('.other-edit', current)
  const state = conflicts.get(t)
  if (!state) { box?.remove(); return }
  if (box?.field === t && box.state === state) return
  box?.remove()
  box = document.createElement('div')
  box.className = 'other-edit'
  box.setAttribute('role', 'alert')
  box.field = t
  box.state = state
  const other = JSON.parse(state)[0]
  box.textContent = typeof other === 'string' ? '另一页已保存以下改稿。本页尚未保存。' : '另一页已恢复原稿。本页尚未保存。'
  const body = document.createElement('p')
  body.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere'
  body.textContent = typeof other === 'string' ? other : t.defaultValue
  box.append(body)
  for (const useLocal of [true, false]) {
    const button = document.createElement('button')
    button.type = 'button'
    button.style.cssText = 'text-decoration:underline;padding:.5rem 1rem .5rem 0'
    button.textContent = useLocal ? '用本页覆盖另一页' : '放弃本页，采用另一页'
    button.onclick = () => {
      if (composing.has(t)) return
      if (useLocal) keep(t, false, state)
      else {
        let all
        try { all = saved() } catch { return }
        if (draftState(t, all) !== state) { syncDrafts(); return }
        unsaved.delete(t)
        conflicts.delete(t)
        revision(t, all)
        observed.set(t, state)
        t.value = typeof other === 'string' ? other : t.defaultValue
      }
      count()
      t.focus()
    }
    box.append(button)
  }
  $('.draft .tabs', current).after(box)
}
function count() {
  const t = area(), changed = t.value !== t.defaultValue
  compareSource(t)
  compareEdits(t)
  $('.size', current).textContent = `${[...t.value.replace(/https?:\S+/g, '').replace(/\s/g, '')].length} 字${composing.has(t) ? '，输入中，尚未保存' : unsaved.has(t) ? '，未保存，请先复制备份' : changed ? '，已改，已保存' : ''}`
  $('.reset', current).hidden = !changed
}
function copy() { const b = $('.copy', current); if (b.textContent === '复制') put(area().value, b) }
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
  if (b.dataset.text) put(b.dataset.text, b)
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
document.addEventListener('input', ({target: t}) => {
  if (!t.matches('.case textarea[data-form]')) return
  if (!composing.has(t)) keep(t)
  count()
})
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey ||
      e.target.isContentEditable || e.target.closest('input, textarea, select')) return
  const k = e.key.toLowerCase()
  const row = e.target.closest('.list a[data-key]')
  const key = row?.dataset.key ?? current?.id
  if (!key) return
  const listOnly = narrow.matches && !document.body.classList.contains('open')
  if (k === 'j' || k === 'k') {
    const n = links.findIndex((a) => a.dataset.key === key) + (k === 'j' ? 1 : -1)
    const next = links[n]
    if (!next) return
    if (!listOnly) history.replaceState(null, '', '#' + next.dataset.key)
    show(next.dataset.key, !listOnly)
    if (listOnly || row) next.focus()
    return
  }
  // Do not act on an invisible default story, or toggle a decision on key repeat.
  if (e.repeat || (listOnly && !row) || (!row && e.target !== document.body && !e.target.closest('.case.on'))) return
  if (/^[123]$/.test(k)) mark(['go', 'done', 'no'][k - 1], document.getElementById(key))
  else if (k === 'c') {
    if (row) {
      history.replaceState(null, '', '#' + key)
      go()
    }
    copy()
  }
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
addEventListener('storage', e => {
  if (e.key === DRAFTS || e.key === null) syncDrafts()
  if (e.key !== DRAFTS) paint()
})
addEventListener('pageshow', syncDrafts)
go()
paint()
