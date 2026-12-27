// The current time in GMT+8, to the minute. The time of the data stands apart, at the right.
const now = document.querySelector('.now')
const clockFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
// Resolve the countdown in Beijing, even for a cached tab across midnight.
let lastDay
function calendar(day) {
  const box = document.querySelector('.dates')
  if (!box?.querySelector('time[data-countdown]')) return
  const desk = box.matches('ol')
  const more = box.querySelector('[data-more-dates]')
  let visible = 0, folded = 0
  for (const label of box.querySelectorAll('time[data-countdown]')) {
    const row = label.closest('li')
    const left = (Date.parse(label.dateTime) - day) / 86400000
    row.hidden = left < 0 || (!desk && visible >= 3)
    if (row.hidden) continue
    visible++
    const when = left === 0 ? '今天' : left === 1 ? '明天' : String(left)
    if (desk) {
      const [, month, date] = label.dateTime.split('-').map(Number)
      label.textContent = `${month} 月 ${date} 日，${when}${left > 1 ? ' 天后' : ''}`
      row.querySelector('details').classList.toggle('soon', left <= 3)
      if (more?.contains(row)) folded++
    } else {
      const number = document.createElement('b')
      number.textContent = when
      label.replaceChildren(number, left > 1 ? ' 天后' : '')
    }
  }
  box.hidden = !visible
  if (desk) {
    const title = box.previousElementSibling
    title.hidden = !visible
    title.querySelector('small').textContent = visible
    if (more) {
      more.hidden = !folded
      more.querySelector('summary .s').textContent = `再看 ${folded} 个日子`
      if (folded === visible && folded) more.querySelector('details').open = true
    }
  }
}
function tick() {
  const p = Object.fromEntries(clockFormat.formatToParts(new Date()).map((x) => [x.type, x.value]))
  now.querySelector('time').textContent = `${p.month}-${p.day} ${p.hour}:${p.minute}`
  now.hidden = false
  const day = Date.UTC(+p.year, +p.month - 1, +p.day)
  if (day !== lastDay) {
    calendar(day)
    lastDay = day
  }
}
tick()
setInterval(tick, 1000)
document.addEventListener('visibilitychange', tick)
addEventListener('pageshow', tick)

// The pages are made again after each reading. The big screen turns by itself. The other panels wait for a click,
// so nothing moves while someone reads or edits.
const data = document.querySelector('.data'), built = +data.dataset.at
function late() {
  const hours = (Date.now() / 1000 - +document.querySelector('.data').dataset.at) / 3600
  document.querySelector('.data').classList.toggle('late', hours > 14)
}
async function look() {
  if (document.hidden && !window.turnTo) return
  try {
    const response = await fetch('version.json', { cache: 'no-store' })
    if (!response.ok) return
    const { at } = await response.json()
    if (!Number.isSafeInteger(at)) return
    if (at > built && !document.querySelector('main[data-built]')) {
      if (window.turnTo) { await window.turnTo(at); return }
      // Keep a keyboard user's focus while a newer edition is pending.
      if (data.querySelector('button')) return
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: '有新数据，点此更新' })
      b.onclick = () => location.reload()
      document.querySelector('.data').replaceChildren(b)
    }
  } catch {} // Offline: keep the page and look again later.
  finally { late() }
}
late()
setInterval(look, 3 * 60 * 1000)
document.addEventListener('visibilitychange', look)

// Older editions have no reader of their own. Keep their direct links working.
if (document.querySelector('main[data-built] #top10')) {
  function showRank() {
    if (document.getElementById('board-reader') || !location.hash.startsWith('#top10-')) return
    const row = document.getElementById(location.hash.slice(1))
    if (!row?.matches('#top10 details')) return
    row.open = true
    row.scrollIntoView({ block: 'start' })
  }
  addEventListener('DOMContentLoaded', showRank)
  addEventListener('hashchange', showRank)
}
