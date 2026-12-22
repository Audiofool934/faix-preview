// Only a panel whose content changes turns. Rows turn from the top, one after another.
let states = JSON.parse(document.getElementById('states').textContent)
const rows = [...document.querySelectorAll('.wall li')], clock = document.querySelector('.clock')
const still = matchMedia('(prefers-reduced-motion: reduce)')
let run = 0
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
function face(cls, text) { const b = document.createElement('b'); b.className = 'half ' + cls; b.textContent = text; return b }
// A hidden page never finishes an animation, so a timer also ends it.
const ends = (a, ms) => Promise.race([a.finished, wait(ms * 3)])
async function turn(panel, text, ms) {
  const base = panel.querySelector('b:not(.half)'), old = base.textContent
  if (old === text) return
  // The new upper half waits under the falling flap. The old lower half stays until the flap covers it.
  const lower = face('down', old), fall = face('up', old), land = face('down', text)
  base.textContent = text
  land.style.transform = 'rotateX(90deg)'
  panel.append(lower, fall, land)
  await ends(fall.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }], { duration: ms, easing: 'ease-in', fill: 'forwards' }), ms)
  await ends(land.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0)' }], { duration: ms, easing: 'ease-out', fill: 'forwards' }), ms)
  panel.querySelectorAll('.half').forEach((x) => x.remove())
}
async function set(panel, text, id) {
  const now = panel.querySelector('b:not(.half)').textContent
  if (now === text) return
  if (still.matches || document.hidden) { panel.querySelectorAll('.half').forEach((x) => x.remove()); panel.querySelector('b').textContent = text; return }
  if (id === run) await turn(panel, text, 150)
}
function status(row) { const m = marks()[row.key]?.mark; return m ? NAMES[m] : row.d }
function tone(li, row) {
  const d = li.querySelector('[data-f=d]'), m = marks()[row.key]?.mark
  d.classList.toggle('act', m === 'go')
  d.classList.toggle('quiet', m === 'no' || m === 'done' || (!m && row.d !== '今天发'))
}
let LAST = states.length - 2 // the final state is the desk order
let shown = LAST
async function show(n) {
  const id = ++run
  document.querySelectorAll('.half').forEach((x) => x.remove())
  shown = n
  document.querySelectorAll('[data-state]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.state === n))
  document.querySelector('.wall h1').textContent = n > LAST ? '今日选题' : 'AI 热点'
  await set(clock, states[n].at, id)
  for (const [i, li] of rows.entries()) {
    if (id !== run) return
    const row = states[n].rows[i]
    li.dataset.key = row.key
    const jobs = [...li.querySelectorAll('.f')].map((p) => set(p, p.dataset.f === 'd' ? status(row) : row[p.dataset.f], id))
    tone(li, row)
    await Promise.all(jobs)
  }
}
document.querySelector('.ctl').addEventListener('click', (e) => {
  if (e.target.dataset.state) show(+e.target.dataset.state)
  if ('full' in e.target.dataset) document.querySelector('main').requestFullscreen?.()
})
addEventListener('storage', () => show(shown))
rows.forEach((li, i) => { const r = states[shown].rows[i]; li.querySelector('[data-f=d] b').textContent = status(r); tone(li, r) })
document.querySelector(`[data-state="${shown}"]`).setAttribute('aria-pressed', true)

// A new reading turns the board in place. A choice of another view stays.
let at = +document.querySelector('.data').dataset.at
window.turnTo = async (next) => {
  if (next <= at) return
  const page = new DOMParser().parseFromString(await (await fetch(location.pathname, { cache: 'no-store' })).text(), 'text/html')
  const time = page.querySelector('.data')
  if (!time || +time.dataset.at <= at) return
  const wasPicks = shown > LAST
  states = JSON.parse(page.getElementById('states').textContent)
  LAST = states.length - 2
  at = +time.dataset.at
  document.querySelector('.data').replaceWith(time)
  const old = [...document.querySelectorAll('[data-state]')]
  page.querySelectorAll('[data-state]').forEach((b) => old[0].before(b))
  old.forEach((b) => b.remove())
  show(wasPicks ? LAST + 1 : LAST)
}
