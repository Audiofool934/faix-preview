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

// One index per edition, shared by the ranked cards, topics and recent activity.
// Follow choices and reading position stay in this browser, never in a shared link.
const eventReader = (() => {
  const pages = new WeakMap()
  const storageKey = 'faix.board.follow.v1'
  let saved = new Map(), local = true
  const el = (tag, cls, label) => {
    const node = document.createElement(tag)
    if (cls) node.className = cls
    if (label) node.textContent = label
    return node
  }
  function button(cls, label) {
    const b = el('button', cls, label)
    b.type = 'button'
    return b
  }
  function load() {
    try {
      const rows = JSON.parse(localStorage.getItem(storageKey) || '[]')
      if (Array.isArray(rows)) saved = new Map(rows.filter(x => x && typeof x.key === 'string' &&
        typeof x.title === 'string' && Number.isFinite(x.seen)).map(x => [x.key, x]))
    } catch { local = false }
  }
  load()
  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify([...saved.values()]))
      local = true
    } catch { local = false }
  }
  function address(item) {
    if (/^arxiv:\d{4}\.\d{4,5}$/.test(item.id)) return 'https://arxiv.org/abs/' + item.id.slice(6)
    if (/^\d{15,20}$/.test(item.id) && /^\w{1,15}$/.test(item.by))
      return 'https://x.com/' + item.by + '/status/' + item.id
    return ''
  }
  function source(point) {
    const a = el('a', 'trace-source', (point.date ? 'arXiv ' + point.id.slice(6) : '@' + point.by) + ' ↗')
    a.href = address(point)
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    return a
  }
  function when(point, full=false) {
    const stamp = new Date(point.at * 1000 + 28800000).toISOString()
    const day = point.date || stamp.slice(0, 10)
    const label = (full ? day : day.slice(5)).replaceAll('-', '/') + (point.date ? '' : ' ' + stamp.slice(11,16))
    const node = el('time', '', label)
    node.dateTime = point.date || new Date(point.at * 1000).toISOString()
    node.title = point.date ? '论文发表日期' : '北京时间'
    return node
  }
  function index(root) {
    if (pages.has(root)) return pages.get(root)
    const data = root.querySelector('#event-index')
    if (!data) return
    const stories = new Map(), rows = new Map(), feed = []
    let events
    try { events = JSON.parse(data.textContent) } catch { return }
    if (!Array.isArray(events)) return
    for (const event of events) {
      if (!Array.isArray(event?.points) || !event.points.length || typeof event.key !== 'string' ||
          !event.points.every(p => p && address(p) && Number.isSafeInteger(p.at) && p.at > 0 && p.at < 1e11)) continue
      for (const p of event.points) stories.set(address(p), event)
      event.last = event.points.find(p => p.id === event.latest) || event.points.at(-1)
      if (event.latest && event.last.id === event.latest && !event.last.stub && !event.last.date) feed.push(event)
    }
    // Reuse the real ranking card, including its copy actions and selected replies.
    function register(row) {
      const url = row?.querySelector('.acts a')?.href
      if (url && !rows.has(url)) rows.set(url, row)
    }
    root.querySelectorAll('#general li > details').forEach(register)
    root.querySelectorAll('template[id^="story-"]').forEach(t => register(t.content.querySelector('details')))
    feed.sort((a, b) => b.last.at - a.last.at || b.latest.localeCompare(a.latest))
    const page = {root, stories, rows, feed}
    pages.set(root, page)
    return page
  }
  function followed(event) {
    return saved.get(event.key) || [...saved.values()].find(x =>
      event.points.some(p => x.post === p.id) || event.other?.includes(x.post))
  }
  function fresh(event) {
    const mark = followed(event)
    return Boolean(mark && mark.seen < event.last.at)
  }
  function badge(page) {
    const link = page.root.querySelector('[data-updates]')
    if (!link) return
    const n = page.feed.filter(fresh).length
    link.classList.toggle('has-new', n > 0)
    link.setAttribute('aria-label', n ? '动态，关注的事件有 ' + n + ' 条更新' : '动态')
  }
  function remember(page, event, enabled) {
    const previous = followed(event)
    if (previous) saved.delete(previous.key)
    if (enabled) {
      const first = event.points.find(p => !p.stub && (p.summary || p.date)) || event.last
      saved.set(event.key, {key:event.key, post:first.id, title:first.title || event.last.title,
        seen:Math.max(previous?.seen || 0, event.last.at)})
    }
    persist()
    badge(page)
    page.changed = true
  }
  function inlineText(page, post) {
    const row = page.rows.get(address(post))
    const raw = row?.querySelector('.reader-original p:last-of-type')
    const body = raw?.dataset.verbatim ? row.querySelector('.full > .' + raw.dataset.verbatim)?.textContent :
      raw?.textContent || post.body
    const translation = post.zh ? '' : row?.querySelector('.full > .zh')?.textContent || post.translation
    return {body, translation}
  }
  function fold(control, panel, id, onChange) {
    panel.id = id
    panel.hidden = true
    control.setAttribute('aria-expanded', 'false')
    control.setAttribute('aria-controls', id)
    control.addEventListener('click', () => {
      panel.hidden = !panel.hidden
      control.setAttribute('aria-expanded', String(!panel.hidden))
      onChange(!panel.hidden)
    })
  }
  function step(page, post, current, year, present, update) {
    const item = el('li', 'trace-step')
    const line = el('div', 'trace-line')
    if (post.id === current) {
      item.classList.add('is-current')
      line.append(el('span','trace-now','本条'))
    }
    line.append(when(post, year), el('span', 'trace-role', post.role), source(post))
    if (post.basis) line.append(el('span', 'trace-basis', post.basis))
    item.append(line)
    const title = post.summary || post.title
    if (post.id !== current && title) item.append(el('p', 'trace-brief', title))
    const {body, translation} = inlineText(page, post)
    const read = post.id !== current && body
    const notes = (post.notes || []).filter(r => !present.has(address(r)))
    if (read || notes.length) {
      const label = [read && (post.date ? '原文摘要' : post.clipped ? '原文片段' : '原文'),
        notes.length && notes.length + ' 条回复'].filter(Boolean).join(' · ')
      const open = button('trace-toggle trace-read', label)
      const story = el('div', 'trace-excerpt')
      if (read) {
        if (translation && translation !== body && translation !== title) {
          story.append(el('strong', '', '中文译文'), el('p', '', translation))
        }
        const raw = el('p', '', body)
        raw.dir = 'auto'
        story.append(el('strong', '', post.date ? '原文摘要' : post.clipped ? '原文片段' : '原文'), raw)
      }
      if (notes.length) {
        story.append(el('strong', '', '@' + post.by + ' 帖下的回复'))
        for (const note of notes) {
          const block = el('div', 'trace-note')
          block.append(source(note), el('p', '', note.brief))
          story.append(block)
        }
      }
      fold(open, story, 'trace-' + post.id.replace(/[.:]/g, '-'), update)
      const close = button('trace-end', '收起 ↑')
      close.onclick = () => {
        open.click()
        open.focus({preventScroll:true})
        open.scrollIntoView({block:'nearest'})
      }
      story.append(close)
      item.append(open, story)
    }
    return item
  }
  function article(row, body, meta, update) {
    const page = index(document.querySelector('main'))
    const url = row.querySelector('.acts a')?.href
    const event = page?.stories.get(url)
    if (!event) return
    const current = event.points.find(p => address(p) === url)
    if (fresh(event) && event.latest === current.id) remember(page, event, true)
    const follow = button('trace-follow')
    function refreshFollow() {
      const on = Boolean(followed(event))
      follow.setAttribute('aria-pressed', String(on))
      follow.textContent = (on ? '已关注' : '＋ 关注事件') + (on && !local ? '（仅本页）' : '')
      follow.title = on ? '取消关注此事件' : '在「动态」中查看后续，关注只保存在此浏览器'
    }
    refreshFollow()
    follow.onclick = () => {
      remember(page, event, !followed(event))
      refreshFollow()
      update()
    }
    if (event.points.length < 2) {
      meta.append(follow)
      return
    }
    const bar = el('div','trace-bar')
    const toggle = button('trace-toggle trace-title','事件时间线')
    const count = event.points.length
    toggle.append(el('span', 'trace-count', (event.selected ? '精选 ' : '') + count + ' 条'))
    bar.append(toggle, follow)
    const panel = el('div','trace-panel')
    const list = el('ol', 'trace-list')
    list.setAttribute('aria-label','事件时间线，按发布时间排列，使用北京时间')
    const present = new Set([...body.querySelectorAll('.reply a')].map(a => a.href))
    let start = 0
    fold(toggle, panel, 'reader-timeline', expanded => {
      if (expanded) {
        start = body.closest('.reader-scroll')?.scrollTop || 0
        if (fresh(event)) remember(page, event, true)
        if (!list.childElementCount) {
          const year = new Set(event.points.map(p => when(p,true).textContent.slice(0,4))).size > 1
          for (const post of event.points) list.append(step(page,post,current.id,year,present,update))
        }
      }
      update()
    })
    const end = button('trace-end','收起时间线 ↑')
    end.onclick = () => {
      toggle.click()
      toggle.focus({preventScroll:true})
      body.closest('.reader-scroll').scrollTop = start
    }
    panel.append(list, end)
    const intro = body.querySelector('.share') || body.querySelector('.digest') || body.querySelector('.reader-original')
    if (intro) intro.after(bar, panel)
    else body.prepend(bar, panel)
  }

  // Some later posts have enough evidence to update an event without a place on a board.
  // Use the same reader contract, without inventing a translation, score or like count.
  function unranked(post) {
    const row = el('details'), head = el('summary'), body = el('div', 'full')
    const by = el('span','m')
    by.append(el('span','', '@' + post.by), ' · ', when(post))
    head.append(el('span','t',post.title), by)
    if (post.summary) {
      const digest = el('p','digest')
      digest.append(el('strong','','摘要'), post.summary)
      body.append(digest)
    }
    if (post.translation) {
      const zh = el('p','zh',post.translation)
      zh.dataset.label = '中文译文'
      body.append(zh)
    }
    const original = el('p','en',post.body)
    original.dir = 'auto'
    original.dataset.label = post.clipped ? '原文片段' : '原文'
    if (post.summary || post.translation) {
      const toggle = el('div','reader-original')
      toggle.hidden = true
      toggle.dataset.caption = original.dataset.label
      toggle.dataset.lang = 'en'
      const verbatim = el('p')
      verbatim.dir = 'auto'
      verbatim.dataset.verbatim = 'en'
      toggle.append(verbatim)
      body.append(toggle)
    }
    const copy = button('', '复制' + original.dataset.label)
    copy.dataset.copy = 'en'
    const actions = el('p','acts')
    const link = source(post)
    link.textContent = '原文'
    actions.append(link, copy)
    body.append(original, actions)
    row.append(head,body)
    return row
  }
  function entry(page, event) {
    const post = event.last
    const row = page.rows.get(address(post))?.cloneNode(true) || unranked(post)
    row.open = false
    row.id = 'event-' + post.id
    const head = row.querySelector('summary')
    head.setAttribute('aria-haspopup','dialog')
    head.querySelector('b')?.remove()
    const label = el('span','stream-detail')
    if (fresh(event)) label.append(el('span','stream-new','新进展'))
    label.append(when(post), el('span','', '@' + post.by))
    if (event.points.length > 1) {
      const n = event.points.length
      label.append(el('span','stream-count','时间线 ' + n + ' 条'))
    }
    if (post.basis) label.append(el('span','trace-basis',post.basis))
    head.prepend(label)
    const earlier = event.points.find(p => p.id !== post.id && p.summary && p.title)
    const title = head.querySelector('.t')
    let body = post.summary || post.translation
    if (!body && earlier && post.body) {
      // Describe the subject in the list without attributing an older abstract to the new post.
      title.textContent = earlier.title
      body = post.body
    }
    if (body && body !== title.textContent) head.append(el('span','stream-excerpt', body))
    const item = el('li')
    item.append(row)
    return item
  }

  function stream(page) {
    const section = el('section')
    section.id = 'updates'
    section.setAttribute('aria-label','事件动态')
    const heading = el('div','head')
    const title = el('h2','','动态')
    const filters = el('div','stream-filter')
    const query = el('input')
    query.type = 'search'
    query.placeholder = '搜事件、作者'
    query.setAttribute('aria-label','搜索本期事件和作者')
    query.autocomplete = 'off'
    query.spellcheck = false
    const status = el('p','stream-status')
    status.setAttribute('role','status')
    const list = el('ol','stream-list')
    const dormant = el('div','stream-past')
    // A five-minute refresh may swap the whole main element. Preserve the view without
    // sending a reader's search or follow list to the server or putting it in the URL.
    const previous = document.querySelector('#updates:not([hidden])')
    let mode = previous?.querySelector('[data-view][aria-pressed="true"]')?.dataset.view || 'latest'
    query.value = previous?.querySelector('input')?.value || ''
    function draw() {
      const word = query.value.trim().toLowerCase().replace(/^@/, '')
      for (const b of filters.children) b.setAttribute('aria-pressed',String(b.dataset.view === mode))
      const shown = page.feed.filter(event => {
        if (mode === 'threads' && event.points.length < 2) return false
        if (mode === 'following' && !followed(event)) return false
        return !word || event.search.includes(word)
      })
      list.replaceChildren(...shown.map(event => entry(page, event)))
      dormant.replaceChildren()
      if (mode === 'following') {
        const current = new Set(page.feed.map(event => followed(event)?.key))
        const previous = [...saved.values()].filter(mark => !current.has(mark.key) &&
          (!word || mark.title.toLowerCase().includes(word)))
        if (previous.length) {
          dormant.append(el('h3','','本期暂无新帖'))
          for (const mark of previous) {
            const line = el('p'), remove = button('', '取消关注')
            remove.onclick = () => {
              saved.delete(mark.key)
              persist()
              draw()
            }
            line.append(el('span','', mark.title), remove)
            dormant.append(line)
          }
        }
      }
      const count = shown.filter(fresh).length
      if (shown.length) status.textContent = '共 ' + shown.length + ' 条 · 按最新发帖时间排序' +
        (count ? ' · ' + count + ' 条关注有更新' : '')
      else if (word && !dormant.childElementCount) status.textContent = '没有找到匹配的事件，试试其他关键词或作者名。'
      else if (mode === 'following') status.textContent = dormant.childElementCount ?
        '关注的事件有后续时，会重新出现在这里。' : '在卡片里点「关注事件」，有后续时就能在这里看到。关注只保存在这个浏览器。'
      else status.textContent = '本期暂时没有相关进展。'
      page.changed = false
    }
    for (const [view,name] of [['latest','最新'],['threads','有进展'],['following','已关注']]) {
      const control = button('', name)
      control.dataset.view = view
      control.onclick = () => { mode = view; draw() }
      filters.append(control)
    }
    query.oninput = draw
    // The visible name already appears in the topic strip. Keep it for the reader toolbar.
    title.hidden = true
    heading.append(title, filters, query)
    const info = el('p','stream-about','时间均为北京时间。时间线可回溯更早的公开帖，内容匹配的线索会标出依据。')
    section.append(heading, status, list, dormant, info)
    page.root.querySelector('#general').before(section)
    page.draw = draw
    page.reveal = hash => {
      if (!/^#event-\d{15,20}$/.test(hash) || list.querySelector(hash)) return
      mode = 'latest'
      query.value = ''
      draw()
    }
    for (const event of page.feed) {
      event.search = event.points.map(p => [p.by,p.title,p.summary,p.date && p.id,
        inlineText(page,p).body].filter(Boolean).join(' ')).join(' ').toLowerCase()
    }
    draw()
    return section
  }

  function reconcile() {
    const page = pages.get(document.querySelector('main'))
    if (!page?.changed) return
    badge(page)
    if (page.section && !page.section.hidden) page.draw()
  }
  function mount(root, url, mine) {
    const page = index(root)
    if (!page || !page.stories.size) return false
    const nav = root.querySelector('.topic-links')
    let link = nav.querySelector('[data-updates]')
    if (!link) {
      link = el('a','','动态')
      link.dataset.updates = ''
      link.dataset.topic = 'updates'
      link.href = '?topic=updates'
    }
    if (nav.children[1] !== link) nav.firstElementChild.after(link)
    badge(page)
    const active = !mine && url.searchParams.get('topic') === 'updates'
    if (active && !page.section) page.section = stream(page)
    if (page.section) {
      page.section.hidden = !active
      if (active && page.changed) page.draw()
      if (active && url.hash) page.reveal(url.hash)
    }
    return active
  }
  window.addEventListener('storage', e => {
    if (e.key !== storageKey && e.key !== null) return
    load()
    const page = pages.get(document.querySelector('main'))
    if (!page) return
    page.changed = true
    if (!document.querySelector('#board-reader[open]')) reconcile()
  })
  return {article, mount, reconcile}
})();


// Copy buttons, and a quiet refresh that keeps the reader's place.
const main = () => document.querySelector('main')
// innerText is empty inside a closed row, so read the source text instead.
const text = (item, part) => item.querySelector(part)?.textContent.trim() ?? ''
function sources(item) {
  const original = item.querySelector('.acts a').href
  const author = item.querySelector('a[data-author-post]')
  if (!author) return [['', original]]
  return author.dataset.authorPost === 'post'
    ? [['作者帖 ', author.href], ['解读 ', original]]
    : [['作者帖 ', author.href], ['论文 ', original]]
}
const link = (item) => sources(item).map(([label, url]) => label + url).join('\n')

function line(item, form) {
  const zh = [text(item, '.t'), text(item, '.zh')].filter(Boolean).join('\n')
  const en = [text(item, '.en-title'), text(item, '.en')].filter(Boolean).join('\n')
  return [...(form === 'zh' ? [zh] : form === 'en' ? [en] : [en, zh]), link(item)].join('\n\n')
}
function board(section) {
  const rows = [...section.querySelectorAll('li')].filter(x => x.querySelector('.acts a')).map((x, i) => {
    const primary = x.querySelector('[data-author-post="post"]') || x.querySelector('.acts a')
    return `${i + 1}. ${text(x, '.t')}\n${primary.href}`
  })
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
    const previous = document.activeElement
    const parent = document.querySelector('dialog[open]') || document.body
    parent.append(box)
    box.select()
    try {
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      box.remove()
      previous?.focus({ preventScroll: true })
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
        const anchors = sources(item).map(([label, href]) => label +
          Object.assign(document.createElement('a'), { href, textContent: href }).outerHTML)
        const image = Object.assign(document.createElement('img'), { src, alt: '配图' })
        return new Blob([heading.outerHTML, paragraph.outerHTML, anchors.join('<br>'), '<br>', image.outerHTML], { type: 'text/html' })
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
  const item = button.closest('li, .reader-story')
  const result = form === 'digest'
    ? await copyDigest(item)
    : await copy(form === 'board' ? board(button.closest('section')) : line(item, form)) && '已复制'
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
  const updates = eventReader.mount(root, url, mine)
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
  general.hidden = Boolean(group || mine || updates)
  const pair = panel.querySelector('.pair')
  pair.replaceChildren()
  if (mine) return interests.draw(root, mine)
  panel.querySelector('.head p').textContent = general.querySelector('#top10 .head p').textContent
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
  announceReader(main())
}
function announceReader(root) {
  if (!window.HTMLDialogElement?.prototype.showModal) return
  for (const summary of root.querySelectorAll('li > details:not(.more) > summary')) {
    summary.setAttribute('aria-haspopup', 'dialog')
  }
}
document.addEventListener('click', e => {
  const link = e.target.closest('.topics nav a')
  if (!link || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  const url = new URL(link.href)
  if (url.href !== location.href) history.pushState(null, '', url)
  activateTopic()
})
window.addEventListener('popstate', () => {
  // Entering or leaving a reading session must not replace the originating list.
  if (!history.state?.boardReader && !document.querySelector('#board-reader[open]')) activateTopic()
})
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
    announceReader(next)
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

// Enhance only stories. The list's "more" disclosures and no-script text stay native.
;(() => {
  const story = 'li > details:not(.more)'
  function find(id) {
    if (!id) return null
    const row = document.getElementById(id)
    return row?.matches(story) && !row.closest('[hidden]') && row.querySelector('.full') ? row : null
  }
  const anchor = () => find(location.hash.slice(1))
  if (!window.HTMLDialogElement?.prototype.showModal) {
    const reveal = () => {
      const row = anchor()
      if (row) {
        row.open = true
        row.scrollIntoView({block: 'start'})
      }
    }
    reveal()
    addEventListener('hashchange', reveal)
    return
  }

  const dialog = document.createElement('dialog')
  dialog.id = 'board-reader'
  dialog.setAttribute('aria-labelledby', 'reader-title')
  dialog.innerHTML = `
    <div class="reader-bar">
      <div class="reader-steps">
        <button type="button" data-prev aria-label="上一条" aria-keyshortcuts="ArrowLeft">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>
        </button>
        <span class="reader-place" aria-live="polite" aria-atomic="true"></span>
        <button type="button" data-next aria-label="下一条" aria-keyshortcuts="ArrowRight">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
        </button>
      </div>
      <span class="reader-source"></span>
      <div class="reader-size">
        <span aria-hidden="true">A</span>
        <input type="range" min="14" max="22" step="1" value="16" aria-label="阅读字号">
        <span aria-hidden="true">A</span>
      </div>
      <button type="button" data-jump aria-label="跳到正文"><span>跳到</span>正文</button>
      <button type="button" data-close autofocus aria-label="关闭阅读器" aria-keyshortcuts="Escape">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 5.5 13 13m0-13-13 13"/></svg>
      </button>
    </div>
    <div class="reader-scroll" tabindex="0" role="region" aria-label="条目正文"></div>`
  document.body.append(dialog)
  const $ = s => dialog.querySelector(s)
  const scroll = $('.reader-scroll')
  const prev = $('[data-prev]'), next = $('[data-next]'), jump = $('[data-jump]')
  const place = $('.reader-place'), source = $('.reader-source')
  const size = $('.reader-size input'), sizeKey = 'faix.board.readerSize.v1'
  const html = document.documentElement
  let rows, origin, index, position, full, returnTo, outside, closing

  // Keep a point in the visible text, including a long paragraph that wraps differently.
  function mark() {
    if (scroll.scrollTop < 1) return null
    const box = scroll.getBoundingClientRect()
    const x = box.left + box.width * .36, y = box.top + 24
    const caret = document.caretPositionFromPoint?.(x, y)
    let point
    if (caret) {
      point = document.createRange()
      point.setStart(caret.offsetNode, caret.offset)
      point.collapse(true)
    } else point = document.caretRangeFromPoint?.(x, y)
    if (point && scroll.contains(point.startContainer) && point.getClientRects().length)
      return {point, gap:point.getBoundingClientRect().top - box.top}
    const fraction = scroll.scrollTop / Math.max(1, scroll.scrollHeight - scroll.clientHeight)
    return {fraction}
  }
  function seek(saved) {
    if (!saved) scroll.scrollTop = 0
    else if (saved.point) {
      scroll.scrollTop += saved.point.getBoundingClientRect().top - scroll.getBoundingClientRect().top - saved.gap
    } else scroll.scrollTop = saved.fraction * (scroll.scrollHeight - scroll.clientHeight)
  }
  function fullStart() {
    // On a wide screen the article may end before its first line can reach the top.
    return Math.min(full.offsetTop - 12, scroll.scrollHeight - scroll.clientHeight)
  }
  function applySize() {
    const value = size.valueAsNumber
    scroll.style.setProperty('--reader-size', value / 16 + 'rem')
    size.style.setProperty('--filled', (value - size.min) * 100 / (size.max - size.min) + '%')
    size.setAttribute('aria-valuetext', value + ' 号' + (size.value === size.defaultValue ? '（默认）' : ''))
  }
  try {
    const saved = Number(localStorage.getItem(sizeKey))
    if (Number.isInteger(saved) && saved >= size.min && saved <= size.max) size.value = saved
  } catch { /* Keep the in-page preference when storage is unavailable. */ }
  applySize()
  size.addEventListener('input', () => {
    const atStart = !jump.hidden && scroll.scrollTop > 0 && Math.abs(scroll.scrollTop - fullStart()) < 2
    const here = atStart ? null : mark()
    applySize()
    if (atStart) scroll.scrollTop = fullStart()
    else seek(here)
    updateJump()
    try { localStorage.setItem(sizeKey, size.value) } catch {}
  })

  function jumpLabel() {
    if (jump.hidden) return
    const top = full.offsetTop
    const bottom = scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 2
    const reading = scroll.scrollTop > 0 && (scroll.scrollTop >= top - 24 || bottom)
    const name = reading ? '返回上文' : '跳到正文'
    if (jump.textContent !== name) {
      jump.setAttribute('aria-label', name)
      jump.firstElementChild.textContent = name.slice(0, 2)
      jump.lastChild.textContent = name.slice(2)
    }
  }
  function updateJump() {
    if (!dialog.open) return
    jump.hidden = !full.querySelector('h3') || !$('.discussion, .trace-panel:not([hidden])') || scroll.scrollHeight <= scroll.clientHeight
    jumpLabel()
  }
  if (window.ResizeObserver) new ResizeObserver(updateJump).observe(scroll)
  scroll.addEventListener('scroll', jumpLabel, {passive:true})
  jump.addEventListener('click', () => {
    if (jump.textContent === '跳到正文') {
      returnTo = mark()
      scroll.scrollTop = fullStart()
    } else {
      seek(returnTo)
      returnTo = null
    }
    jumpLabel()
  })

  function sourceToggle(body, source) {
    // The outbound link and in-page control stay separate, including on touch screens.
    const original = body.querySelector('.reader-original')
    if (!original) return
    const same = original.querySelector('[data-verbatim]')
    if (same) same.textContent = body.querySelector('.' + same.dataset.verbatim).textContent
    original.id = 'reader-original'
    original.hidden = true
    const toggle = document.createElement('button')
    toggle.type = 'button'
    toggle.className = 'reader-toggle'
    toggle.setAttribute('aria-controls', original.id)
    toggle.setAttribute('aria-expanded', 'false')
    toggle.textContent = original.dataset.caption
    const end = document.createElement('button')
    end.type = 'button'
    end.className = 'reader-collapse'
    end.textContent = '收起' + original.dataset.caption
    end.hidden = true
    let start
    toggle.addEventListener('click', () => {
      if (original.hidden) start = scroll.scrollTop
      original.hidden = !original.hidden
      toggle.setAttribute('aria-expanded', String(!original.hidden))
      end.hidden = true
      if (!original.hidden && original.offsetHeight > scroll.clientHeight) end.hidden = false
      updateJump()
    })
    end.addEventListener('click', () => {
      toggle.click()
      toggle.focus({preventScroll:true})
      scroll.scrollTop = start
    })
    original.append(end)
    source.after(toggle)
    body.prepend(original)
    // The same-language copy stays available to copy and export without repeating it below.
    const lang = original.dataset.lang
    const duplicate = !body.querySelector('.zh') ? '.en' :
      lang === 'zh' ? '.zh' : lang === 'en' ? '.en, .en-title' : null
    if (duplicate) for (const node of body.querySelectorAll(duplicate)) node.hidden = true
  }

  function article(row) {
    // Work on a copy. Exports, topic matching and native fallback keep the original.
    const page = document.createElement('article')
    page.className = 'reader-story'
    const title = document.createElement('h2')
    title.id = 'reader-title'
    title.className = 't'
    title.setAttribute('aria-live', 'polite')
    // Keep model names and versions together when they fit, including closing punctuation.
    const parts = text(row, 'summary .t').split(/([a-z0-9]+(?:[._-][a-z0-9]+)+[，、。！？：；）】」]?)/i)
    parts.forEach((part, i) => {
      if (i % 2) title.append(Object.assign(document.createElement('span'), {textContent:part}))
      else title.append(part)
    })
    const body = row.querySelector('.full').cloneNode(true)
    const actions = body.querySelector('.acts')
    const source = actions.querySelector('a')
    const primary = actions.querySelector('[data-author-post="post"]')
    const copies = document.createElement('div')
    copies.className = 'reader-copy'
    for (const button of actions.querySelectorAll('button')) copies.append(button)
    for (const a of body.querySelectorAll('a')) a.target = '_blank'
    const meta = document.createElement('div')
    meta.className = 'reader-meta'
    const byline = row.querySelector('summary .m').cloneNode(true)
    byline.querySelector('.reply-count')?.remove()
    if (primary) {
      meta.append(primary)
      const likes = actions.querySelector('.source-likes')
      if (likes) source.append(' · ', likes)
    } else if (byline.querySelector('span')) {
      source.replaceChildren(...byline.childNodes)
      source.className = 'reader-byline'
    } else {
      // A link-only custom topic has keywords, not an attributed article.
      byline.className = 'reader-byline'
      meta.append(byline)
    }
    meta.append(actions)
    sourceToggle(body, source)
    page.append(title, meta, body)
    // Labels stay out of copied text. A custom topic may contain only a link.
    full = document.createElement('div')
    full.className = 'reader-text'
    for (const node of body.querySelectorAll('.zh, .en-title, .en')) {
      if (node.dataset.label && !node.hidden) {
        const label = document.createElement('h3')
        label.textContent = node.dataset.label
        full.append(label)
      }
      full.append(node)
    }
    const notes = body.querySelector('.discussion')
    if (notes) {
      const count = document.createElement('span')
      count.className = 'reply-total'
      count.textContent = notes.querySelectorAll('.reply').length
      notes.querySelector('strong').after(count)
    }
    const reason = body.querySelector('.why')
    body.insertBefore(full, reason)
    full.append(copies)
    eventReader.article(row, body, meta, updateJump)
    return page
  }

  function render(n) {
    index = n
    const focused = document.activeElement
    scroll.replaceChildren(article(rows[n]))
    scroll.scrollTop = 0
    returnTo = null
    place.textContent = (n+1) + ' / ' + rows.length
    prev.disabled = n === 0
    next.disabled = n === rows.length - 1
    updateJump()
    if (focused === next && next.disabled) prev.focus({preventScroll:true})
    else if (focused === prev && prev.disabled) next.focus({preventScroll:true})
    else if (dialog.open && !dialog.contains(document.activeElement)) scroll.focus({preventScroll:true})
  }

  function open(row, from = row) {
    const section = row.closest('section')
    rows = [...section.querySelectorAll(story)]
    origin = from
    source.textContent = section.id === 'top10' ? '综合榜' : text(section, '.head h2')
    position = {y:scrollY, width:innerWidth}
    render(rows.indexOf(row))
    if (!dialog.open) {
      // Keep the existing scrollbar gutter while the page is locked.
      if (innerWidth > html.clientWidth) html.classList.add('reader-gutter')
      html.classList.add('reader-open')
      dialog.showModal()
      // A hidden dialog has no scroll box. Reset again once it participates in layout.
      scroll.scrollTop = 0
      updateJump()
    }
  }
  function dismiss() {
    if (!dialog.open) return
    dialog.close()
    eventReader.reconcile()
    html.classList.remove('reader-open', 'reader-gutter')
    const trigger = find(origin.id)?.querySelector('summary')
    trigger?.focus({preventScroll:true})
    if (trigger && innerWidth !== position.width) {
      // After rotation the old pixel offset may be several screens away.
      // History traversal restores it after popstate, before the next paint.
      requestAnimationFrame(() => {
        if (!dialog.open && trigger.isConnected) trigger.scrollIntoView({block:'center'})
      })
    } else scrollTo(0, position.y)
    scroll.replaceChildren()
    rows = origin = full = returnTo = null
    closing = false
    jump.hidden = true
  }
  function close() {
    if (closing) return
    if (history.state?.boardReader && history.length > 1) {
      closing = true
      history.back()
    } else {
      if (anchor() || history.state?.boardReader) history.replaceState(null, '', location.pathname + location.search)
      dismiss()
    }
  }
  function step(delta) {
    const row = rows[index + delta]
    if (!row) return
    render(index + delta)
    const state = history.state
    if (state?.boardReader) {
      history.replaceState({...state, boardReader:{from:origin.id, id:row.id}}, '')
    } else if (anchor()) history.replaceState(state, '', '#' + row.id)
  }

  document.addEventListener('click', e => {
    const summary = e.target.closest('main li > details:not(.more) > summary')
    if (!summary || e.defaultPrevented || dialog.open) return
    const row = summary.parentElement
    if (!row.querySelector('.full')) return
    e.preventDefault()
    open(row)
    // Keep custom-topic fragments private. Back closes one session, even after ten stories.
    try {
      history.pushState({...history.state, boardReader:{from:row.id, id:row.id}}, '')
    } catch { /* The dialog also works when the host disallows history writes. */ }
  })
  prev.onclick = () => step(-1)
  next.onclick = () => step(1)
  $('[data-close]').onclick = close
  dialog.addEventListener('cancel', e => { e.preventDefault(); close() })
  dialog.addEventListener('pointerdown', e => { outside = e.target === dialog })
  dialog.addEventListener('click', e => {
    if (outside && e.target === dialog) close()
    outside = false
  })
  dialog.addEventListener('keydown', e => {
    if (e.target === size || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || !getSelection().isCollapsed) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      step(e.key === 'ArrowLeft' ? -1 : 1)
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      scroll.scrollTop = e.key === 'Home' ? 0 : scroll.scrollHeight
    } else if (['PageUp','PageDown','ArrowDown','ArrowUp'].includes(e.key)) {
      e.preventDefault()
      const distance = e.key.startsWith('Page') ? scroll.clientHeight * .88 : 48
      scroll.scrollTop += e.key.endsWith('Up') ? -distance : distance
    }
  })
  function restore() {
    if (dialog.open) dismiss()
    const saved = history.state?.boardReader
    const row = saved ? find(saved.id) : anchor()
    if (!row) return
    const from = find(saved?.from) || row
    const more = from.closest('.more')
    if (more) more.open = true
    if (!saved) from.scrollIntoView({block:'start'})
    open(row, from)
  }
  window.addEventListener('popstate', restore)
  restore()
})()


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
