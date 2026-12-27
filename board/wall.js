// Three columns. Only X moves, and it stops under the pointer.
const calm = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 64rem)')
function flow() {
  const view = document.querySelector('.x .view')
  let list = view.querySelector('ol')
  view.classList.remove('run')
  view.replaceChildren(list)
  if (calm.matches || small.matches || list.offsetHeight <= view.clientHeight) return
  // The copy follows the list, so the end runs into the beginning.
  const belt = document.createElement('div'), copy = list.cloneNode(true)
  belt.className = 'belt'
  copy.inert = true
  copy.setAttribute('aria-hidden', 'true')
  belt.append(list, copy)
  view.replaceChildren(belt)
  view.scrollTop = 0
  // One screen height takes 40 seconds on any screen.
  view.style.setProperty('--time', `${Math.round((40 * list.offsetHeight) / view.clientHeight)}s`)
  view.classList.add('run')
}
// The marks set on the desk, in this browser.
function tell() {
  const all = marks()
  document.querySelectorAll('.today li').forEach((li) => {
    const m = all[li.dataset.key]?.mark, label = li.querySelector('.mark')
    li.className = m ?? ''
    label.hidden = !m
    label.textContent = NAMES[m] ?? ''
  })
}
document.addEventListener('click', (e) => {
  // The whole page, so the time and a warning about old data stay in sight.
  if (e.target.matches('[data-full]')) document.documentElement.requestFullscreen?.()
})
let wait
addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(flow, 200) })
calm.addEventListener('change', flow)
addEventListener('storage', tell)
flow()
tell()

// New data replaces the columns in place, also in full screen.
let shownAt = +document.querySelector('.data').dataset.at
window.turnTo = async (next) => {
  if (next <= shownAt) return
  const response = await fetch(location.pathname, { cache: 'no-store' })
  if (!response.ok) return
  const source = await response.text()
  // DOMParser silently closes tags in a truncated download.
  if (!source.includes('</main>')) return
  const page = new DOMParser().parseFromString(source, 'text/html')
  const time = page.querySelector('.data'), incoming = Number(time?.dataset.at)
  if (!Number.isSafeInteger(incoming) || incoming <= shownAt || incoming < next) return
  const nextMain = page.querySelector('main.tri')
  if (!nextMain?.querySelector('.x .view ol') || !nextMain.querySelector('.papers ol') || !nextMain.querySelector('.today ol')) return
  shownAt = incoming
  document.querySelector('.data').replaceWith(time)
  document.querySelector('main').replaceWith(nextMain)
  flow()
  tell()
}
