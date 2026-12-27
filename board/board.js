// Runs entirely in the reader's browser. Only explicit shares contain a query.
const interests = (() => {
  const key = 'oscholar.interests.v1'
  const aliases = [
    ['音乐生成', '音乐创作', 'ai音乐', 'music generation', 'generative music', 'text to music'],
    ['智能体', 'agent', 'agents', 'agentic'], ['多智能体', 'multi agent', 'multiagent'],
    ['大语言模型', '大模型', 'llm', 'llms', 'large language model'],
    ['强化学习', 'reinforcement learning', 'rl'], ['扩散模型', '扩散', 'diffusion'],
    ['机器人', 'robotics', 'robot', 'robots'], ['语音合成', 'tts', 'text to speech'],
    ['视频生成', 'video generation', 'text to video'], ['图像生成', 'image generation', 'text to image'],
    ['开源', 'open source'], ['编程', 'coding'], ['推理加速', 'inference acceleration'],
    ['电脑操作', 'computer use'], ['ai for science', '科学智能'], ['模型压缩', 'model compression']
  ]
  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
  const contains = (text, word) => {
    if (!word) return false
    if (word === '机器人') return text.replace(/聊天机器人|对话机器人|客服机器人/g, '').includes(word)
    if (/[一-鿿]/u.test(word)) return text.includes(word)
    const literal = word.replace(/[.*+?^$()|[\]\\]/g, '\\$&')
    return new RegExp('(?:^|[^a-z0-9])' + literal + '(?![a-z0-9])').test(text)
  }

  // Match the subject first. Additional details refine the order within that subject.
  function concepts(phrase) {
    const words = new Set([phrase])
    for (const synonyms of aliases) {
      if (synonyms.includes(phrase)) for (const w of synonyms) words.add(w)
    }
    return [...words]
  }
  function rules(query) {
    const parts = normalize(query).split(/排除掉?|过滤掉?|不包括|不包含|不想看|不要|不看|去掉|忽略|\b(?:exclude|excluding|without)\b/)
    const clean = s => s.replace(/^(?:我想看|我想了解|我想|我只|我希望|我对|请|只看|帮我|关注|关于|跟踪|有关|最近|最新的|最新|show me |follow |track |the )+/g, '')
      .replace(/(?:的)?(?:最新进展|相关研究|相关新闻|最新消息|相关内容|相关动态|最新动态|的研究|的进展|的工作|方面的工作|感兴趣|相关|方向|内容|新闻|消息|进展|动态|[。.!！])+$/, '').trim()
    const split = s => s.split(/[,、;。\n|]|或者|以及|和|与|\bor\b/).map(s => clean(s.trim())).filter(Boolean)
    const subject = clean(parts.shift().replace(/[,。; ]+$/, ''))
    const [focus, ...details] = subject.split(/(?:的|方面)[^,]*?(?=架构|训练|开源|应用|方法|研究|论文|评测|创新|技术|项目|进展|工具|模型|发展|能力|突破|落地|优化|进步)/)
    const expand = w => w.replace(/(?:模型|技术|领域)$/, '') || w
    const positive = split(focus).map(w => {
      const terms = concepts(w)
      const core = expand(w)
      if (core !== w && core.length >= 2) terms.push(...concepts(core))
      return terms
    })
    const prefer = details.flatMap(split).flatMap(w => w.split(/和|与/)).filter(Boolean)
    const excluded = parts.flatMap(split).flatMap(w => w.split(/和|与/)).filter(Boolean)
    return {positive, prefer, negative: excluded.flatMap(concepts),
      promo: excluded.some(w => /营销|宣传|广告|推广|promot|marketing|\bads\b/.test(w))}
  }

  const catalogs = new WeakMap()
  function catalog(root) {
    const node = root.querySelector('#interest-data')
    if (!node) return []
    if (!catalogs.has(node)) {
      const rows = JSON.parse(node.textContent)
      for (const r of rows) r.text = normalize([r.title, ...r.terms].join(' | '))
      catalogs.set(node, rows)
    }
    return catalogs.get(node)
  }
  // When a phrase has no literal match, recover concepts from this issue's vocabulary.
  // Require every recovered concept, so a specific query cannot devolve into a broad OR.
  function compile(terms, rows) {
    const direct = text => terms.some(w => contains(text, w))
    if (rows.some(r => direct(r.text))) return direct
    const phrase = terms[0]
    const vocabulary = new Set(aliases.flat())
    for (const r of rows) for (const tag of r.terms) vocabulary.add(normalize(tag))
    const tokens = [...vocabulary].filter(w => w.length >= 2 && contains(phrase, w))
    let rest = phrase
    const needed = []
    for (const w of tokens.sort((a,b) => b.length - a.length)) {
      if (!contains(rest, w)) continue
      rest = rest.replaceAll(w, ' ')
      needed.push(concepts(w))
    }
    rest = rest.replace(/(?:最新|有关|聚焦|相关|论文|模型|研究|方向|技术|产品|工具|发布|方法|进展|应用|创新|开源项目|项目|能力|的|在|与|上|中|方面|及|[，。,. ]+)/g, '')
    if (rest || !needed.length) return direct
    return text => needed.every(group => group.some(w => contains(text, w)))
  }
  function match(root, query) {
    const {positive, negative, prefer, promo} = rules(query)
    const rows = catalog(root)
    const tests = positive.map(t => compile(t, rows))
    const ranked = []
    for (const row of rows) {
      if ((promo && row.promo) || negative.some(t => contains(row.text, t))) continue
      if (!tests.some(test => test(row.text))) continue
      ranked.push({row, hits: prefer.filter(t => contains(row.text, t)).length})
    }
    const seen = new Set(), out = []
    for (const {row} of ranked.sort((a,b) => b.hits - a.hits)) {
      if (row.events.some(e => seen.has(e))) continue
      row.events.forEach(e => seen.add(e))
      out.push(row)
      if (out.length === 10) break
    }
    return out
  }

  function valid(t) {
    return t && typeof t.label === 'string' && t.label.trim() && t.label.length <= 32 &&
      typeof t.query === 'string' && t.query.trim() && t.query.length <= 240
  }
  function load() {
    try {
      const list = JSON.parse(localStorage.getItem(key) || '[]')
      return list.filter(t => valid(t) && typeof t.id === 'string' && /^[a-z0-9-]+$/.test(t.id))
    } catch { return [] }
  }
  function save(list, status) {
    try {
      localStorage.setItem(key, JSON.stringify(list))
      return true
    } catch {
      status.textContent = '浏览器未能保存，请检查网站存储设置。'
      return false
    }
  }
  function shared(url) {
    if (!url.hash.startsWith('#interest=')) return
    try {
      const [label, query] = JSON.parse(decodeURIComponent(url.hash.slice(10)))
      if (valid({label, query})) return {label, query}
    } catch { /* Invalid shares fall back to the normal board. */ }
  }
  function element(tag, value, className) {
    const node = document.createElement(tag)
    node.textContent = value
    if (className) node.className = className
    return node
  }
  const route = id => id ? '#mine=' + id : ''
  function current(url, list) {
    return shared(url) || list.find(t => route(t.id) === url.hash)
  }
  function renderMenu(root, url) {
    const tools = root.querySelector('.interest-tools')
    if (!tools) return
    const list = load(), active = current(url, list)
    const nav = root.querySelector('.topic-links')
    nav.querySelectorAll('[data-mine]').forEach(a => a.remove())
    const first = nav.children[1] || null
    for (const t of list) {
      const a = element('a', t.label)
      a.dataset.mine = t.id
      a.href = location.pathname + route(t.id)
      if (active?.id === t.id) a.setAttribute('aria-current', 'page')
      nav.insertBefore(a, t.pinned ? first : null)
    }
    tools.hidden = !active
    if (!active) return
    tools.querySelector('span').textContent = active.query
    const index = list.indexOf(active)
    tools.querySelector('[data-do=edit]').textContent = active.id ? '编辑' : '保存到我的主题'
    for (const [action, delta] of [['left', -1], ['right', 1]]) {
      const btn = tools.querySelector('[data-do=' + action + ']')
      btn.hidden = !active.id || !list[index+delta] || Boolean(list[index+delta].pinned) !== Boolean(active.pinned)
    }
    tools.querySelector('small').textContent = ''
    return active
  }

  function compact(row) {
    const li = element('li',''), details = element('details',''), head = element('summary','')
    const full = element('div','','full'), acts = element('p','','acts')
    const link = element('a','原文')
    link.href = row.url
    link.rel = 'noreferrer'
    const copyBtn = element('button','复制标题和链接')
    copyBtn.dataset.copy = 'zh'
    head.append(element('b',''), element('span',row.title,'t'), element('span',row.terms.slice(0,3).join(' · '),'m'))
    acts.append(link, copyBtn)
    full.append(element('p',row.terms.join(' · '),'why'), acts)
    details.id = 'candidate-' + row.url.split('/').pop()
    details.append(head, full)
    li.append(details)
    return li
  }
  function draw(root, active) {
    const panel = root.querySelector('#topic-board')
    const rows = match(root, active.query)
    panel.querySelector('h2').textContent = active.label + (rows.length === 10 ? ' Top 10' : ' · ' + rows.length + ' 条')
    panel.querySelector('.head p').textContent = '从 ' + catalog(root).length + ' 条候选中匹配'
    panel.querySelector('[data-copy=board]').hidden = !rows.length
    const pair = panel.querySelector('.pair')
    if (!rows.length) pair.append(element('p','本期没有匹配内容。可改用更短的关键词，或减少排除条件。','no-matches'))
    rows.forEach((row, i) => {
      if (i % Math.ceil(rows.length/2) === 0) pair.append(element('ol',''))
      const li = row.card === null ? compact(row) : root.querySelector('#story-' + row.card).content.firstElementChild.cloneNode(true)
      li.querySelector('b').textContent = i+1
      pair.lastElementChild.append(li)
    })
  }

  function visit(id, replace=false) {
    history[replace ? 'replaceState' : 'pushState'](null, '', location.pathname + route(id))
    activateTopic()
  }
  function preview(form) {
    const query = form.elements.query.value.trim()
    const box = form.querySelector('.matches')
    box.replaceChildren()
    if (!query) return
    const rows = match(main(), query)
    box.append(element('strong', rows.length ? '本期预览 · ' + rows.length + ' 条' : '本期暂无匹配，仍可保存。'))
    for (const row of rows.slice(0,3)) box.append(element('p', row.title))
  }
  function openEditor(t) {
    const dialog = document.querySelector('#interest-form')
    const form = dialog.querySelector('form')
    form.dataset.id = t?.id || ''
    form.elements.label.value = t?.label || ''
    form.elements.query.value = t?.query || ''
    form.elements.pinned.checked = Boolean(t?.pinned)
    form.querySelector('[role=alert]').textContent = ''
    form.querySelector('[data-do=delete]').hidden = !t?.id
    form.querySelector('h2').textContent = t?.id ? '编辑主题' : '自定义主题'
    preview(form)
    dialog.showModal()
  }
  document.addEventListener('input', e => {
    if (e.target.matches('#interest-form textarea')) preview(e.target.form)
  })
  document.addEventListener('submit', e => {
    if (!e.target.matches('#interest-form form')) return
    e.preventDefault()
    const form = e.target, status = form.querySelector('[role=alert]')
    const list = load(), id = form.dataset.id || Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
    const t = {id, label:form.elements.label.value.trim(), query:form.elements.query.value.trim(), pinned:form.elements.pinned.checked}
    if (!valid(t)) { status.textContent = '请填写名称和兴趣描述。'; return }
    if (list.some(a => a.id !== id && normalize(a.label) === normalize(t.label))) {
      status.textContent = '这个名称已保存，请换一个名称。'
      return
    }
    const pos = list.findIndex(a => a.id === id)
    if (pos < 0) list.push(t)
    else list[pos] = t
    list.sort((a,b) => Number(b.pinned) - Number(a.pinned))
    if (save(list, status)) {
      form.closest('dialog').close()
      visit(id, Boolean(form.dataset.id))
    }
  })
  document.addEventListener('click', async e => {
    const btn = e.target.closest('.topics [data-do]')
    if (!btn) return
    const list = load(), active = current(new URL(location.href), list)
    const status = document.querySelector('.interest-tools small')
    const action = btn.dataset.do
    if (action === 'add') return openEditor()
    if (action === 'edit') return openEditor(active)
    if (action === 'cancel') return btn.closest('dialog').close()
    if (action === 'delete') {
      if (!confirm('删除这个自定义主题？')) return
      if (save(list.filter(t => t.id !== btn.form.dataset.id), btn.form.querySelector('[role=alert]'))) {
        btn.closest('dialog').close()
        visit('', true)
      }
      return
    }
    if (!active) return
    if (action === 'share') {
      if (!confirm('链接会包含主题名称和完整兴趣描述。拿到链接的人都能看到，确定复制吗？')) return
      const url = new URL(location.pathname, location.origin)
      url.hash = 'interest=' + encodeURIComponent(JSON.stringify([active.label,active.query]))
      status.textContent = await copy(url.href) ? '已复制分享链接' : '复制失败'
      return
    }
    const pos = list.indexOf(active), next = pos + (action === 'left' ? -1 : 1)
    if (pos >= 0 && list[next] && list[next].pinned === active.pinned) {
      list.splice(next, 0, ...list.splice(pos, 1))
      if (save(list, status)) activateTopic()
    }
  })
  window.addEventListener('storage', e => {
    if (e.key === key && !document.querySelector('#interest-form[open]')) activateTopic()
  })
  return {renderMenu, draw}
})()

// Copy buttons, and a quiet refresh that keeps the reader's place.
const main = () => document.querySelector('main')
// innerText is empty inside a closed row, so read the source text instead.
const text = (item, part) => item.querySelector(part)?.textContent.trim() ?? ''
const link = (item) => item.querySelector('.acts a').href

function line(item, form) {
  const zh = [text(item, '.t'), text(item, '.zh')].filter(Boolean).join('\n')
  const en = [text(item, '.en-title'), text(item, '.en')].filter(Boolean).join('\n')
  return [...(form === 'zh' ? [zh] : form === 'en' ? [en] : [en, zh]), link(item)].join('\n\n')
}
function board(section) {
  const rows = [...section.querySelectorAll('li')].filter(x => x.querySelector('.acts a')).map((x, i) => `${i + 1}. ${text(x, '.t')}\n${link(x)}`)
  return `${section.querySelector('h2').innerText} · ${main().dataset.day}\n\n${rows.join('\n\n')}`
}
async function copy(value) {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    // Plain HTTP on another machine has no clipboard API.
    const box = Object.assign(document.createElement('textarea'), { value })
    box.style.cssText = 'position:fixed;opacity:0'
    document.body.append(box)
    box.select()
    try {
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      box.remove()
    }
  }
}
// A data URL keeps the image available when the recipient blocks remote images.
async function inlinePhoto(url) {
  const response = await fetch(url, { credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(6000) })
  if (!response.ok) throw new Error('Photo unavailable')
  const blob = await response.blob()
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(blob.type) || blob.size > 8 * 1024 * 1024) {
    throw new Error('Unsupported photo')
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

async function copyDigest(item) {
  const title = text(item, '.t')
  const body = text(item, '.digest span') || text(item, '.zh')
  const photo = item.querySelector('.photo')?.href
  const source = link(item)
  const plain = [title, body, source, photo].filter(Boolean).join('\n\n')
  if (photo && navigator.clipboard?.write && window.ClipboardItem) {
    try {
      // Start the write in the click handler. Safari requires a live user gesture.
      const html = inlinePhoto(photo).then(src => {
        const heading = Object.assign(document.createElement('strong'), { textContent: title })
        const paragraph = Object.assign(document.createElement('p'), { textContent: body })
        const anchor = Object.assign(document.createElement('a'), { href: source, textContent: source })
        const image = Object.assign(document.createElement('img'), { src, alt: '配图' })
        return new Blob([heading.outerHTML, paragraph.outerHTML, anchor.outerHTML, '<br>', image.outerHTML], { type: 'text/html' })
      })
      await navigator.clipboard.write([new ClipboardItem({
        'text/plain': new Blob([plain], { type: 'text/plain' }),
        'text/html': html
      })])
      return '已复制图文'
    } catch {
      // Cross-origin fetch or rich clipboard blocked. Keep a link to the image.
    }
  }
  if (!await copy(plain)) return ''
  return photo ? '已复制文字和图片链接' : '已复制摘要'
}

document.addEventListener('click', async (e) => {
  const button = e.target.closest('button[data-copy]')
  if (!button) return
  const form = button.dataset.copy
  const label = button.textContent
  button.disabled = true
  button.textContent = '复制中…'
  const result = form === 'digest'
    ? await copyDigest(button.closest('li'))
    : await copy(form === 'board' ? board(button.closest('section')) : line(button.closest('li'), form)) && '已复制'
  button.textContent = result || '复制失败'
  button.classList.toggle('done', Boolean(result))
  setTimeout(() => {
    button.disabled = false
    button.textContent = label
    button.classList.remove('done')
  }, 1800)
})

// URL state keeps a topic shareable and lets Back restore the previous ranking.
function showTopic(root, url) {
  const nav = root.querySelector('.topic-links')
  if (!nav) return
  const mine = interests.renderMenu(root, url)
  const slug = url.searchParams.get('topic')
  const sub = url.searchParams.get('sub')
  const selected = [...nav.children].find(a => a.dataset.topic === slug) || nav.firstElementChild
  for (const a of nav.querySelectorAll("[data-topic]")) {
    if (!mine && a === selected) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  }
  const panel = root.querySelector('#topic-board')
  const general = root.querySelector('#general')
  const groups = [...root.querySelectorAll('[data-group]')]
  const group = !mine && groups.find(g => g.dataset.group === selected.dataset.topic)
  for (const g of groups) g.hidden = g !== group || g.children.length < 2
  panel.hidden = !group && !mine
  general.hidden = Boolean(group || mine)
  const pair = panel.querySelector('.pair')
  pair.replaceChildren()
  if (mine) return interests.draw(root, mine)
  panel.querySelector('.head p').textContent = '热度和重要性各占一半'
  panel.querySelector('[data-copy=board]').hidden = false
  if (!group) return
  const active = [...group.children].find(a => a.dataset.sub === sub) || group.firstElementChild
  for (const a of group.children) {
    if (a === active) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  }
  const ids = active.dataset.rows.split(' ')
  const name = [selected.textContent, active.dataset.sub].filter(Boolean).join(' · ')
  panel.querySelector('h2').textContent = name + (ids.length === 10 ? ' Top 10' : ' · ' + ids.length + ' 条')
  const half = Math.ceil(ids.length / 2)
  for (let i = 0; i < ids.length; i++) {
    if (i % half === 0) pair.append(document.createElement('ol'))
    const li = root.querySelector('#story-' + ids[i]).content.firstElementChild.cloneNode(true)
    li.querySelector('summary b').textContent = i + 1
    pair.lastElementChild.append(li)
  }
}

function alignTopicLinks() {
  for (const a of main().querySelectorAll('.topics nav:not([hidden]) [aria-current]')) {
    const bar = a.parentElement
    if (bar.scrollWidth > bar.clientWidth) bar.scrollLeft = a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2
  }
}
function activateTopic() {
  showTopic(main(), new URL(location.href))
  alignTopicLinks()
}
document.addEventListener('click', e => {
  const link = e.target.closest('.topics nav a')
  if (!link || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  const url = new URL(link.href)
  if (url.href !== location.href) history.pushState(null, '', url)
  activateTopic()
})
window.addEventListener('popstate', activateTopic)
activateTopic()

// A refresh replaces the main element. Wait until keyboard focus leaves it.
function readingBoard() {
  return document.hidden || document.querySelector('dialog[open], main :focus-visible') || !getSelection().isCollapsed
}

async function refresh() {
  if (readingBoard()) return
  try {
    const reply = await fetch(location.pathname, { cache: 'no-store' })
    if (!reply.ok) return
    const source = await reply.text()
    // DOMParser silently closes tags in a truncated download.
    if (!source.includes('</main>')) return
    const page = new DOMParser().parseFromString(source, 'text/html')
    const next = page.querySelector('main')
    // Responses may arrive out of order, or come from an older edge cache.
    const incoming = Number(next?.dataset.built)
    if (!Number.isSafeInteger(incoming) || incoming <= Number(main().dataset.built)) return
    if (!next.querySelector('#general #top10 li') || !next.querySelector('#flow') || !next.querySelector('footer')) return
    const stamp = document.querySelector('.top-bar .data') ? '.top-bar .data' : '.top-bar .data'
    const current = document.querySelector(stamp), updated = page.querySelector(stamp)
    if (!current || !updated || (current.hasAttribute('data-at') && Number(updated.dataset.at) !== incoming)) return
    if (readingBoard()) return
    showTopic(next, new URL(location.href))
    for (const open of document.querySelectorAll('main details[id][open]')) {
      const same = next.querySelector(`#${CSS.escape(open.id)}`)
      if (same) same.open = true
    }
    const y = scrollY
    main().replaceWith(next)
    alignTopicLinks()
    current.replaceWith(updated)
    scrollTo(0, y)
  } catch {
    // Offline: keep the current boards and try again later.
  }
}
setInterval(refresh, 5 * 60 * 1000)
document.addEventListener('visibilitychange', refresh)


// A single snapshot backs both exports, including downloads during a board refresh.
;(() => {
  const number = n => String(n).padStart(2, '0')
  function card(item, index, day, total) {
    const canvas = document.createElement('canvas')
    canvas.width = 1080
    canvas.height = 1440
    const c = canvas.getContext('2d')
    const ink = '#192826', orange = '#bc4020'
    const font = (size, weight) => {
      c.font = weight + ' ' + size + 'px Arial,"PingFang SC","Microsoft YaHei",sans-serif'
    }
    function draw(text, x, y, size, weight, color, align = 'left') {
      font(size, weight)
      c.fillStyle = color
      c.textAlign = align
      c.fillText(text, x, y, 920)
    }
    function paragraph(text, y, space, max, weight, color) {
      const tokens = text.match(/[a-z0-9][a-z0-9_.+-]*|\S|\s+/gi) || []
      let size = max, lines
      do {
        font(size, weight)
        lines = ['']
        for (const token of tokens) {
          const line = lines.at(-1)
          if (line && c.measureText(line + token).width > 885 && !/^[，。；、！？）]/.test(token)) {
            lines.push(token.trimStart())
          } else lines[lines.length - 1] += token
        }
        if (lines.length * size * 1.38 <= space && (lines.length === 1 || lines.at(-1).trim().length > 1)) break
        size -= 2
      } while (size > 30)
      const step = Math.min(size * 1.38, space / lines.length)
      lines.forEach((line, i) => draw(line, 80, y + size + i * step, size, weight, color))
    }
    c.fillStyle = '#f8f6ed'
    c.fillRect(0, 0, 1080, 1440)
    draw('Oscholar', 80, 118, 55, 700, ink)
    draw(day.replaceAll('-', '.'), 1000, 116, 38, 500, ink, 'right')
    c.fillStyle = ink
    c.fillRect(80, 161, 920, 4)
    draw(number(index), 66, 470, 340, 700, orange)
    draw('每日 AI 热榜', 1000, 466, 46, 600, ink, 'right')
    if (item.split) {
      const pair = [item.title.slice(0, item.split), item.title.slice(item.split).trim()]
      font(90, 700)
      const size = Math.min(90, ...pair.map(line => 90 * 920 / c.measureText(line).width))
      pair.forEach((line, i) => draw(line, 80, 625 + i * 122, size, 700, ink))
    } else paragraph(item.title, 526, 335, 90, 700, ink)
    c.fillStyle = orange
    c.fillRect(80, 890, 86, 9)
    paragraph(item.brief, 933, 337, 45, 400, ink)
    c.fillStyle = ink
    c.fillRect(80, 1300, 920, 2)
    draw(item.by, 80, 1378, 36, 600, ink)
    draw(number(index) + ' / ' + number(total), 1000, 1378, 36, 500, ink, 'right')
    return canvas
  }

  // ZIP store mode. PNGs are compressed already, no library or remote upload needed.
  async function archive(files) {
    const local = [], directory = []
    let offset = 0, length = 0
    for (const [name, blob] of files) {
      const data = new Uint8Array(await blob.arrayBuffer())
      let crc = -1
      for (const byte of data) {
        crc ^= byte
        for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
      }
      const label = new TextEncoder().encode(name)
      const header = new DataView(new ArrayBuffer(30))
      header.setUint32(0, 0x04034b50, true)
      header.setUint16(4, 20, true)
      header.setUint16(12, 33, true)
      header.setUint32(14, ~crc, true)
      header.setUint32(18, data.length, true)
      header.setUint32(22, data.length, true)
      header.setUint16(26, label.length, true)
      const entry = new DataView(new ArrayBuffer(46))
      entry.setUint32(0, 0x02014b50, true)
      entry.setUint16(4, 20, true)
      new Uint8Array(entry.buffer, 6).set(new Uint8Array(header.buffer, 4))
      entry.setUint32(42, offset, true)
      local.push(header, label, data)
      directory.push(entry, label)
      offset += 30 + label.length + data.length
      length += 46 + label.length
    }
    const end = new DataView(new ArrayBuffer(22))
    end.setUint32(0, 0x06054b50, true)
    end.setUint16(8, files.length, true)
    end.setUint16(10, files.length, true)
    end.setUint32(12, length, true)
    end.setUint32(16, offset, true)
    return new Blob([...local, ...directory, end], {type:'application/zip'})
  }

  function save(name, blob) {
    const a = document.createElement('a')
    a.download = name
    a.href = URL.createObjectURL(blob)
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }
  function article(rows, day) {
    const el = document.createElement('div')
    function add(tag, value, css, url) {
      const node = document.createElement(tag)
      node.textContent = value
      node.style.cssText = css
      if (url && /^https:\/\/(x\.com|arxiv\.org)\//.test(url)) node.href = url
      el.append(node)
    }
    add('h2', 'AI 每日热榜 · ' + day, 'font-size:22px;margin:0 0 12px')
    rows.forEach(({title, brief, by, url, discussion, note}, i) => {
      add('h3', number(i+1) + '  ' + title, 'font-size:18px;line-height:1.5;margin:24px 0 8px')
      add('p', brief, 'font-size:16px;line-height:1.8;margin-bottom:8px')
      add('a', by + ' 原文', 'font-size:14px', url)
      if (discussion) add('a', ' · X 讨论', 'font-size:14px', discussion)
      if (note) {
        add('p', note.brief, 'margin:12px 0 6px;border-left:3px solid #ba582f;padding-left:12px;line-height:1.7;font-size:15px')
        add('a', '@' + note.author + ' · ' + note.kind + (discussion ? '讨论帖' : '原帖') + '意译 · ' + note.likes + ' 赞（' + note.at + '）', 'font-size:13px', note.url)
      }
    })
    return el
  }

  document.addEventListener('click', event => {
    if (!event.target.closest('#export-day')) return
    const rows = JSON.parse(document.querySelector('#edition').textContent)
    const day = document.querySelector('main').dataset.day
    const dialog = document.createElement('dialog')
    dialog.id = 'daily'
    dialog.setAttribute('aria-label', '导出每日热榜')
    dialog.innerHTML = '<div class="bar"><div class="tools"><button>公众号</button><button>小红书</button><button class="close">关闭</button></div><div class="tools actions"><button></button><button></button><span class="status" role="status"></span></div></div><div class="content"></div>'
    document.body.append(dialog)
    const [wechat, red, close, copyBtn, download] = dialog.querySelectorAll('button')
    const content = dialog.querySelector('.content'), status = dialog.querySelector('.status')
    const png = canvas => new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject()))
    const lines = rows.map((r,i) => number(i+1) + ' ' + r.title).join('\n')
    const post = article(rows, day)
    function switchTo(xhs) {
      wechat.setAttribute('aria-pressed', !xhs)
      red.setAttribute('aria-pressed', xhs)
      copyBtn.textContent = xhs ? '复制文案' : '复制公众号稿'
      download.textContent = xhs ? '下载图文包' : '下载 HTML'
      status.textContent = xhs ? day + ' · 点击卡片可单独保存' : '发布前请核对原文和平台链接'
      dialog.scrollTop = 0
      const cards = []
      if (xhs) {
        const pre = document.createElement('pre'), grid = document.createElement('div')
        pre.textContent = lines
        grid.className = 'cards'
        content.replaceChildren(pre, grid)
        rows.forEach((r,i) => {
          const btn = document.createElement('button'), canvas = card(r,i+1,day,rows.length)
          cards.push(canvas)
          btn.setAttribute('aria-label','下载第' + (i+1) + '张')
          btn.append(canvas)
          btn.onclick = async () => save(day + '-' + number(i+1) + '.png', await png(canvas))
          grid.append(btn)
        })
      } else content.replaceChildren(post)
      copyBtn.onclick = async () => {
        const plain = xhs ? lines : Array.from(post.children, n => n.textContent + (n.href ? ' ' + n.href : '')).join('\n')
        try {
          if (xhs) await navigator.clipboard.writeText(plain)
          else await navigator.clipboard.write([new ClipboardItem({
            'text/plain': new Blob([plain], {type:'text/plain'}),
            'text/html': new Blob([post.outerHTML], {type:'text/html'})
          })])
          status.textContent = '已复制'
        } catch {
          getSelection().selectAllChildren(content.firstChild)
          status.textContent = '已选中，请手动复制'
        }
      }
      download.onclick = async () => {
        if (!xhs) return save(day + '-wechat.html', new Blob(['<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Oscholar ' + day + '</title><body style="max-width:680px;margin:auto;padding:20px">' + post.outerHTML], {type:'text/html'}))
        try {
          const files = [['caption.txt', new Blob([lines])]]
          for (const [i,canvas] of cards.entries()) files.push([number(i+1)+'.png', await png(canvas)])
          save(day + '-xiaohongshu.zip', await archive(files))
        } catch { status.textContent = '打包失败，请单张保存' }
      }
    }
    wechat.onclick = () => switchTo(false)
    red.onclick = () => switchTo(true)
    close.onclick = () => dialog.close()
    dialog.onclose = () => dialog.remove()
    switchTo(false)
    dialog.showModal()
  })
})()
