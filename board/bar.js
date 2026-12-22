// The current time in Beijing, to the minute. The time of the data stands apart, at the right.
const now = document.querySelector('.now')
const clockFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
function tick() {
  const p = Object.fromEntries(clockFormat.formatToParts(new Date()).map((x) => [x.type, x.value]))
  now.querySelector('time').textContent = `${p.month}-${p.day} ${p.hour}:${p.minute}`
  now.hidden = false
}
tick()
setInterval(tick, 1000)

// The pages are made again after each reading. The big screen turns by itself. The other panels wait for a click,
// so nothing moves while someone reads or edits.
const data = document.querySelector('.data'), built = +data.dataset.at
function late() {
  const hours = (Date.now() / 1000 - +document.querySelector('.data').dataset.at) / 3600
  document.querySelector('.data').classList.toggle('late', hours > 2)
}
async function look() {
  if (document.hidden && !window.turnTo) return
  try {
    const { at } = await (await fetch('version.json', { cache: 'no-store' })).json()
    if (at > built && !document.querySelector('main[data-built]')) {
      if (window.turnTo) return void window.turnTo(at)
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: '有新数据，点此更新' })
      b.onclick = () => location.reload()
      document.querySelector('.data').replaceChildren(b)
    }
  } catch {} // Offline: keep the page and look again later.
  late()
}
late()
setInterval(look, 3 * 60 * 1000)
document.addEventListener('visibilitychange', look)
