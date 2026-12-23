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
  const rows = [...section.querySelectorAll('li')].map((x, i) => `${i + 1}. ${text(x, '.t')}\n${link(x)}`)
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
  const slug = url.searchParams.get('topic')
  const sub = url.searchParams.get('sub')
  const selected = [...nav.children].find(a => a.dataset.topic === slug) || nav.firstElementChild
  for (const a of nav.children) {
    if (a === selected) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  }
  const panel = root.querySelector('#topic-board')
  const general = root.querySelector('#general')
  const groups = [...root.querySelectorAll('[data-group]')]
  const group = groups.find(g => g.dataset.group === selected.dataset.topic)
  for (const g of groups) g.hidden = g !== group || g.children.length < 2
  panel.hidden = !group
  general.hidden = Boolean(group)
  const pair = panel.querySelector('.pair')
  pair.replaceChildren()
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

async function refresh() {
  if (document.hidden || !getSelection().isCollapsed) return
  try {
    const reply = await fetch(location.pathname, { cache: 'no-store' })
    if (!reply.ok) return
    const page = new DOMParser().parseFromString(await reply.text(), 'text/html')
    const next = page.querySelector('main')
    if (!next || next.dataset.built === main().dataset.built) return
    showTopic(next, new URL(location.href))
    for (const open of document.querySelectorAll('details[open]')) {
      const same = next.querySelector(`#${CSS.escape(open.id)}`)
      if (same) same.open = true
    }
    const y = scrollY
    main().replaceWith(next)
    alignTopicLinks()
    const stamp = '.top-bar .data, .top-bar .data'
    const updated = page.querySelector(stamp)
    if (updated) document.querySelector(stamp)?.replaceWith(updated)
    scrollTo(0, y)
  } catch {
    // Offline: keep the current boards and try again later.
  }
}
setInterval(refresh, 5 * 60 * 1000)
document.addEventListener('visibilitychange', refresh)
