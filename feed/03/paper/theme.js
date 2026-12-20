(() => {
  const key = 'faix.feed.theme'
  let choice = 'system'
  try {
    const stored = localStorage.getItem(key)
    if (stored === 'light' || stored === 'dark') choice = stored
  } catch {} // Storage may be disabled.

  function apply() {
    if (choice === 'system') delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = choice
  }

  apply()
  document.addEventListener('DOMContentLoaded', () => {
    const menu = document.querySelector('#theme')
    const buttons = menu.querySelectorAll('button')
    function syncButtons() {
      for (const button of buttons) {
        button.setAttribute('aria-pressed', button.value === choice)
      }
    }
    syncButtons()
    menu.hidden = false
    menu.addEventListener('click', event => {
      const button = event.target.closest('button')
      if (!button) return
      choice = button.value
      syncButtons()
      apply()
      try {
        if (choice === 'system') localStorage.removeItem(key)
        else localStorage.setItem(key, choice)
      } catch {} // Keep the selection for this page.
    })
  })
})()
