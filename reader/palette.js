// Apply paper and ink before the first paint, including when returning from another page.
window.Palette = (() => {
  const root = document.documentElement
  const key = 'faix.appearance.v1'
  const system = matchMedia('(prefers-color-scheme: dark)')
  const presets = {
    light: ['#ffffff', '#1f1f1d', '#b23c1c'],
    paper: ['#f6f0e3', '#302921', '#99401d'],
    sage: ['#e4eee6', '#1f352e', '#12614d'],
    dusk: ['#182633', '#e3ebf5', '#95c9fa'],
    dark: ['#191919', '#e9e9e6', '#ff9c7a'],
  }
  const valid = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
  function load() {
    let saved, old
    try {
      old = localStorage.getItem('faix.feed.theme')
      saved = JSON.parse(localStorage.getItem(key))
    } catch {}
    const choice = saved?.choice ?? old
    const custom = saved?.custom
    return {
      choice: [...Object.keys(presets), 'custom'].includes(choice) ? choice : 'system',
      custom:
        Array.isArray(custom) && custom.length === 3 && custom.every(valid)
          ? custom
          : [...presets.paper],
    }
  }
  let state = load()
  function rgb(hex) {
    return hex
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16))
  }
  function mix(a, b, t) {
    const end = rgb(b)
    return (
      '#' +
      rgb(a)
        .map((n, i) =>
          Math.round(n + (end[i] - n) * t)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    )
  }
  function lum(hex) {
    return rgb(hex).reduce((s, n, i) => {
      const x = n / 255
      return s + [0.2126, 0.7152, 0.0722][i] * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
    }, 0)
  }
  function ratio(a, b) {
    const x = lum(a) + 0.05,
      y = lum(b) + 0.05
    return Math.max(x / y, y / x)
  }
  // Keep the chosen background. If necessary correct lightness, retaining the tint.
  function colors(id) {
    if (id === 'system') id = system.matches ? 'dark' : 'light'
    const [bg, text, color] = id === 'custom' ? state.custom : presets[id]
    const dark = ratio(bg, '#ffffff') > ratio(bg, '#000000')
    const limit = dark ? '#ffffff' : '#000000'
    function legible(c, target = 4.65) {
      if (ratio(c, bg) >= target) return c
      let low = 0,
        high = 1
      for (let i = 0; i < 10; i++) {
        const mid = (low + high) / 2
        if (ratio(mix(c, limit, mid), bg) < target) low = mid
        else high = mid
      }
      return mix(c, limit, high)
    }
    const ink = legible(text, 7)
    const accent = legible(color)
    return {
      bg,
      ink,
      accent,
      dark,
      muted: legible(mix(bg, ink, 0.59), 5.2),
      secondary: legible(dark ? '#86cfce' : '#006565'),
      line: mix(bg, ink, 0.15),
      side: mix(bg, ink, 0.045),
      hover: mix(bg, ink, 0.075),
      sel: mix(bg, ink, 0.11),
      mark: mix(bg, accent, 0.24),
    }
  }
  function apply() {
    const c = colors(state.choice)
    root.dataset.theme = c.dark ? 'dark' : 'light'
    root.dataset.palette = state.choice
    root.style.colorScheme = root.dataset.theme
    for (const [k, v] of Object.entries(c)) if (k !== 'dark') root.style.setProperty('--faix-' + k, v)
    document.dispatchEvent(new Event('faix-palette'))
  }
  function set(choice, custom = state.custom) {
    state = { choice, custom }
    try {
      localStorage.setItem(key, JSON.stringify(state))
    } catch {}
    apply()
  }
  function sync() {
    state = load()
    apply()
  }
  addEventListener('storage', (e) => {
    if (e.key === key || !e.key) sync()
  })
  addEventListener('pageshow', (e) => {
    if (e.persisted) sync()
  })
  system.addEventListener('change', () => {
    if (state.choice === 'system') apply()
  })
  apply()
  return {
    colors,
    set,
    valid,
    get state() {
      return state
    },
  }
})()
