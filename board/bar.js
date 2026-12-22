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
