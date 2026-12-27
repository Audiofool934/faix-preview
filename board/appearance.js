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
      // Before opening, offsetWidth is zero. Hidden WebViews may suspend animation frames.
      queueMicrotask(() => {
        if (panel.matches(':popover-open')) place()
        else requestAnimationFrame(() => {
          if (panel.matches(':popover-open')) place()
        })
      })
    }
  })
  // The palette is non-modal. Let Tab reach the next control without leaving it covered.
  document.addEventListener('focusin', (e) => {
    if (panel.matches(':popover-open') && e.target !== button && !panel.contains(e.target))
      panel.hidePopover()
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
