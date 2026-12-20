const form = document.querySelector('#filters')
// Carry the reading position only on a same-tab trip. The fragment never goes
// to the server. Consume it before the reader copies or bookmarks the URL.
const incoming = location.hash.startsWith('#resume=')
const reading = incoming
  ? Object.fromEntries(new URLSearchParams(location.hash.slice(1)))
  : history.state?.reading
const story = form && reading && document.getElementById(reading.resume)
if (incoming) {
  const url = new URL(location.href)
  url.hash = story?.matches('article') ? story.id : ''
  history.replaceState({reading}, '', url)
}

function follow(event, link, snapshot) {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey || link.target) return
  const url = new URL(link.href)
  url.hash = new URLSearchParams(snapshot)
  event.preventDefault()
  if (form) history.replaceState({reading: snapshot}, '')
  location.assign(url)
}

if (!form && reading) {
  for (const link of document.querySelectorAll('a[href^="../../today/#"]')) {
    if (link.hash === '#' + reading.resume) {
      link.addEventListener('click', event => follow(event, link, reading))
    }
  }
}

if (form) {
  const toggle = document.querySelector('#toggle')
  const input = form.querySelector('input')
  const stories = [...document.querySelectorAll('article')]
  const texts = stories.map(a => (a.textContent+' '+a.dataset.original).toLowerCase())
  const filters = [...form.querySelectorAll('select')]
  for (const select of filters) {
    const labels = new Set(stories.map(a => a.dataset[select.id]))
    for (const name of labels) select.add(new Option(name,name))
  }

  for (const link of document.querySelectorAll('article a.more')) {
    const origin = link.closest('article')
    link.addEventListener('click', event => follow(event, link, {
      resume: origin.id,
      top: Math.round(origin.getBoundingClientRect().top),
      open: form.hidden ? '0' : '1',
      q: input.value,
      topic: form.querySelector('#topic').value,
      source: form.querySelector('#source').value,
    }))
  }

  function filter() {
    const terms = input.value.trim().toLowerCase().split(/\s+/)
    let count = 0
    stories.forEach((a,i) => {
      a.hidden = filters.some(s => s.value && s.value !== a.dataset[s.id]) ||
        terms.some(word => !texts[i].includes(word))
      if (!a.hidden) count++
    })
    document.body.classList.toggle('searching', count !== stories.length)
    for (const box of document.querySelectorAll('.chapter,.primary,.secondary,.front')) {
      box.hidden = !box.querySelector('article:not([hidden])')
    }
    for (const link of document.querySelectorAll('nav a[href^="#"]')) {
      link.hidden = document.getElementById(link.hash.slice(1)).hidden
    }
    form.querySelector('output').textContent = count+' / '+stories.length
    document.querySelector('#empty').hidden = count !== 0
  }
  function changed() {
    if (history.state?.reading) history.replaceState(null, '')
    filter()
  }
  function reset() {
    input.value = ''
    filters.forEach(s => s.value = '')
    changed()
  }
  function locate() {
    const target = document.getElementById(location.hash.slice(1))
    if (target?.hidden && target.matches('article,.chapter')) {
      reset()
      target.scrollIntoView()
    }
  }
  toggle.hidden = false
  toggle.onclick = () => {
    form.hidden = !form.hidden
    toggle.setAttribute('aria-expanded', !form.hidden)
    if (form.hidden) reset()
    else input.focus()
  }
  form.onreset = event => { event.preventDefault(); reset() }
  form.onsubmit = event => event.preventDefault()
  form.oninput = changed
  form.onkeydown = event => {
    if (event.key === 'Escape') { toggle.click(); toggle.focus() }
  }
  if (story?.matches('article')) {
    form.hidden = reading.open !== '1'
    toggle.setAttribute('aria-expanded', !form.hidden)
    if (!form.hidden) {
      input.value = reading.q || ''
      for (const select of filters) {
        select.value = reading[select.id] || ''
        if (select.selectedIndex < 0) select.selectedIndex = 0
      }
    }
  }
  filter()
  window.addEventListener('hashchange', locate)
  window.addEventListener('pageshow', async event => {
    if (event.persisted) return // The back/forward cache retains the live page.
    if (!story?.matches('article')) return locate()
    if (story.hidden) reset()
    await document.fonts.ready
    if (!history.state?.reading) return
    const top = Number(reading.top)
    if (top < innerHeight && top + story.offsetHeight > 0) {
      window.scrollBy(0, story.getBoundingClientRect().top - top)
    } else story.scrollIntoView()
  })
}
