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
// The static index is the authority for topic membership in both languages.
function createTopicMap(atlas, open) {
  const { t } = FAIX
  const $ = (s, r = document) => r.querySelector(s)
  const all = (s, r = document) => [...r.querySelectorAll(s)]
  const el = (tag, cl, text) => {
    const node = document.createElement(tag)
    if (cl) node.className = cl
    if (text) node.textContent = text
    return node
  }
  const reader = $('#reader'),
    track = all('#track a')
  const rows = all('#list article').map((row, i) => ({
    row,
    id: row.id,
    no: i + 1,
    tags: [],
    tick: track[i],
  }))
  const byId = new Map(rows.map((r) => [r.id, r]))
  const index = all('#concepts section', atlas).map((section) => {
    const item = {
      id: section.id,
      heading: $('h3', section),
      stories: all('li a', section)
        .map((a) => byId.get(a.hash.slice(1)))
        .sort((a, b) => a.no - b.no),
    }
    for (const r of item.stories) r.tags.push(item)
    return item
  })
  const topics = new Map(index.map((o) => [o.id, o]))
  // Clock positions stay fixed when changing language, selection or read state.
  const sides = [
    '视频与图像 音频 开源 代码 提示 工具 智能体 记忆 摘要 上下文 缓存 token 费用 OpenAI Anthropic Claude DeepSeek Qwen 本地运行 分词',
    '复现 评审 随机 对照 准确率 泄漏 探针 检查点 预训练 微调 梯度 损失 权重 稀疏 注意力 量化 内存 解码 延迟',
  ].map((line) => line.split(' ').map((key) => topics.get('c-' + key)))
  const plot = el('div', 'orbit'),
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('aria-hidden', 'true')
  const panel = el('div', 'reading-set'),
    head = el('header'),
    list = el('div', 'stories')
  const layout = el('div', 'topic-layout')
  panel.append(head, list)
  layout.append(plot, panel)
  atlas.append(layout)
  let active,
    preview,
    entries = [],
    paths = [],
    frame,
    route,
    geometry
  const names = (o) => o.heading.firstChild.textContent
  const link = (o, cl) => {
    const a = el('a', cl, names(o))
    a.href = '#' + o.id
    a.dataset.topic = o.id
    return a
  }
  function line(d, cl, parent = svg) {
    const path = document.createElementNS(svg.namespaceURI, 'path')
    path.setAttribute('d', d)
    path.setAttribute('class', cl)
    parent.append(path)
    return path
  }
  function members(o) {
    return o.stories.filter((r) => !r.row.hidden)
  }
  const shares = (o, r) => r.tags.includes(o)
  function mark(target) {
    preview = target
    const topic = target?.stories ? target : active
    const story = target?.row ? target : null
    const shared = target?.stories ? members(active).filter((r) => shares(topic, r)) : []
    const focus = story ? [story] : shared.length ? shared : members(topic)
    const tags = new Set(focus.flatMap((r) => r.tags))
    const linked = new Set(focus)
    for (const o of index) {
      o.label?.classList.toggle('related', tags.has(o))
      o.label?.classList.toggle('inspect', o === target)
      o.ticks?.classList.toggle('related', tags.has(o))
    }
    for (const edge of paths) {
      const hot =
        linked.has(edge.row) &&
        (story || (edge.ends.includes(topic) && (!shared.length || edge.ends.includes(active))))
      edge.node.classList.toggle('lit', hot)
    }
    for (const row of rows) {
      row.tick.classList.toggle('topic-hit', linked.has(row))
    }
    for (const { a, r } of entries)
      a.classList.toggle('common', !!target && target !== active && linked.has(r))
    plot.classList.toggle('single', !!story)
  }
  function exitPreview() {
    mark(null)
  }
  function trace(node, item) {
    node.addEventListener('pointerenter', (ev) => {
      if (ev.pointerType === 'mouse') mark(item)
    })
    node.addEventListener('pointerleave', exitPreview)
    node.addEventListener('focus', () => mark(item))
    node.addEventListener('blur', exitPreview)
  }
  function drawWheel(w, h, unit) {
    const en = FAIX.en
    const cx = w / 2,
      cy = h / 2
    const R = Math.min(cy - 5.3 * unit, cx - (en ? 8.7 : 7.4) * unit, 21 * unit)
    const nodes = [],
      links = []
    for (const [side, group] of sides.entries()) {
      const dir = side ? 1 : -1
      const step = Math.PI / group.length
      const spacing = Math.min(1.68 * unit, (h - 3 * unit) / group.length)
      const labelY = []
      const mid = (group.length - 1) / 2
      for (const direction of [-1, 1]) {
        let last = group.length % 2 ? -spacing : -spacing / 2
        for (
          let i = direction === 1 ? Math.ceil(mid) : Math.floor(mid);
          i >= 0 && i < group.length;
          i += direction
        ) {
          const edge = cy - 1.6 * unit - (mid - Math.abs(i - mid)) * spacing
          last = Math.min(
            edge,
            Math.max(last + spacing, Math.abs(Math.sin((i - mid) * step)) * (R + unit)),
          )
          labelY[i] = cy + direction * last
        }
      }
      group.forEach((o, i) => {
        const angle = (i - mid) * step
        const xy = (d, a = angle) => [cx + dir * d * Math.cos(a), cy + d * Math.sin(a)]
        const visible = members(o)
        const label = visible.length
          ? link(o, 'topic-name')
          : el('span', 'topic-name absent', names(o))
        label.classList.add(side ? 'east' : 'west')
        label.style.left = xy(R + 1.18 * unit)[0] + 'px'
        label.style.top = labelY[i] + 'px'
        label.setAttribute('aria-label', names(o) + ' · ' + visible.length)
        if (visible.length) trace(label, o)
        o.label = label
        nodes.push(label)
        const span = step * 0.78
        const delta = span / o.stories.length
        let d = '',
          long = '',
          faint = ''
        o.ends = new Map()
        o.stories.forEach((r, k) => {
          const a = angle - span / 2 + (k + 0.5) * delta
          if (r.row.hidden) faint += 'M' + xy(R - 0.65 * unit, a) + 'L' + xy(R, a)
          else {
            d += 'M' + xy(R - 0.65 * unit, a) + 'L' + xy(R, a)
            long += 'M' + xy(R - 1.02 * unit, a) + 'L' + xy(R, a)
            o.ends.set(r, [xy(R - 1.3 * unit, a), xy(R * 0.45, a)])
          }
        })
        o.lengths = [d, long]
        o.ticks = line(d, 'ticks')
        o.ticks.style.strokeWidth = Math.min(delta * R * 0.64, unit * 0.24)
        if (faint) line(faint, 'faint').style.strokeWidth = o.ticks.style.strokeWidth
        if (visible.length) {
          const hit = document.createElementNS(svg.namespaceURI, 'a')
          hit.setAttribute('href', '#' + o.id)
          hit.setAttribute('tabindex', '-1')
          trace(hit, o)
          const arc =
            'M' +
            xy(R - 6, angle - step * 0.48) +
            'A' +
            [R - 6, R - 6, 0, 0, side, ...xy(R - 6, angle + step * 0.48)]
          line(arc, 'arc-hit', hit)
          svg.append(hit)
        }
        if (Math.abs(labelY[i] - xy(R)[1]) > unit) {
          const x = xy(R + unit * 0.5)[0]
          line('M' + xy(R + 4) + 'L' + [x, labelY[i]], 'leader')
        }
      })
    }
    for (const row of rows) {
      if (row.row.hidden) continue
      row.tags.forEach((a, i) => {
        for (const b of row.tags.slice(i + 1)) {
          const [start, c1] = a.ends.get(row),
            [end, c2] = b.ends.get(row)
          const d = 'M' + start + 'C' + c1 + ' ' + c2 + ' ' + end
          links.push({ d, row, ends: [a, b] })
        }
      })
    }
    for (const { d, row, ends } of links) paths.push({ row, ends, node: line(d, 'strand') })
    plot.append(...nodes)
  }
  function drawMobile(w, h, unit) {
    const stories = members(active)
    const near = index
      .filter((o) => o !== active)
      .map((o) => ({ o, items: stories.filter((r) => shares(o, r)) }))
      .filter((x) => x.items.length)
      .sort((a, b) => b.items.length - a.items.length)
      .slice(0, 6)
    const end = w * 0.57
    const sources = stories.filter((r) => near.some((n) => n.items.includes(r)))
    const starts = sources.map((r, i) => {
      const y =
        h * 0.5 +
        (i - (sources.length - 1) / 2) * Math.min((h * 0.78) / sources.length, unit * 0.81)
      line('M2,' + y + 'h' + unit * 0.74, 'source-tick')
      return y
    })
    near.forEach(({ o, items }, i) => {
      const y = (h * (i + 0.5)) / near.length
      const a = link(o, 'branch')
      a.style.top = y + 'px'
      a.append(el('small', '', String(items.length)))
      o.label = a
      plot.append(a)
      trace(a, o)
      items.forEach((r, j) => {
        const from = starts[sources.indexOf(r)]
        const to = y + (j - (items.length - 1) / 2) * 4
        const d =
          'M' +
          [unit * 1.25, from] +
          'C' +
          [w * 0.31, from] +
          ' ' +
          [w * 0.27, to] +
          ' ' +
          [end, to]
        paths.push({ row: r, ends: [active, o], node: line(d, 'strand') })
      })
    })
  }
  function draw() {
    const w = plot.clientWidth,
      h = plot.clientHeight
    if (!w || !h || !active) return
    const unit = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const wheel = getComputedStyle(layout).display === 'grid'
    const key = [w, h, unit, FAIX.en, rows.map((r) => Number(r.row.hidden)).join('')].join('/')
    if (!wheel || geometry !== key) {
      geometry = wheel ? key : null
      svg.replaceChildren()
      plot.replaceChildren(svg)
      paths = []
      for (const o of index) {
        o.label = null
        o.ticks = null
      }
      if (wheel) drawWheel(w, h, unit)
      else drawMobile(w, h, unit)
    }
    if (wheel)
      for (const o of index) {
        if (o === active) o.label.setAttribute('aria-current', 'true')
        else o.label.removeAttribute('aria-current')
        o.ticks.classList.toggle('selected', o === active)
        o.ticks.setAttribute('d', o.lengths[Number(o === active)])
      }
    mark(preview)
  }
  function schedule() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(draw)
  }
  new ResizeObserver(schedule).observe(plot)
  function enter(id, languageChange = false) {
    const pickerFocused = document.activeElement?.matches('.topic-pick')
    const previousTop = list.scrollTop
    route = id
    active = topics.get(id) || index.find((o) => members(o).length) || index[0]
    preview = null
    const stories = members(active)
    const title = el('h2', '', names(active))
    const count = el(
      'span',
      'amount',
      stories.length + t(' 篇', stories.length === 1 ? ' story' : ' stories'),
    )
    const pick = el('select', 'topic-pick')
    pick.setAttribute('aria-label', t('选择主题', 'Select topic'))
    for (const o of index) {
      const size = members(o).length
      const option = new Option(names(o) + ' · ' + size, o.id, false, o === active)
      option.disabled = !size
      pick.add(option)
    }
    pick.onchange = () => open(pick.value)
    const switcher = el('label', 'topic-switch')
    switcher.append(title, pick)
    head.replaceChildren(switcher, count)
    if (pickerFocused) pick.focus({ preventScroll: true })
    $('#pos').textContent = index.filter((o) => members(o).length).length + t(' 个主题', ' topics')
    $('#next').disabled = !stories.length
    entries = stories.map((r) => {
      const a = el('a', 'story-link')
      a.href = '#' + r.id
      if (r.row.classList.contains('read')) a.classList.add('seen')
      const text = el('span', 'story-title', $('h3', r.row).textContent)
      const info = el('span', 'story-info')
      const details = [
        $('.by', r.row)?.textContent,
        ...r.tags.filter((o) => o !== active).map(names),
      ]
      info.textContent = [...new Set(details.filter(Boolean))].join('  ·  ')
      a.append(el('span', 'number', String(r.no).padStart(2, '0')), text, info)
      trace(a, r)
      return { a, r }
    })
    list.replaceChildren(...entries.map((e) => e.a))
    if (!stories.length)
      list.append(el('p', 'empty-topic', t('当前筛选下没有相关文章', 'No matching stories')))
    plot.hidden = false
    const near = stories.flatMap((r) => r.tags.filter((o) => o !== active))
    plot.style.setProperty('--branches', Math.min(new Set(near).size, 6))
    plot.classList.toggle('isolated', !near.length)
    schedule()
    const saved = history.state?.topicScroll
    requestAnimationFrame(() => {
      if (languageChange) {
        list.scrollTop = previousTop
        return
      }
      if (saved?.id === id) {
        list.scrollTop = saved.list
        reader.scrollTop = saved.reader
      } else list.scrollTop = 0
    })
  }
  function save() {
    history.replaceState(
      {
        ...history.state,
        topicScroll: { id: route, list: list.scrollTop, reader: reader.scrollTop },
      },
      '',
    )
  }
  function step(d) {
    if (d > 0 && entries.length) open(entries[0].r.id)
  }
  return { enter, save, step, has: (id) => id === 'graph' || topics.has(id) }
}

;
(() => {
  const $ = (s, r = document) => r.querySelector(s)
  const $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const {t,word} = FAIX
  const root = document.documentElement
  const reader = $('#reader'), stage = $('#stage'), doc = $('#doc'), rail = $('#rail'), notes = $('#notes')
  const q = $('#q'), track = $('#track'), tip = $('#tip')
  const atlas = $('#atlas')
  const topics = createTopicMap(atlas, open)
  const rows = $$('#list article')
  const searchable = new Map(rows.map(r => [r, FAIX.fold(r.dataset.text)]))
  const ticks = new Map($$('a', track).map(a => [a.hash.slice(1), a]))
  const state = { q: '', sec: '', src: new Set(), own: false, id: '' }
  const READ = 'faix.reader.read'
  const reading = () => root.classList.contains('reading')
  /* The story covers the list, so the list leaves the tab order while it is open. */
  function setReading(on) {
    root.classList.toggle('reading', on)
    $('#list').inert = on
  }
  const isView = id => id === 'graph' || id.startsWith('c-')
  let read = new Set()
  try { read = new Set(JSON.parse(localStorage.getItem(READ) || '[]')) } catch {}
  function paintRead(id) {
    for (const r of id ? [document.getElementById(id)] : rows) {
      r.classList.toggle('read', read.has(r.id))
      ticks.get(r.id).classList.toggle('read', read.has(r.id))
    }
  }
  function markRead(id) {
    if (read.has(id)) return
    read.add(id)
    try { localStorage.setItem(READ, JSON.stringify([...read])) } catch {}
    paintRead(id)
  }

  const visible = () => rows.filter(r => !r.hidden)

  function url() {
    const u = new URL(location.href)
    u.search = ''
    if (FAIX.en) u.searchParams.set('lang','en')
    if (state.q) u.searchParams.set('q', state.q)
    if (state.sec) u.searchParams.set('s', state.sec)
    if (state.src.size) u.searchParams.set('src', [...state.src].join(','))
    if (state.own) u.searchParams.set('own', '1')
    u.hash = reading() ? state.id : ''
    return u
  }
  const save = () => history.replaceState(history.state, '', url())

  // Keep the guide in the paper index, outside the issue's 75 navigation ticks.
  const airr = $('#airr')
  const paperText = FAIX.fold(airr.dataset.text + ' faix 原创 论文解读 ai 编程 订单排序 高价优先 低价优先 数学证明 coding')
  function filter() {
    const needle = state.q.trim(), hit = FAIX.matcher(needle)
    for (const r of rows) {
      r.hidden = !(
        (!state.sec || r.dataset.sec === state.sec) &&
        (!state.src.size || state.src.has(r.dataset.src)) &&
        (!state.own || $('.feature', r)) &&
        hit(searchable.get(r))
      )
      ticks.get(r.id).classList.toggle('off', r.hidden)
    }
    const filteredList = rows.some(r => r.hidden)
    $('#list').classList.toggle('filtered', filteredList)
    const paperHit = needle && (!state.src.size || state.src.has('论文')) &&
      (!state.sec || state.sec === 'code') && hit(paperText)
    airr.hidden = !!needle && !paperHit
    if (paperHit) $('#head').after(airr)
    else if (airr.parentElement !== $('#papers')) $('#papers span').after(airr)
    for (const g of $$('.group')) {
      const n = $$('article:not([hidden])', g).length, items = $('.items', g)
      g.hidden = !n
      items.style.setProperty('--r3', Math.ceil(n / 3) || 1)
      items.style.setProperty('--r2', Math.ceil(n / 2) || 1)
    }
    const n = visible().length + Number(!!paperHit)
    $('#none').hidden = n > 0
    for (const a of $$('#secs a')) a.toggleAttribute('aria-current', a.dataset.sec === state.sec)
    const secs = $('#secs'), tab = $('[aria-current]', secs)
    if (secs.scrollWidth > secs.clientWidth && (tab.getBoundingClientRect().left < 0 || tab.getBoundingClientRect().right > innerWidth)) secs.scrollLeft += tab.getBoundingClientRect().left - secs.getBoundingClientRect().left - (secs.clientWidth - tab.offsetWidth) / 2
    for (const b of $$('#srcs [data-src]')) b.setAttribute('aria-pressed', state.src.has(b.dataset.src))
    $('#own').setAttribute('aria-pressed', state.own)
    const where = $('#where'), filtered = needle || state.src.size || state.own
    where.hidden = !filtered
    where.replaceChildren()
    if (filtered) {
      const x = document.createElement('button')
      x.type = 'button'
      x.id = 'clear'
      x.title = word('清空筛选')+' (Esc)'
      x.setAttribute('aria-label',word('清空筛选'))
      x.onclick = () => refine(clear)
      where.append([needle && `“${needle}”`, [...state.src].map(word).join(t('、',', ')), state.own && word('原创'), n+t(' 篇',n===1?' story':' stories')].filter(Boolean).join(' · '), x)
    }
    if (q.value !== state.q) q.value = state.q
  }

  /* A concept page belongs to the graph, so the graph tab leads back to it. */
  function tabs(graph) {
    $('#tograph').toggleAttribute('aria-current', graph)
    $('.views a').toggleAttribute('aria-current', !graph)
  }
  function fit() {
    notes.classList.toggle('fits', notes.offsetHeight <= reader.clientHeight - 56)
  }
  addEventListener('resize', fit)

  function frame(key, label) {
    // Show the reader first: a hidden element ignores scrollTop.
    setReading(true)
    $('#list article[aria-current]')?.removeAttribute('aria-current')
    $('#track .now')?.classList.remove('now')
    tabs(isView(key))
    stage.classList.toggle('view', isView(key))
    if (atlas.parentNode === doc && !isView(key)) document.body.append(atlas)
    state.id = key
    $('#pos').replaceChildren(...label)
    reader.scrollTo({ top: 0, behavior: 'instant' })
  }

  /* Set the title after the history entry changes, or the entry being left takes it. */
  const home = document.title
  function entitle() {
    const id = state.id, node = document.getElementById(id)
    const name = !id ? '' : id === 'graph' ? t('主题图','Topics') : isView(id) ? $('h3',node).firstChild.textContent : $('h3',node).textContent
    document.title = name ? name + ' · FAIX' : home
  }

  /* Move focus into the open story so the scroll keys work. A control in use keeps it. */
  function attend() {
    const at = document.activeElement
    if ((at !== reader && reader.contains(at)) || $('#bar button:focus-visible:not(:disabled)')) return
    reader.focus({ preventScroll: true })
  }
  /* Give focus back to the link that opened the item just closed, or else to one that names it. */
  let clicked, opener
  addEventListener('click', e => { clicked = e.target.closest?.('a') }, true)
  function release(id) {
    const at = document.activeElement
    if (at !== document.body && !reader.contains(at) && !$('#bar').contains(at)) return
    const links = $$('#press a[href^="#"], #list h3 a').filter(a => decodeURIComponent(a.hash.slice(1)) === id && a.checkVisibility())
    const seen = a => { const r = a.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight }
    const target = (opener?.id === id && opener.link.checkVisibility() && opener.link) || links.find(seen) || links[0] || (isView(id) ? $('#tograph') : null)
    target?.focus({ preventScroll: true })
  }

  /* The place in a story, kept with its history entry for a reload or a return by a full page load. */
  const position = () => ({ id: state.id, full: !!$('.full',doc), top: reader.scrollTop })
  let settling
  function keep() {
    clearTimeout(settling)
    if (!reading()) return
    if (isView(state.id)) topics.save()
    else history.replaceState({...history.state,place:position()}, '')
  }
  // A reload drops a state written during pagehide, so also save when scrolling stops.
  addEventListener('pagehide', keep)
  reader.addEventListener('scroll', () => {
    clearTimeout(settling)
    settling = setTimeout(keep, 150)
  })

  function show(id, { user = true, open = '', optsResume = null, place = null } = {}) {
    const row = document.getElementById(id)
    if (!row || row.hidden || !row.matches('#list article')) return false
    const all = visible(), i = all.indexOf(row), next = all[i + 1]
    const group = row.closest('.group'), name = $('h2 span', group).textContent
    const g = document.createElement('span')
    g.className = 'g'
    g.textContent = name + ' · '
    frame(id, [g, `${i + 1} / ${all.length}`])
    row.setAttribute('aria-current', 'true')
    ticks.get(id).classList.add('now')
    if (user) markRead(id)
    if (parked && parked.id !== id) parked=null

    const copy = row.cloneNode(true)
    copy.removeAttribute('id')
    copy.removeAttribute('aria-current')
    copy.className = ''
    const heading = $('h3',copy)
    heading.dataset.part = $('a',heading).dataset.part
    heading.replaceChildren(...$('a',heading).childNodes)
    notes.replaceChildren(...$$('.orig,.ev,.terms,.rel', copy))
    const cached = optsResume && savedPages.get(optsResume)
    const prior = cached?.id === id ? cached : null
    if (prior) FAIX.apply(prior.copy)
    doc.replaceChildren(prior?.copy || copy)
    if (next) {
      const up = document.createElement('button')
      up.id = 'up'
      up.type = 'button'
      up.innerHTML = '<span>'+word('下一条')+'</span><strong></strong>'
      $('strong', up).textContent = $('h3', next).textContent
      up.onclick = () => step(1)
      doc.append(up)
    }

    const head = document.createElement('p')
    head.textContent = name
    rail.replaceChildren(head, ...$$('article:not([hidden])', group).map(r => {
      const a = document.createElement('a')
      a.href = '#' + r.id
      a.textContent = $('h3', r).textContent
      if (!read.has(r.id)) a.className = 'unread'
      if (r === row) a.setAttribute('aria-current', 'true')
      return a
    }))

    $('#prev').disabled = i === 0
    $('#next').disabled = !next
    if (!prior && place?.id === id) {
      if (place.full) article($('.feature .open', doc))
      reader.scrollTop = place.top
    }
    if (open) {
      article($('.feature .open', doc))
      $('.full',doc)?.scrollIntoView({block:'start'})
    }
    if (prior) {
      reader.scrollTop = prior.top
      const origin = $$('.rel a',notes).find(a=>a.hash === prior.target)
      origin?.focus({preventScroll:true})
    }
    requestAnimationFrame(fit)
    return true
  }

  function view(key, node, label) {
    frame(key, label)
    rail.replaceChildren()
    notes.replaceChildren()
    if (node.parentNode !== doc) doc.replaceChildren(node)
    $('#prev').disabled = true
    $('#next').disabled = false
    return true
  }

  function route(id, opts) {
    if (isView(id) && topics.has(id)) {
      view(id, atlas, [])
      topics.enter(id)
      return true
    }
    return show(id, opts)
  }

  // Only an explicit comparison creates a return point. Preserve the actual
  // article node, including figure listeners, selected answers, and details.
  const savedPages = new Map()
  function remember(target) {
    const copy = $(':scope > article',doc)
    if (!copy) return
    const key = crypto.randomUUID()
    savedPages.set(key,{copy,id:state.id,top:reader.scrollTop,target})
    history.replaceState({...history.state,resume:key,place:position()},'')
  }
  function returnLink() {
    $('#pos .return')?.remove()
    const viaTopics = history.state?.viaTopics
    if (!(history.state?.compare || viaTopics) || !reading()) return
    const button = document.createElement('button')
    button.type='button'
    button.className='return'
    button.textContent=viaTopics ? t('← 主题图','← Topics') : t('← 返回上一篇','← Previous story')
    button.onclick=()=>history.back()
    $('#pos').prepend(button)
  }

  /* History: entering the reader and entering a view add an entry; stepping between items replaces it. */
  function open(id, opts) {
    const from = state.id, inside = reading()
    if (isView(from) && inside) topics.save()
    if (!route(id, opts)) return
    if (!inside) opener = clicked && !reader.contains(clicked) && { id, link: clicked }
    clicked = null
    if (opts?.compare || !inside || isView(id) || isView(from)) {
      history.pushState({ depth: (history.state?.depth || 0) + 1,compare:!!opts?.compare,viaTopics:isView(from) && !isView(id),direct:history.state?.direct || (!!from && !history.state?.depth) }, '', url())
    } else {
      const {resume,place,...current} = history.state || {}
      history.replaceState(current,'',url())
    }
    returnLink()
    entitle()
    attend()
  }

  let parked
  function close(soft) {
    if (!reading()) return
    tip.hidden = true
    const depth = history.state?.depth
    if (depth && !soft && !history.state.direct) return history.go(-depth)
    const id = state.id
    setReading(false)
    tabs(false)
    state.id = ''
    history.replaceState(null, '', url())
    entitle()
    release(id)
  }

  function step(d) {
    if (isView(state.id)) return topics.step(d)
    const all = visible()
    const i = all.findIndex(r => r.id === state.id)
    const to = all[i + d] || (i < 0 && all[0])
    if (to) open(to.id)
  }

  /* A feature opens under its short item, in the same scroll and the same page. */
  function article(link) {
    if (!link) return
    const slug = link.dataset.slug
    const node = document.getElementById('full-' + slug).content.firstElementChild.cloneNode(true)
    const fold = document.createElement('button')
    fold.type = 'button'
    fold.className = 'fold'
    fold.textContent = t('收起全文','Collapse')
    fold.onclick = () => {
      node.replaceWith(link)
      fold.remove()
      reader.scrollTo({ top: 0, behavior: 'instant' })
      link.focus({ preventScroll: true })
    }
    link.replaceWith(node)
    node.after(fold)
    clearTimeout(settling)
    settling = setTimeout(keep, 150)
    FEATURES[slug]?.(node)
  }

  /* Track: hover or drag to preview a title, release to open it. */
  function nearest(x) {
    let best = null, gap = Infinity
    for (const a of ticks.values()) {
      if (a.classList.contains('off')) continue
      const b = a.getBoundingClientRect(), d = Math.abs(b.left + b.width / 2 - x)
      if (d < gap) { gap = d; best = a }
    }
    return best
  }
  function aim(a) {
    $('.aim', track)?.classList.remove('aim')
    a?.classList.add('aim')
  }
  function preview(ev) {
    const a = nearest(ev.clientX)
    aim(a)
    if (!a) return
    tip.textContent = `${a.dataset.g} · ${a.getAttribute('aria-label')}`
    tip.hidden = false
    const w = tip.offsetWidth
    tip.style.left = Math.max(12, Math.min(innerWidth - w - 12, ev.clientX - w / 2)) + 'px'
  }
  track.addEventListener('pointerdown', ev => { track.setPointerCapture(ev.pointerId); preview(ev) })
  track.addEventListener('pointermove', preview)
  for (const type of ['pointerleave', 'pointercancel']) track.addEventListener(type, () => { tip.hidden = true; aim(null) })
  track.addEventListener('pointerup', ev => {
    const a = nearest(ev.clientX)
    tip.hidden = true
    aim(null)
    if (a) open(a.hash.slice(1))
  })
  track.addEventListener('click', ev => ev.preventDefault())

  /* Events */
  $('#list').addEventListener('click', ev => {
    const link = ev.target.closest('#press a[href^="#"],#press a[data-feature]')
    if (link && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey && !ev.altKey) {
      ev.preventDefault()
      const feature = link.hasAttribute('data-feature')
      const id = feature ? rows.find(r => $('.feature .open', r)?.href === link.href)?.id : decodeURIComponent(link.hash.slice(1))
      if (id) {
        open(id, {open:feature})
        if (feature && link.pathname.endsWith('/batches/')) {
          const input = doc.querySelector('#wait')
          input.checked = !$('#overlap').checked
          input.dispatchEvent(new Event('input', {bubbles:true}))
        }
        if (feature) {
          const figure = $('.full figure',doc)
          const key = +$('#earlier').checked + '' + +$('#before').checked
          const cell = figure.querySelector('[data-cell="' + key + '"]')
          if (cell) cell.classList.add('selected-run')
          figure.tabIndex = -1
          figure.focus({preventScroll:true})
          figure.scrollIntoView({block:'center',behavior:'instant'})
        }
      }
      return
    }
    const row = ev.target.closest('article')
    if (!row || ev.metaKey || ev.ctrlKey) return
    ev.preventDefault()
    open(row.id)
  })
  addEventListener('click', ev => {
    const a = ev.target.closest('a[href^="#"]')
    if (!a || ev.metaKey || ev.ctrlKey || a.closest('#list,#track')) return
    const id = decodeURIComponent(a.getAttribute('href').slice(1))
    if (!id) return
    ev.preventDefault()
    if (reading() && isView(state.id) && id === state.id) return
    const compare = !!a.closest('#notes .rel, #doc .full')
    if (compare || (reading() && isView(id) && !isView(state.id))) remember(a.hash)
    if (document.getElementById(id)?.hidden) { Object.assign(state, { q: '', sec: '', own: false }); state.src.clear(); filter() }
    open(id,{compare,open:a.closest('.full')})
  })
  doc.addEventListener('click', ev => {
    const link = ev.target.closest('.feature .open')
    if (!link || ev.metaKey || ev.ctrlKey) return
    ev.preventDefault()
    article(link)
  })
  function refine(change) {
    parked=null
    close(true)
    change()
    scrollTo(0,0)
    filter()
    save()
  }
  const clear = () => { Object.assign(state, { q: '', sec: '', own: false }); state.src.clear() }
  $('#top .name').addEventListener('click', ev => {
    if (ev.metaKey || ev.ctrlKey) return
    ev.preventDefault()
    if (reading()) return close()
    refine(clear)
    scrollTo(0, 0)
  })
  $('.views a').addEventListener('click', ev => {
    if (ev.metaKey || ev.ctrlKey) return
    ev.preventDefault()
    if (reading()) return close()
    refine(clear)
    scrollTo(0, 0)
  })
  $('#secs').addEventListener('click', ev => {
    const a = ev.target.closest('a')
    if (!a || ev.metaKey || ev.ctrlKey) return
    ev.preventDefault()
    refine(() => { state.sec = a.dataset.sec })
  })
  $('#srcs').addEventListener('click', ev => {
    const b = ev.target.closest('button')
    if (!b) return
    refine(() => {
      if (b.id === 'own') state.own = !state.own
      else state.src.has(b.dataset.src) ? state.src.delete(b.dataset.src) : state.src.add(b.dataset.src)
    })
  })
  q.addEventListener('input', () => refine(() => { state.q = q.value }))
  $('#find').addEventListener('submit', ev => {
    ev.preventDefault()
    q.blur()
    if (visible().length) step(1)
    else if (airr.parentElement === $('#list')) airr.click()
  })
  $('#reset').onclick = () => refine(clear)
  $('#dense').onclick = ev => ev.currentTarget.setAttribute('aria-pressed', root.classList.toggle('sum'))
  $('#prev').onclick = () => step(-1)
  $('#next').onclick = () => step(1)
  $('#back').onclick = () => close()

  addEventListener('keydown', ev => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return
    const typing = ev.target.matches('input,textarea,select')
    if (ev.code === 'KeyV' && !ev.shiftKey && !typing && !ev.target.isContentEditable && !ev.isComposing) {
      if (ev.repeat) return
      if (reading() && !isView(state.id)) {
        remember('')
        parked = {id:state.id, key:history.state.resume}
        close()
      } else if (!reading() && parked && !document.getElementById(parked.id).hidden) {
        open(parked.id,{optsResume:parked.key})
      }
      return
    }
    if (ev.key === 'Escape') {
      if (typing) { ev.target.blur(); if (state.q) refine(() => { state.q = '' }) }
      else if (reading() && (history.state?.compare || history.state?.viaTopics)) history.back()
      else close()
      return
    }
    /* Keys an article figure has used, or that are pressed inside an article, stay with the article. */
    if (typing || ev.defaultPrevented || ev.target.closest?.('.full')) return
    if (ev.key === '/') { ev.preventDefault(); q.focus(); q.select() }
    else if (ev.key === 'j' || ev.key === 'ArrowRight') { ev.preventDefault(); step(1) }
    else if (ev.key === 'k' || ev.key === 'ArrowLeft') { ev.preventDefault(); step(-1) }
    else if (ev.key === 'g') isView(state.id) ? close() : history.state?.viaTopics ? history.back() : open('graph')
  })

  function load() {
    const left = reading() && state.id
    const p = new URLSearchParams(location.search)
    state.q = p.get('q') || ''
    state.sec = $(`#secs a[data-sec="${CSS.escape(p.get('s') || '')}"]`) ? p.get('s') || '' : ''
    state.src = new Set((p.get('src') || '').split(',').filter(Boolean))
    state.own = p.has('own')
    filter()
    const id = decodeURIComponent(location.hash.slice(1))
    const ok = !!id && route(id,{optsResume:history.state?.resume,place:history.state?.place})
    setReading(ok)
    if (!ok) { state.id = ''; tabs(false) }
    returnLink()
    entitle()
    if (ok) attend()
    else if (left) release(left)
  }
  addEventListener('popstate', load)
  // The browser drops focus when it looks for the fragment, after a deep link has opened.
  for (const type of ['load', 'hashchange']) addEventListener(type, () => setTimeout(() => {
    if (reading() && document.activeElement === document.body) attend()
  }, 0))
  // WebKit clears autocomplete=off inputs after pageshow on cache restoration.
  // Use the next task without dispatching input or resetting the scroll position.
  addEventListener('pageshow', event => {
    if (event.persisted) setTimeout(() => {
      if (q.value !== state.q) q.value = state.q
    }, 0)
  })

  reader.addEventListener('click', ev=>{
    if ((ev.target===reader || ev.target===stage) && getSelection().isCollapsed) close()
  })
  document.addEventListener('faix-language',()=>{
    filter()
    entitle()
    if(!reading()) return
    if (isView(state.id)) {
      topics.enter(state.id, true)
    } else {
      const row = document.getElementById(state.id)
      const name = $('h2 span',row.closest('.group')).textContent
      if ($('#pos .g')) $('#pos .g').textContent=name+' · '
      $('p',rail).textContent=name
      for (const a of $$('a',rail)) a.textContent=$('h3',document.getElementById(a.hash.slice(1))).textContent
      const next = visible()[visible().indexOf(row)+1]
      if(next && $('#up')){
        $('#up strong').textContent=$('h3',next).textContent
        $('#up span').textContent=word('下一条')
      }
      if ($('.fold',doc)) $('.fold',doc).textContent=t('收起全文','Collapse')
      returnLink()
    }
    fit()
  })
  reader.hidden = false
  reader.tabIndex = -1
  $('#tools').hidden = false
  paintRead()
  load()
})()

;
;(() => {
  const $ = (selector) => document.querySelector(selector)
  const keys = JSON.parse($('#full-blind').content.querySelector('#answers').textContent)
  const dots = [...document.querySelectorAll('#points i')]
  function draw() {
    const key = [$('#earlier'), $('#before')].map((input) => +input.checked).join('')
    const answers = keys[key].flat()
    dots.forEach((dot, i) => dot.classList.toggle('hit', !!answers[i]))
    $('.score b').textContent = answers.filter(Boolean).length + ' / ' + answers.length
    $('.projection output').textContent = ($('#overlap').checked ? '29' : '14') + ' / 31'
  }
  $('#experiments').addEventListener('change', draw)
  addEventListener('pageshow', draw)
  draw()
})()

// This marker belongs to one history entry, never to a tab, visitor or shared URL.
;(() => {
  const nav = window.navigation
  if (!nav?.currentEntry) return
  const mark = toAirR => {
    nav.updateCurrentEntry({state: { ...nav.currentEntry.getState(), toAirR }})
  }
  document.getElementById('airr').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button) return
    mark(true)
  })
  window.addEventListener('pageshow', () => {
    if (nav.currentEntry.getState()?.toAirR) mark(false)
  })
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

;
;(() => {
  const sections = document.querySelector('#head #secs')
  if (!sections) return
  const toggle = document.createElement('button')
  toggle.type = 'button'
  toggle.id = 'section-toggle'
  toggle.setAttribute('aria-controls', 'secs')
  toggle.setAttribute('aria-expanded', 'false')
  sections.after(toggle)
  function label() {
    toggle.setAttribute('aria-label', document.documentElement.lang.startsWith('en') ? 'All sections' : '全部栏目')
  }
  label()
  document.addEventListener('faix-language', label)
  function reveal() {
    if (!toggle.offsetWidth || toggle.getAttribute('aria-expanded') === 'true') return
    const current = sections.querySelector('[aria-current]')
    if (!current) return
    const box = current.getBoundingClientRect()
    const row = sections.getBoundingClientRect()
    if (box.left < row.left || box.right > row.right - 16)
      sections.scrollLeft += (box.left + box.right - row.left - row.right) / 2
  }
  function expand(open) {
    toggle.setAttribute('aria-expanded', String(open))
    if (!open) requestAnimationFrame(reveal)
  }
  toggle.onclick = () => expand(toggle.getAttribute('aria-expanded') !== 'true')
  sections.addEventListener('click', e => {
    if (e.target.closest('a')) expand(false)
  })
  sections.parentElement.addEventListener('keydown', e => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      expand(false)
      toggle.focus()
    }
  })
  new ResizeObserver(reveal).observe(sections)
  new MutationObserver(reveal).observe(sections,{subtree:true,attributeFilter:['aria-current']})
})()

// The original reader has no compact search icon.
const compactSearch = document.querySelector('#top:not(.mast) #q')
if (compactSearch) {
  const narrow = matchMedia('(max-width: 23rem)')
  const hint = () => {
    if (matchMedia('(max-width:45rem)').matches)
      compactSearch.placeholder = narrow.matches && !compactSearch.matches(':focus') ? '搜索' : '搜索或提问'
  }
  narrow.addEventListener('change', hint)
  compactSearch.addEventListener('focus', hint)
  compactSearch.addEventListener('blur', hint)
  hint()
}
