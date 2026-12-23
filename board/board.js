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

async function refresh() {
  if (document.hidden || !getSelection().isCollapsed) return
  try {
    const reply = await fetch(location.pathname, { cache: 'no-store' })
    if (!reply.ok) return
    const page = new DOMParser().parseFromString(await reply.text(), 'text/html')
    const next = page.querySelector('main')
    if (!next || next.dataset.built === main().dataset.built) return
    for (const open of document.querySelectorAll('details[open]')) {
      const same = next.querySelector(`#${CSS.escape(open.id)}`)
      if (same) same.open = true
    }
    const y = scrollY
    main().replaceWith(next)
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
