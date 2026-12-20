if (document.querySelector('#pairs')) {
const marks = Array.from(document.querySelectorAll('.dots button'))
const row = document.querySelector('#row')
let selected = document.querySelector('.dots [aria-pressed=true]')
function selectQuestion(button) {
  selected.setAttribute('aria-pressed', 'false')
  selected.tabIndex = -1
  selected = button
  button.tabIndex = 0
  button.setAttribute('aria-pressed', 'true')
  row.hash = 'L' + button.dataset.q
  row.textContent = '第 ' + button.dataset.q + ' 题 ↗'
  for (const field of ['gold', 'a', 'b']) {
    document.getElementById(field).textContent = button.dataset[field]
  }
}
marks.forEach((button, i) => {
  button.disabled = false
  button.tabIndex = button === selected ? 0 : -1
  button.addEventListener('click', () => selectQuestion(button))
  button.addEventListener('keydown', event => {
    const cols = getComputedStyle(button.parentElement).gridTemplateColumns.split(' ').length
    const move = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-cols, ArrowDown:cols }[event.key]
    if (!move) return
    event.preventDefault()
    const next = marks[(i + move + marks.length) % marks.length]
    selectQuestion(next)
    next.focus({preventScroll:true})
  })
})
document.querySelector('#explore').hidden = false

const rates = JSON.parse(document.getElementById('data').textContent)
const sample = document.getElementById('sample')
function draw() {
  const n = Number(sample.value)
  const x = 64 + n * 6.2
  document.getElementById('n').value = n
  document.getElementById('cursor').setAttribute('transform', 'translate(' + x + ' 0)')
  for (const pool of [604,1319]) {
    const r = rates[pool][n]
    document.getElementById('rate'+pool).textContent = r>99.9 ? '>99.9%' : r.toFixed(1)+'%'
    const dot = document.getElementById('dot'+pool)
    dot.setAttribute('cx', x)
    dot.setAttribute('cy', 235 - 2.1*r)
  }
}
sample.disabled = false
sample.addEventListener('input', draw)
draw()
}
