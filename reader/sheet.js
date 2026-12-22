const FEATURES = {}
const scope = root => ({
  querySelector: s => root.querySelector(s),
  querySelectorAll: s => root.querySelectorAll(s),
  getElementById: id => root.querySelector('#' + CSS.escape(id)),
  createElement: t => window.document.createElement(t),
  createElementNS: (n, t) => window.document.createElementNS(n, t),
})
FEATURES['blind'] = root => {
const document = scope(root);
(() => {
  const results = JSON.parse(document.querySelector('#answers').textContent)
  const menu = document.querySelector('#group')
  results['00'].forEach((_, i) => menu.add(new Option(FAIX.t('第 ' + (i + 1) + ' 组','Group '+(i+1)), i)))
  function update() {
    const n = menu.value
    for (const cell of document.querySelectorAll('[data-cell]')) {
      const rows = results[cell.dataset.cell]
      const points = n === 'all' ? rows.flat() : rows[Number(n)]
      cell.querySelector('strong').textContent = points.filter(Boolean).length + ' / ' + points.length
      cell.querySelector('.grid').replaceChildren(...points.map(hit => {
        const dot = document.createElement('i')
        if (hit) dot.className = 'hit'
        return dot
      }))
    }
    document.querySelector('#count').textContent = FAIX.t(n === 'all' ? '每种条件 96 题' : '每种条件 12 题',(n==='all'?96:12)+' questions per condition')
  }
  menu.addEventListener('change', update)
  document.querySelector('#controls').hidden = false
})()

}
FEATURES['paired'] = root => {
const document = scope(root);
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
  row.textContent = FAIX.t('第 ' + button.dataset.q + ' 题 ↗','Question '+button.dataset.q+' ↗')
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

}
FEATURES['sound'] = root => {
const document = scope(root);
const field = document.getElementById('fixed')
function recalculate() {
  const n = field.valueAsNumber
  const cells = { value:n, saved:n, gain:n, lost:303+n, new:303+n, kept:126-n, both:207-n }
  for (const [name, count] of Object.entries(cells)) {
    document.getElementById(name).textContent = count
  }
}
field.disabled = false
field.addEventListener('input', recalculate)
document.querySelector('#stops').hidden = false
for (const button of document.querySelectorAll('#stops button')) {
  button.addEventListener('click', () => {
    field.value = button.value
    recalculate()
  })
}
recalculate()

}
FEATURES['batches'] = root => {
const document = scope(root);
(() => {
  const figure = document.querySelector('figure')
  const cpu = document.getElementById('cpu')
  const extra = document.getElementById('overhead')
  const wait = document.getElementById('wait')
  const gpu = Number(figure.dataset.whole)
  const half = Number(figure.dataset.half)
  const bars = figure.querySelectorAll('.track i')

  function render() {
    const c = cpu.valueAsNumber
    const h = extra.valueAsNumber
    const first = half + h + (wait.checked ? half : 0)
    const next = Math.max(first + c, half * 2 + h)
    const whole = gpu + 2 * c
    const split = next + c
    const scale = Math.max(whole, split)
    const saved = whole - split
    const common = wait.checked ? 0 : Math.min(half, c)
    document.getElementById('idle').textContent = FAIX.t('CPU 和 GPU 同时工作了 ' + common + FAIX.t(' 微秒',' μs'),'CPU and GPU overlap for '+common+' μs')
    document.getElementById('delay').hidden = !h
    const spans = [
      [0, gpu], [gpu, c], [gpu + c, c],
      [0, half], [half, h], [half + h, half], [first, c], [next, c]
    ]
    bars.forEach((bar, index) => {
      const [start, duration] = spans[index]
      bar.style.left = start * 100 / scale + '%'
      bar.style.width = duration * 100 / scale + '%'
    })
    for (const slider of [cpu, extra]) {
      const value = slider.value + FAIX.t(' 微秒',' μs')
      slider.setAttribute('aria-valuetext', value)
      document.getElementById(slider.id + '-time').textContent = value
    }
    document.querySelector('#whole h3 span').textContent = (whole / 1000).toFixed(3) + FAIX.t(' 毫秒',' ms')
    document.querySelector('#split h3 span').textContent = (split / 1000).toFixed(3) + FAIX.t(' 毫秒',' ms')
    document.getElementById('result').textContent = saved ?
      FAIX.t('分两批算' + (saved > 0 ? '提前 ' : '晚了 ') + Math.abs(saved) + ' 微秒完成。','Two batches finish '+Math.abs(saved)+' μs '+(saved>0?'earlier.':'later.')) : FAIX.t('两种方式同时完成。','Both finish at the same time.')
  }
  figure.addEventListener('input', render)
  figure.querySelector('button').addEventListener('click', () => {
    cpu.value = cpu.defaultValue
    extra.value = extra.defaultValue
    wait.checked = false
    render()
  })
  figure.querySelector('fieldset').hidden = false
  render()
})()

}

;
// A reading rectangle must contain the original cell. Try existing seams first.
// Penalise cuts through visible neighbours, especially narrow leftover strips.
function readingBox(sections, source, width, height, strip, rem) {
  const tiles = sections.flatMap((s) => [
    [s.x, s.y, s.wd, strip],
    ...s.live.map((l) => [s.x + l.x, s.y + strip + l.y, l.wd, l.ht]),
    ...(s.extra.w ? [[s.x + s.extra.x, s.y + strip + s.extra.y, s.extra.wd, s.extra.ht]] : []),
  ])
  function ranges(axis, extent, desired, min, max) {
    const start = source[axis],
      end = start + source[axis + 2]
    const boundaries = new Set([0, extent, start, end])
    for (const t of tiles) {
      boundaries.add(t[axis])
      boundaries.add(t[axis] + t[axis + 2])
    }
    const list = []
    for (const a of boundaries) {
      if (a > start) continue
      for (const b of boundaries) {
        if (b < end || b - a < min || b - a > max) continue
        const delta = (b - a - desired) / desired
        const offset = (a + b - start - end) / desired
        list.push([a, b, delta * delta * 75 + offset * offset * 2])
      }
    }
    if (!list.length) {
      const size = Math.max(end - start, desired)
      const a = Math.max(0, Math.min(extent - size, Math.round((start + end - size) / 2)))
      list.push([a, a + size, 0])
    }
    return list
  }
  const columns = ranges(
    0,
    width,
    Math.min(rem * 47, width * 0.62),
    Math.min(rem * 36, width * 0.58),
    Math.min(rem * 56, width * 0.78),
  )
  const rows = ranges(1, height, Math.round(height * 0.8), Math.min(rem * 34, height * 0.7), height)
  let best = Infinity,
    rect
  for (const [left, right, dx] of columns)
    for (const [top, bottom, dy] of rows) {
      let score = dx + dy
      if (score >= best) continue
      for (const [x, y, w, h] of tiles) {
        const overlapX = Math.min(x + w, right) - Math.max(x, left)
        const overlapY = Math.min(y + h, bottom) - Math.max(y, top)
        if (overlapX <= 0 || overlapY <= 0) continue
        if (overlapX < w) score += w - overlapX < rem * 4 ? 4 : 1.25
        if (overlapY < h) score += h - overlapY < rem * 2 ? 3 : 1
        if (score >= best) break
      }
      if (score < best) {
        best = score
        rect = [left, top, right - left, bottom - top]
      }
    }
  return rect
}

function fixedMap(sheet) {
  let cell, anchor, opening
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  function locator(button, sections, [x, y, w, h]) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 ' + sheet.clientWidth + ' ' + sheet.clientHeight)
    svg.setAttribute('aria-hidden', 'true')
    for (const s of sections) {
      const r = document.createElementNS(svg.namespaceURI, 'rect')
      for (const [k, v] of Object.entries({ x: s.x, y: s.y, width: s.wd, height: s.ht }))
        r.setAttribute(k, v)
      svg.append(r)
    }
    const point = document.createElementNS(svg.namespaceURI, 'circle')
    point.setAttribute('cx', x + w / 2)
    point.setAttribute('cy', y + h / 2)
    point.setAttribute('r', Math.max(sheet.clientWidth / 16, sheet.clientHeight / 10))
    svg.append(point)
    button.querySelector('svg')?.remove()
    button.prepend(svg)
  }
  function place(next, sections, group, strip, rem) {
    const last = cell
    cell = next
    anchor?.remove()
    anchor = null
    opening?.cancel()
    opening = null
    for (const e of sheet.querySelectorAll('[data-covered]')) {
      e.removeAttribute('data-covered')
      e.tabIndex = 0
    }
    for (const e of sheet.querySelectorAll('.occluded')) e.classList.remove('occluded')
    if (!next) {
      if (last && !reduce.matches && !last.classList.contains('nil'))
        last.animate(
          [
            { boxShadow: 'inset 0 0 0 2px var(--name)', backgroundColor: 'var(--deep)' },
            { boxShadow: 'inset 0 0 0 .5px var(--edge)', backgroundColor: 'var(--tint)' },
          ],
          { duration: 650 },
        )
      return
    }
    const item = group.live.find((l) => l.el === cell)
    const range = [group.x + item.x, group.y + strip + item.y, item.wd, item.ht]
    const [x, y, w, h] = range
    const [left, top, width, height] = readingBox(
      sections,
      range,
      sheet.clientWidth,
      sheet.clientHeight,
      strip,
      rem,
    )
    const clip =
      'inset(' +
      [y - top, left + width - x - w, top + height - y - h, x - left].map((n) => n + 'px').join(' ') +
      ')'
    const c = cell.style
    for (const [k, v] of Object.entries({ left, top, width, height }))
      c.setProperty('--page-' + k, v + 'px')
    // Only duplicate the printed layers. The article and all interactive controls
    // remain mounted and keep their real focus, selection and scroll position.
    anchor = document.createElement('div')
    anchor.className = 'cell imprint read'
    anchor.setAttribute('aria-hidden', 'true')
    anchor.style.cssText = c.cssText
    anchor.dataset.s = cell.dataset.s
    for (const node of cell.querySelectorAll(':scope > :is(h3,.label,.fig,.meta,.claim)')) {
      anchor.append(node.cloneNode(true))
    }
    group.plot.append(anchor)
    const button = cell.querySelector('[data-act=out]')
    locator(button, sections, range)
    if (last !== cell && !reduce.matches && document.visibilityState === 'visible') {
      opening = cell.animate([{ clipPath: clip }, { clipPath: 'inset(0px)' }], {
        duration: 275,
        easing: 'cubic-bezier(.18,.68,.18,1)',
      })
    }
    // Avoid tab stops hidden under the page. Arrow navigation still uses the map.
    const page = cell.getBoundingClientRect()
    const crosses = (r) =>
      r.left < page.right && r.top < page.bottom && r.right > page.left && r.bottom > page.top
    for (const el of sheet.querySelectorAll(
      '.plot > .cell:not(.focus,.nil,.imprint),.head,.more:not([hidden])',
    )) {
      const bx = el.getBoundingClientRect()
      if (!crosses(bx)) continue
      // Keep every fully visible line in place. Never leave the tail of a
      // headline or an isolated number when its context is behind the page.
      if (bx.left < page.left || bx.top < page.top || bx.right > page.right || bx.bottom > page.bottom) {
        let cut = false
        for (const layer of el.children) {
          const r = layer.getBoundingClientRect()
          if (!r.width || !r.height) continue
          if (crosses(r)) cut = true
          if (cut) layer.classList.add('occluded')
        }
      }
      const covered =
        bx.left >= page.left && bx.top >= page.top && bx.right <= page.right && bx.bottom <= page.bottom
      if (
        covered ||
        [...el.querySelectorAll(':scope > :is(.label,h3,h2):not(.occluded)')].every(
          (e) => !e.offsetWidth,
        )
      ) {
        el.tabIndex = -1
        el.dataset.covered = ''
      }
    }
  }
  return { place, origin: () => anchor }
}

(() => {
  const $ = (s, r = document) => r.querySelector(s)
  const $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const root = document.documentElement, sheet = $('#sheet'), q = $('#q'), tip = $('#tip')
  const {t,word} = FAIX
  const resume = document.createElement('button')
  resume.type = 'button'
  resume.id = 'resume'
  resume.hidden = true
  resume.setAttribute('aria-keyshortcuts','V')
  $('#top').append(resume)
  let last, returning = false
  const BASE = [0, 1, 1.5, 2.4, 3.8, 6.4]
  const GAP = 6
  const state = { id: '', level: 0, sec: '', q: '' }
  const READ = 'faix.reader.read'
  const narrow = () => innerWidth < 720
  const maxLevel = () => 1


  let read = new Set()
  try { read = new Set(JSON.parse(localStorage.getItem(READ) || '[]')) } catch {}

  /* The ruler holds a copy of each text at the width its cell is about to get,
     so the layout can count whole lines before the cell has finished moving. */
  const ruler = document.createElement('div')
  ruler.id = 'ruler'
  ruler.setAttribute('aria-hidden', 'true')
  const atlas = fixedMap(sheet)
  const adjacent = document.createElement('nav')
  adjacent.id = 'adjacent'
  adjacent.setAttribute('aria-label',t('同栏目文章','More in this section'))
  sheet.after(adjacent)
  function neighbors(focus) {
    adjacent.replaceChildren()
    if (!focus || !narrow()) return
    const section = focus.closest('section')
    const order = $$('.cell:not(.dim)', section)
    const index = order.indexOf(focus)
    if (index < 0) return
    for (const dir of [-1,1]) {
      const other = order[index+dir]
      if (!other) continue
      const button = document.createElement('button')
      button.type = 'button'
      const arrow = document.createElement('b')
      arrow.textContent = dir < 0 ? '‹' : '›'
      arrow.setAttribute('aria-hidden','true')
      const text = document.createElement('span')
      text.textContent = $('.label',other).textContent
      button.setAttribute('aria-label',(dir < 0 ? t('上一篇 ','Previous ') : t('下一篇 ','Next '))+$('h3',other).textContent)
      button.dataset.direction = dir < 0 ? 'previous' : 'next'
      button.dataset.to = other.id
      button.append(...(dir < 0 ? [arrow,text] : [text,arrow]))
      button.onclick = () => lean(other.id)
      adjacent.append(button)
    }
  }
  const positions = new Map()
  function gauge(cls, src) {
    if (!src) return null
    const el = src.cloneNode(true)
    el.removeAttribute('id')
    el.className = cls
    ruler.append(el)
    return el
  }
  const S = $$('section', sheet).map(el => {
    const head = $('.head', el), plot = $('.plot', el)
    const more = document.createElement('button')
    more.type = 'button'
    more.className = 'more'
    more.hidden = true
    plot.append(more)
    head.tabIndex = 0
    head.setAttribute('role', 'button')
    return {
      el, head, plot, more, id: el.dataset.sec, count: $('.n', head), extra: { w: 0 },
      lead: gauge('lead', $('.lead', head)), tops: gauge('tops', $('.tops', head)),
      leaves: $$('.cell', plot).map(c => ({
        el: c, base: BASE[c.dataset.w], chars: FAIX.printLength(c.id),
        em: [...$('h3', c).textContent].reduce((n, ch) => n + (ch.charCodeAt(0) > 0x2e7f ? 1 : .6), 0),
        rl: gauge('label', $('.label', c)), rt: gauge('t', $('h3', c)), rc: gauge('claim', $('.claim', c)), rf: gauge('fig', $('.fig', c)),
      })),
    }
  })
  document.body.append(ruler)
  const leaves = S.flatMap(s => s.leaves.map(l => l.el))
  const searchable = new Map(leaves.map(el => [el, FAIX.fold(el.dataset.text)]))

  /* Layout. Sections and cells keep their order; weights decide the area.
     Each split cuts the longer side, so cells stay close to a readable shape. */
  function split(nodes) {
    if (nodes.length === 1) return nodes[0]
    const total = nodes.reduce((s, n) => s + n.w, 0)
    let acc = 0, k = 1, best = Infinity
    nodes.forEach((n, i) => {
      acc += n.w
      const d = Math.abs(total / 2 - acc)
      if (i < nodes.length - 1 && d < best) { best = d; k = i + 1 }
    })
    const a = split(nodes.slice(0, k)), b = split(nodes.slice(k))
    return { a, b, w: a.w + b.w }
  }
  function place(n, x, y, w, h, gap, wide) {
    n.x=x; n.y=y; n.wd=w; n.ht=h
    if (!n.a) return
    const f = n.a.w / (n.w || 1)
    if (w > h * wide) {
      const wa = Math.round((w - gap) * f)
      place(n.a, x, y, wa, h, gap, wide); place(n.b, x + wa + gap, y, w - gap - wa, h, gap, wide)
    } else {
      const ha = Math.round((h - gap) * f)
      place(n.a, x, y, w, ha, gap, wide); place(n.b, x, y + ha + gap, w, h - gap - ha, gap, wide)
    }
  }
  /* A cell is drawn only if its label fits whole, on one or two lines. */
  function fits(l, R, whole) {
    const iw = l.wd - R, ih = l.ht - .75 * R
    if (iw < 3.25 * R) return false
    /* On a phone the whole title must fit: a section can grow there, and the page scrolls. */
    if (whole) return iw >= 7 * R && Math.ceil(l.em / (Math.floor(iw / (.9375 * R)) - .5)) * 1.3125 * R <= ih
    const lines = Math.ceil(l.chars / Math.floor(iw / (.8125 * R)))
    return lines <= 2 && lines * 1.125 * R <= ih
  }
  function layout() {
    const current = state.id ? document.getElementById(state.id) : null
    sheet.classList.toggle('reading',!!current)
    neighbors(current)
    const R = parseFloat(getComputedStyle(root).fontSize)
    const W = sheet.clientWidth, H = sheet.clientHeight
    const nar = narrow(), closed = nar && !state.sec && !state.id && !state.q
    const strip = (nar ? 2 : 1.5) * R, gap = nar ? 4 : GAP
    const focus = current && nar ? current : null
    /* Weights. A weight of zero takes the cell off the sheet. */
    let boost = 1, floor = .03
    const wide = nar ? 2.2 : 1.6
    for (const s of S) { s.grow = 1; s.note = 1; for (const l of s.leaves) l.fold = false }
    /* The lightest cell still needs room for its label, so light weights are lifted to a least area.
       Sections set back by an open section are left small. */
    const room = W * H * .88, least = 26 * R * R
    function weigh() {
      let others = 0, lift = 0
      for (let turn = 0; turn < 3; turn++) {
        others = 0
        for (const s of S) for (const l of s.leaves) {
          let w = l.base
          if (l.el === focus || closed || (nar && focus)) w = 0
          else {
            if (state.q && l.el.classList.contains('dim')) w = 0
            if (state.sec && s.id !== state.sec) w *= nar ? 0 : .3
            else if (w) w = Math.max(w, lift)
            if (state.sec && s.id === state.sec) w *= 2.4 * boost

          }
          l.raw = w
          l.w = l.fold ? 0 : w
          others += l.w
        }
        lift = nar ? 0 : Math.min(2.4, least * others / room)
      }
      let total = 0
      for (const s of S) {
        s.live = s.leaves.filter(l => l.w > 0)
        for (const l of s.leaves) if (l.el === focus) {
          l.w = 1
          s.live.unshift(l)
          s.live.sort((a, b) => s.leaves.indexOf(a) - s.leaves.indexOf(b))
        }
        const folded = s.leaves.filter(l => l.fold)
        s.folded = folded.length
        s.extra.w = s.live.length && folded.length
          ? Math.min(...s.live.filter(l => l.el !== focus).map(l => l.w), Math.max(...folded.map(l => l.raw))) * s.note
          : 0
        s.sum = s.live.reduce((t, l) => t + l.w, 0) + s.extra.w
        total += s.sum
      }
      for (const s of S) s.w = Math.max(s.sum, total * floor, .001)
    }
    function compute() {
      if (!nar) place(split(S), 0, 0, W, H, gap, 1.4)
      else {
        let y = 0
        if (closed) {
          const room = H - gap * (S.length - 1), least = Math.min(5.5 * R, room / S.length)
          const all = S.reduce((t, s) => t + s.leaves.length, 0)
          for (const s of S) {
            s.x = 0; s.y = y; s.wd = W
            s.ht = Math.round(least + (room - least * S.length) * s.leaves.length / all)
            y += s.ht + gap
          }
        } else if (focus) {
          for (const s of S) { s.x = 0; s.y = 0; s.wd = W; s.ht = s.live.length ? H : 0 }
        } else {
          const room = H - (strip + gap) * S.length + gap, all = S.reduce((t, s) => t + s.sum, 0)
          for (const s of S) {
            s.x = 0; s.y = y; s.wd = W
            s.ht = strip + (all ? Math.round(room * s.grow * s.sum / all) : 0)
            y += s.ht + gap
          }
        }
      }
      for (const s of S) {
        const nodes = s.extra.w ? [...s.live, s.extra] : s.live
        if (nodes.length) place(split(nodes), 0, 0, s.wd, Math.max(0, s.ht - strip), 0, wide)
      }
    }
    const noted = s => s.extra.wd >= 5.25 * R && s.extra.ht >= 1.875 * R
    const tight = () => S.map(s => s.live.filter(l => l.el !== focus && !fits(l, R, nar)))
    for (let pass = 0; pass < 160; pass++) {
      weigh()
      compute()
      if (!nar && floor < .2 && S.some(s => s.wd < 6.5 * R || s.ht < strip)) { floor *= 1.4; continue }
      const t = tight()
      if (!t.some(x => x.length)) {
        /* The count of folded items needs room for its own line. */
        const thin = S.filter(s => s.extra.w && s.note < 3 && !noted(s))
        if (!thin.length) break
        for (const s of thin) s.note *= 1.25
        continue
      }
      /* A phone scrolls: a section grows until its cells fit. */
      if (nar) {
        let grown = false
        S.forEach((s, i) => { if (t[i].length && s.grow < 12) { s.grow *= 1.15; grown = true } })
        if (grown) continue
      }
      const open = S.findIndex(s => s.id === state.sec)
      if (open >= 0 && t[open].length && boost < 5) { boost *= 1.25; continue }
      const worst = t.flat().sort((a, b) => a.w - b.w)
      for (const l of worst.slice(0, pass > 150 ? worst.length : 1)) l.fold = true
    }
    /* Folding frees room. Bring back each folded cell that now fits, heaviest first. */
    const back = S.flatMap(s => s.leaves.filter(l => l.fold)).sort((a, b) => b.raw - a.raw)
    for (const l of back) {
      l.fold = false
      weigh()
      compute()
      if (tight().some(x => x.length)) l.fold = true
    }
    if (back.length) { weigh(); compute() }

    const owner = current && S.find(s=>s.el.contains(current))
    if (!nar && current) {
      let active = owner.live.find(l=>l.el===current)
      // A direct link may address a story folded into a section's count.
      if (!active) {
        active = owner.leaves.find(l=>l.el===current)
        const base = owner.extra.w ? owner.extra : owner.live.at(-1)
        if (base) {
          Object.assign(active, {x:base.x,y:base.y,wd:base.wd,ht:base.ht})
          if (base === owner.extra) owner.extra.w = 0
          else owner.live.pop()
        } else Object.assign(active,{x:0,y:0,wd:owner.wd,ht:Math.max(1,owner.ht-strip)})
        owner.live.push(active)
      }
    }

    /* Measure every text at its new width, then decide what each cell shows. */
    const LH = { label: 1.125 * R, t: 1.3125 * R, claim: 1.25 * R, meta: 1.125 * R }
    const px = n => n + 'px'
    for (const s of S) {
      if (closed) for (const g of [s.lead, s.tops]) g.style.width = px(s.wd - 1.5 * R)
      for (const l of s.live) {
        if (l.el === focus) continue
        for (const g of [l.rl, l.rt, l.rc, l.rf]) if (g) g.style.width = px(l.wd - R)
      }
    }
    sheet.classList.toggle('closed', closed)
    for (const s of S) {
      s.el.classList.toggle('owner', s === owner)
      const st = s.el.style
      st.left = px(s.x); st.top = px(s.y); st.width = px(s.wd); st.height = px(s.ht)
      s.el.classList.toggle('off', s.ht < 1)
      s.el.classList.toggle('open', s.id === state.sec && !current)
      if (closed) {
        const ih = s.ht - R - LH.claim
        const lead = Math.max(1, Math.min(Math.round(s.lead.offsetHeight / LH.t), Math.floor(ih / LH.t)))
        const tops = Math.min(Math.round(s.tops.offsetHeight / LH.claim), Math.floor((ih - lead * LH.t - .25 * R) / LH.claim))
        s.head.style.setProperty('--ll', lead)
        s.head.style.setProperty('--tl', Math.max(tops, 0))
        s.head.classList.toggle('brief', tops < 1)
      }
      const hits = s.leaves.filter(l => !l.el.classList.contains('dim')).length
      s.count.textContent = (state.q.trim() ? hits+' / ' : '') + s.leaves.length + t(' 条','')
      const more = s.extra.w > 0 && noted(s)
      s.more.hidden = !more
      if (more) {
        const m = s.more.style
        m.left = px(s.extra.x); m.top = px(s.extra.y); m.width = px(s.extra.wd); m.height = px(s.extra.ht)
        s.more.textContent = t('还有 '+s.folded+' 篇','+'+s.folded+' more')
      }
      for (const l of s.leaves) {
        const el = l.el, on = s.live.includes(l)
        el.classList.toggle('nil', !on)
        el.tabIndex = on ? 0 : -1
        if (el === current) { el.removeAttribute('role'); el.removeAttribute('aria-label') }
        else { el.setAttribute('role', 'button'); el.setAttribute('aria-label', $('h3', el).textContent) }
        if (!on) continue
        const c = el.style
        c.left = px(l.x); c.top = px(l.y); c.width = px(l.wd); c.height = px(l.ht)
        if (el === focus) { delete el.dataset.s; continue }
        const iw = l.wd - R, ih = l.ht - .75 * R, show = []
        const title = iw >= 7 * R && l.rt.offsetHeight <= ih
        let rest
        if (title) { show.push('t'); rest = ih - l.rt.offsetHeight }
        else {
          const n = Math.max(1, Math.min(2, Math.floor(ih / LH.label)))
          el.style.setProperty('--ll', n)
          show.push('l')
          rest = ih - Math.min(n * LH.label, l.rl.offsetHeight)
        }
        if (l.rc && iw >= 5.5 * R) {
          const need = Math.round(l.rc.offsetHeight / LH.claim), room = Math.floor((rest - .25 * R) / LH.claim)
          if (room >= 1 && (need <= room || room >= 2)) {
            const n = Math.min(need, room)
            el.style.setProperty('--cl', n)
            show.push('c')
            rest -= .25 * R + n * LH.claim
          }
        }
        if (title && l.rf && rest >= l.rf.offsetHeight + .625 * R) { show.push('f'); rest -= l.rf.offsetHeight + .625 * R }
        if (title && iw >= 10 * R && rest >= LH.meta + .5 * R && (!l.rc || show.includes('c'))) show.push('m')
        el.dataset.s = show.join(' ')
      }
    }
    if (current) syncControls(current)
    atlas.place(nar ? null : current,S,owner,strip,R)
  }

  /* State */
  function url() {
    const u = new URL(location.href)
    u.search = ''
    if (FAIX.en) u.searchParams.set('lang','en')
    if (state.q) u.searchParams.set('q', state.q)
    if (state.sec) u.searchParams.set('s', state.sec)
    u.hash = state.id ? state.id + (state.level > 1 ? '.' + state.level : '') : ''
    return u
  }
  function set(patch, push) {
    const had = state.id
    if ('q' in patch || 'sec' in patch) last = null
    if (had && push && patch.id === history.state?.parent) {
      history.back()
      return
    }
    if (had && patch.id !== had) {
      positions.set(had, document.getElementById(had).scrollTop)
    }
    if (patch.id && !had) history.replaceState({...history.state,sheetY:sheet.scrollTop,cell:patch.id}, '')
    /* On a phone an open section replaces the section list, so Back returns to the list. */
    const section = narrow() && patch.sec && !had && !state.sec && !state.q
    Object.assign(state, patch)
    if (!state.id) state.level = 0
    sheet.scrollTop = 0
    if (push) history.pushState({parent:had, depth: (history.state?.depth || 0) + 1 }, '', url())
    else if (section) history.pushState({section:true}, '', url())
    else history.replaceState(state.id ? history.state : history.state?.section ? {section:true} : null, '', url())
    render(had !== state.id)
  }
  function render(moved) {
    resume.hidden = !!state.id || !last || state.q !== last.q || state.sec !== last.sec
    if (!resume.hidden) {
      resume.textContent = t('继续阅读','Resume')
      resume.title = $('h3',document.getElementById(last.id)).textContent+' (V)'
      document.getElementById(last.id).classList.add('bookmark')
    } else $('.bookmark',sheet)?.classList.remove('bookmark')
    const needle = state.q.trim(), hit = FAIX.matcher(needle)
    let hits = 0
    for (const el of leaves) {
      const out = !hit(searchable.get(el))
      el.classList.toggle('dim', out)
      if (!out) hits++
      el.classList.toggle('read', read.has(el.id))
    }
    const focus = state.id ? document.getElementById(state.id) : null
    for (const el of leaves) {
      const on = el === focus
      el.classList.toggle('focus', on)
      for (const l of [1, 2, 3]) el.classList.toggle('l' + l, on && state.level === l)
      if (!on) { $(':scope>.ctl', el)?.remove(); el.scrollTop = 0 }
    }
    if (focus) {
      if (!read.has(focus.id)) {
        read.add(focus.id)
        try { localStorage.setItem(READ, JSON.stringify([...read])) } catch {}
      }
      let ctl = $(':scope>.ctl', focus)
      if (!ctl) {
        ctl = document.createElement('div')
        ctl.className = 'ctl'
        ctl.innerHTML = '<button type="button" data-act="out" aria-keyshortcuts="V"></button><strong></strong><button type="button" data-act="previous"></button><button type="button" data-act="in"></button>'
        $('strong',ctl).textContent = $('h2',focus.closest('section')).textContent
        focus.prepend(ctl)
      }
      focus.focus({ preventScroll: true })
    }
    $('#count').textContent = needle ? hits+t(' 篇匹配',' results') : leaves.filter(el => !read.has(el.id)).length+t(' 篇未读',' unread')
    if (q.value !== state.q) q.value = state.q
    layout()
    if (focus && moved) focus.scrollTop = positions.get(focus.id) || 0
  }
  const lean = id => set({id, level:1},true)
  function deeper() {
    if (state.id) location.href = '../#' + state.id
  }
  function back() {
    if (state.level > 1) return set({ level: state.level - 1 })
    if (state.id) return history.state?.depth ? history.back() : set({ id: '' })
    if (history.state?.section) return history.back()
    if (state.sec || state.q) set({ sec: '', q: '' })
  }

  function overview() {
    if (!state.id || returning) return
    last = {id:state.id,sec:state.sec,q:state.q}
    tip.hidden = true
    if (history.state?.depth) {
      returning = true
      history.go(-history.state.depth)
    } else {
      set({id:''})
      document.getElementById(last.id).focus({preventScroll:true})
    }
  }
  function toggle() {
    if (returning) return
    if (state.id) overview()
    else if (!resume.hidden && last) lean(last.id)
  }
  resume.onclick = toggle
  $('#top .views [aria-current]').addEventListener('click', ev => {
    if (!state.id || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return
    ev.preventDefault()
    overview()
  })
  $('#top').addEventListener('click',ev=>{
    if (state.id && ev.target.matches('#top,.views')) overview()
  })

  // Use the reader's live feature templates. There is one scroll surface per open cell.
  function syncControls(cell) {
    const ctl = $('.ctl',cell)
    const full = $('.full',cell)
    const action = $('[data-act=in]',ctl)
    const previous = document.getElementById(history.state?.parent || '')
    const out = $('[data-act=out]',ctl)
    out.textContent = t('返回版面','Back to map')
    out.title = out.textContent+' (V)'
    const prev = $('[data-act=previous]',ctl)
    prev.hidden = !previous
    prev.textContent = t('上一篇','Previous')
    if (previous) prev.title = $('h3',previous).textContent+' (Esc)'
    $('span',ctl)?.remove()
    if (full || (!narrow() && cell.dataset.s?.includes('l'))) {
      const label = document.createElement('span')
      label.textContent = $(full ? '.feature h4' : '.label',cell).textContent
      $('strong',ctl).after(label)
    }
    action.textContent = full ? t('收起全文','Collapse') : t('阅读模式','Reader view')
    action.title = full ? action.textContent : t('用阅读模式打开','Open in reader view') + ' (Enter)'
  }

  function article(link) {
    const slug = link.pathname.split('/').filter(Boolean).pop()
    const template = document.getElementById('full-' + slug)
    if (!template) return false
    const cell = link.closest('.cell')
    const node = template.content.firstElementChild.cloneNode(true)
    const fold = document.createElement('button')
    fold.type = 'button'
    fold.className = 'fold'
    fold.textContent = t('收起全文','Collapse')
    fold.onclick = () => {
      node.replaceWith(link)
      fold.remove()
      syncControls(cell)
      link.focus({ preventScroll:true })
      cell.scrollTop += link.getBoundingClientRect().top - cell.getBoundingClientRect().top - cell.clientHeight / 2
    }
    link.replaceWith(node)
    node.after(fold)
    FEATURES[slug](node)
    syncControls(cell)
    node.tabIndex = -1
    node.focus({preventScroll:true})
    const header = $('.ctl', cell)
    const y = node.getBoundingClientRect().top - cell.getBoundingClientRect().top
    cell.scrollTop += y - header.offsetHeight - 16
    return true
  }

  /* Events */
  sheet.addEventListener('click', ev => {
    const el = ev.target.closest('.cell')
    // This click belongs to the open story. Do not pass it to the story below.
    if (state.id && !el?.classList.contains('focus') && ev.detail) {
      ev.preventDefault()
      if (getSelection().isCollapsed) overview()
      return
    }
    if (!el) {
      /* A section name, the count of folded items, or an empty part of a section opens that section. */
      const sec = ev.target.closest('section')?.dataset.sec
      if (!sec) return
      tip.hidden = true
      const name = ev.target.closest('.head')
      const shut = name && !state.id && state.sec === sec
      if (shut && history.state?.section) return history.back()
      return set({ id: '', sec: shut ? '' : sec })
    }
    if (el.classList.contains('focus')) {
      const act = ev.target.closest('.ctl button')?.dataset.act
      if (act === 'in') return $('.fold',el) ? $('.fold',el).click() : deeper()
      if (act === 'out') return overview()
      if (act === 'previous') return back()
      const reference = ev.target.closest('.full a[href^="#"]')
      if (reference && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey) {
        const target = document.getElementById(reference.hash.slice(1))
        if (target?.matches('.cell')) {
          ev.preventDefault()
          set({id:target.id,level:1},true)
          const link = $('.feature .open',target)
          if (link) article(link)
          return
        }
      }
      const open = ev.target.closest('.feature .open')
      if (open && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey && article(open)) ev.preventDefault()
      return
    }
    tip.hidden = true
    if (getSelection().isCollapsed) lean(el.id)
  })

  function move(dx, dy) {
    const from = (state.id && document.getElementById(state.id)) || document.activeElement.closest?.('.cell') || leaves[0]
    const a = (atlas.origin() || from).getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2
    let best = null, cost = Infinity
    for (const el of leaves) {
      if (el === from || el.classList.contains('nil')) continue
      const b = el.getBoundingClientRect(), x = b.left + b.width / 2 - ax, y = b.top + b.height / 2 - ay
      const along = x * dx + y * dy, across = Math.abs(x * dy) + Math.abs(y * dx)
      if (along <= 4) continue
      const c = along + across * 2.5
      if (c < cost) { cost = c; best = el }
    }
    if (!best) return
    if (state.id) lean(best.id)
    else best.focus()
  }
  addEventListener('keydown', ev => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return
    const typing = ev.target.matches('input,textarea,select')
    if (ev.code === 'KeyV' && !typing && !ev.shiftKey && !ev.target.isContentEditable && !ev.isComposing) {
      if (!ev.repeat) toggle()
      return
    }
    if (ev.key === 'Escape') {
      if (ev.target.closest('.full') && typing) { ev.target.blur(); return }
      if (typing) { ev.target.blur(); if (ev.target === q && state.q) set({ q: '' }) }
      else if (state.id && !history.state?.parent) overview()
      else back()
      return
    }
    if (typing || ev.defaultPrevented || ev.target.closest('.full,button,a,summary')) return
    if (ev.key==='g') { location.href='../#graph'; return }
    if (ev.key==='j'||ev.key==='k') {
      const sequence=leaves.filter(el=>!el.classList.contains('dim') && (!state.sec || el.closest('section').dataset.sec===state.sec))
      const at=sequence.findIndex(el=>el.id===state.id)
      const target=sequence[at+(ev.key==='j'?1:-1)]
      if(target) lean(target.id)
      return
    }
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]
    if (step && !(state.level > 1 && step[0] === 0)) { ev.preventDefault(); return move(...step) }
    if (ev.key === '/') { ev.preventDefault(); q.focus(); q.select() }
    else if (ev.key === 'Enter' || ev.key === ' ') {
      const el = document.activeElement.closest?.('.cell,.head')
      if (!el) return
      ev.preventDefault()
      if (el.classList.contains('focus')) deeper()
      else el.click()
    }
  })
  q.addEventListener('input', () => set({ q: q.value, id: '' }))
  $('#find').addEventListener('submit', ev => ev.preventDefault())

  sheet.addEventListener('pointermove', ev => {
    const el = ev.target.closest('.cell')
    if (state.id || !el || el.classList.contains('focus') || ev.pointerType !== 'mouse' || (el.dataset.s || '').startsWith('t')) { tip.hidden = true; return }
    tip.textContent = $('h3', el).textContent
    tip.hidden = false
    tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, ev.clientX + 14)) + 'px'
    tip.style.top = Math.min(innerHeight - tip.offsetHeight - 8, ev.clientY + 18) + 'px'
  })
  sheet.addEventListener('pointerleave', () => { tip.hidden = true })

  function load() {
    if (state.id) positions.set(state.id,document.getElementById(state.id).scrollTop)
    const p = new URLSearchParams(location.search)
    const [id, level] = decodeURIComponent(location.hash.slice(1)).split('.')
    const el = id && document.getElementById(id)
    const ok = el && leaves.includes(el)
    if (state.id && !ok && history.state?.cell) {
      last = {id:state.id,sec:state.sec,q:state.q}
    }
    Object.assign(state, {
      q: p.get('q') || '',
      sec: S.some(x => x.id === p.get('s')) ? p.get('s') : '',
      id: ok ? id : '',
      level: ok ? Math.min(Math.max(+level || 1, 1), maxLevel(el)) : 0,
    })
    if (returning) {
      returning = false
      if (ok) { state.id=''; state.level=0; history.replaceState(null,'',url()) }
    }
    const instant = (ok && positions.has(id)) || (!ok && narrow())
    if (instant) root.classList.remove('ready')
    render(true)
    if (!state.id && history.state?.cell) {
      sheet.scrollTop = history.state.sheetY || 0
      document.getElementById(history.state.cell)?.focus({preventScroll:true})
    }
    if (instant) requestAnimationFrame(()=>root.classList.add('ready'))
  }
  addEventListener('popstate', load)
  let timer
  addEventListener('resize', () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      root.classList.remove('ready')
      layout()
      requestAnimationFrame(() => root.classList.add('ready'))
    }, 80)
  })

  document.addEventListener('faix-language',()=>{
    for (const s of S) for (const l of s.leaves) {
      l.em = [...$('h3',l.el).textContent].reduce((n,ch)=>n+(ch.charCodeAt(0)>0x2e7f?1:.6),0)
    }
    if ($('.focus .ctl strong')) $('.focus .ctl strong').textContent=$('h2',$('.focus').closest('section')).textContent
    for (const btn of $$('.feature .fold')) btn.textContent=t('收起全文','Collapse')
    adjacent.setAttribute('aria-label',t('同栏目文章','More in this section'))
    render(false)
  })
  load()
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('ready')))
})()

;
// Also used on standalone articles, which have no issue, search or locale script.
;(() => {
  const views = document.querySelector('.mast .views')
  const host = views || document.getElementById('theme')
  if (!host || document.getElementById('appearance')) return
  const t = views && typeof FAIX !== 'undefined' ? FAIX.t : (zh) => zh
  const button = document.createElement('button')
  button.id = 'appearance'
  button.type = 'button'
  button.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.65"/><path d="M12 3.4a8.6 8.6 0 0 0 0 17.2Z" fill="currentColor"/></svg>'
  host.append(button)
  host.hidden = false
  const panel = document.createElement('div')
  panel.id = 'appearance-menu'
  panel.setAttribute('role', 'dialog')
  panel.popover = 'auto'
  const outside = document.createElement('div')
  outside.id = 'palette-outside'
  outside.setAttribute('aria-hidden', 'true')
  outside.hidden = true
  document.body.append(outside, panel)
  button.setAttribute('aria-haspopup', 'dialog')
  button.setAttribute('aria-controls', panel.id)
  button.setAttribute('aria-expanded', 'false')
  button.popoverTargetElement = panel
  const names = {
    system: ['自动', 'System'],
    light: ['白纸', 'White'],
    paper: ['米色', 'Ivory'],
    sage: ['松绿', 'Sage'],
    dusk: ['靛蓝', 'Dusk'],
    dark: ['深灰', 'Dark'],
    custom: ['自定义', 'Custom'],
  }
  const fields = [
    ['背景', 'Paper'],
    ['正文', 'Text'],
    ['强调色', 'Accent'],
  ]
  const swatches = document.createElement('div')
  swatches.className = 'swatches'
  panel.append(swatches)
  const choices = {}
  for (const id of Object.keys(names)) {
    const b = document.createElement('button')
    b.type = 'button'
    b.dataset.palette = id
    b.innerHTML = '<span aria-hidden="true">Aa<i></i></span><b></b>'
    b.onclick = () => Palette.set(id)
    if (id === 'custom') {
      b.replaceChildren(document.createElement('b'))
      panel.append(b)
    } else swatches.append(b)
    choices[id] = b
  }
  // Editing one channel of a preset starts from the visible paper, not an unrelated default.
  function editable() {
    if (Palette.state.choice === 'custom') return Palette.state.custom.slice()
    const { bg, ink, accent } = Palette.colors(Palette.state.choice)
    return [bg, ink, accent]
  }
  const colors = fields.map((_, i) => {
    const row = document.createElement('div')
    row.className = 'tone'
    row.innerHTML =
      '<label><input type="color"><span></span></label><input type="text" autocomplete="off" spellcheck="false" maxlength="7">'
    const [picker, hex] = row.querySelectorAll('input')
    panel.append(row)
    function change(value) {
      const next = editable()
      next[i] = value
      Palette.set('custom', next)
    }
    picker.oninput = () => change(picker.value)
    hex.oninput = () => {
      const v = hex.value.startsWith('#') ? hex.value : '#' + hex.value
      if (Palette.valid(v)) change(v)
      hex.setAttribute('aria-invalid', String(!Palette.valid(v)))
    }
    hex.onblur = () => {
      hex.removeAttribute('aria-invalid')
      hex.value = editable()[i]
    }
    hex.onfocus = () => hex.select()
    hex.onkeydown = (e) => {
      if (e.key === 'Enter') hex.blur()
    }
    return { picker, hex, label: row.querySelector('span') }
  })
  function paint() {
    for (const [id, b] of Object.entries(choices)) {
      const c = Palette.colors(id)
      b.style.setProperty('--sample-bg', c.bg)
      b.style.setProperty('--sample-ink', c.ink)
      b.style.setProperty('--sample-accent', c.accent)
      b.setAttribute('aria-pressed', String(id === Palette.state.choice))
    }
    const current = editable()
    colors.forEach(({ picker, hex }, i) => {
      const color = current[i]
      if (picker.value !== color) picker.value = color
      if (document.activeElement !== hex) hex.value = color
    })
  }
  function labels() {
    const name = t('阅读配色', 'Reading colors')
    button.title = name
    for (const el of [button, panel]) el.setAttribute('aria-label', name)
    for (const [id, b] of Object.entries(choices))
      b.querySelector('b').textContent = t(...names[id])
    colors.forEach(({ picker, hex, label }, i) => {
      label.textContent = t(...fields[i])
      picker.setAttribute('aria-label', label.textContent)
      hex.setAttribute('aria-label', label.textContent + ' HEX')
    })
  }
  function place() {
    const rect = button.getBoundingClientRect()
    const width = document.documentElement.clientWidth
    const right = Math.max(10, width - rect.right)
    panel.style.right = Math.min(right, Math.max(10, width - panel.offsetWidth - 10)) + 'px'
    if (!views) {
      const top = Math.max(0, Math.min(rect.bottom + 6, innerHeight * 0.4))
      panel.style.setProperty('--panel-top', top + 'px')
      outside.style.top = top + 'px'
    }
  }
  panel.addEventListener('beforetoggle', (e) => {
    const on = e.newState === 'open'
    outside.hidden = !on
    button.setAttribute('aria-expanded', String(on))
    if (on) {
      place()
      requestAnimationFrame(() => {
        if (panel.matches(':popover-open')) place()
      })
    }
  })
  addEventListener('resize', () => {
    if (panel.matches(':popover-open')) place()
  })
  document.addEventListener('faix-palette', paint)
  document.addEventListener('faix-language', labels)
  paint()
  labels()
  function openTheme() {
    if (location.hash === '#theme' && !panel.matches(':popover-open')) panel.showPopover()
  }
  addEventListener('hashchange', openTheme)
  openTheme()

  addEventListener(
    'keydown',
    (e) => {
      if (panel.matches(':popover-open')) {
        e.stopImmediatePropagation()
        if (e.key === 'Escape') {
          e.preventDefault()
          panel.hidePopover()
          button.focus({ preventScroll: true })
        }
      }
    },
    true,
  )
})()

;
;(() => {
  const $ = (s) => document.querySelector(s)
  const { t } = FAIX
  const root = document.documentElement
  const mast = $('.mast'),
    views = $('.mast .views'),
    input = $('.mast #q'),
    form = $('.mast #find')
  const dismiss = $('#dismissSearch')
  const filters = $('#filters')
  // Keep each older edition's own index and return state behind the same search field.
  if (filters) {
    const local = filters.querySelector('input')
    const toggle = $('#toggle')
    const sync = () => {
      input.value = local.value
    }
    local.hidden = true
    local.addEventListener('input', sync)
    const labelToggle = () => {
      toggle.textContent = t('筛选', 'Filters')
    }
    document.addEventListener('faix-language', labelToggle)
    labelToggle()
    input.addEventListener('input', () => {
      filters.hidden = false
      toggle.setAttribute('aria-expanded', 'true')
      local.value = input.value
      local.dispatchEvent(new Event('input', { bubbles: true }))
      window.scrollTo(0, 0)
    })
    form.addEventListener('submit', (e) => {
      e.preventDefault()
      input.blur()
    })
    for (const event of ['pageshow', 'hashchange']) addEventListener(event, sync)
    filters.addEventListener('reset', () => queueMicrotask(sync))
    filters.querySelector('#reset')?.addEventListener('click', sync)
    toggle.addEventListener('click', sync)
    sync()
  }
  const narrow = matchMedia('(max-width: 45rem)')
  function labels() {
    dismiss.setAttribute('aria-label', t('清除搜索', 'Clear search'))
    const terms = [
      ['首页', 'Home'],
      ['总览', 'Map'],
      ['主题图', 'Topics'],
    ]
    views.querySelectorAll('a').forEach((a, i) => (a.textContent = t(...terms[i])))
    input.placeholder = t('搜索本期', 'Search')
    input.setAttribute('aria-label', input.placeholder)
    const resume = $('#resume')
    if (resume) resume.setAttribute('aria-label', t('继续阅读', 'Resume reading'))
  }
  document.addEventListener('faix-language', labels)
  labels()

  function expand() {
    if (narrow.matches) {
      mast.classList.add('searching')
      dismiss.hidden = false
    }
  }
  function shrink() {
    mast.classList.remove('searching')
    dismiss.hidden = true
  }
  input.addEventListener('focus', expand)
  form.addEventListener('focusout', (e) => {
    if (!form.contains(e.relatedTarget)) shrink()
  })
  dismiss.onpointerdown = (e) => e.preventDefault()
  function clearSearch() {
    if (input.value) {
      input.value = ''
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    input.blur()
    shrink()
  }
  dismiss.onclick = clearSearch
  narrow.addEventListener('change', () =>
    narrow.matches && document.activeElement === input ? expand() : shrink(),
  )
  if (root.dataset.surface !== 'archive') {
    form.addEventListener('submit', () => {
      input.blur()
      shrink()
    })
  }
  addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.defaultPrevented) return
      if (e.key === 'Escape' && form.contains(e.target)) {
        e.stopImmediatePropagation()
        e.preventDefault()
        clearSearch()
      } else if (e.key === '/' && !e.target.closest('input,textarea,select,[contenteditable]')) {
        e.preventDefault()
        e.stopImmediatePropagation()
        input.focus({ preventScroll: true })
        input.select()
      }
    },
    true,
  )
})()
