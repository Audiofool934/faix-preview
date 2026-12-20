// Each URL identifies a published story. Never include a reader's search state.
for (const article of document.querySelectorAll('article[id]')) {
  const link = article.querySelector('h3 a[href^="#"]')
  if (!link) continue
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'copy-url'
  button.title = '复制短讯链接'
  button.setAttribute('aria-label', '复制链接 · ' + link.textContent)
  button.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M9 15l6-6M8 10l-3 3a4.2 4.2 0 0 0 6 6l3-3M16 14l3-3a4.2 4.2 0 0 0-6-6l-3 3"/></svg>'
  const status = document.createElement('span')
  status.role = 'status'
  article.querySelector('aside').append(button, status)
  let timer
  button.addEventListener('click', async () => {
    const url = new URL(location.pathname, location.origin)
    url.hash = article.id
    try {
      await navigator.clipboard.writeText(url.href)
      status.textContent = '已复制'
      clearTimeout(timer)
      timer = setTimeout(() => { status.textContent = '' }, 1900)
    } catch {
      window.prompt('请复制这条短讯的链接', url.href)
    }
  })
}
