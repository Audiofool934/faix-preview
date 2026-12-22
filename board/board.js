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
    const ok = document.execCommand('copy')
    box.remove()
    return ok
  }
}
document.addEventListener('click', async (e) => {
  const button = e.target.closest('button[data-copy]')
  if (!button) return
  const form = button.dataset.copy
  const ok = await copy(form === 'board' ? board(button.closest('section')) : line(button.closest('li'), form))
  const label = (button.dataset.label ??= button.textContent)
  button.textContent = ok ? '已复制' : '复制失败'
  button.classList.toggle('done', ok)
  setTimeout(() => {
    button.textContent = label
    button.classList.remove('done')
  }, 1500)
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
    document.querySelector('.top-bar .data').replaceWith(page.querySelector('.top-bar .data'))
    scrollTo(0, y)
  } catch {
    // Offline: keep the current boards and try again later.
  }
}
setInterval(refresh, 5 * 60 * 1000)
document.addEventListener('visibilitychange', refresh)
