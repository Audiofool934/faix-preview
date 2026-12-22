const tip = document.getElementById('tip')
document.addEventListener('pointerover', (e) => {
  const d = e.target.closest('.strip i')
  tip.hidden = !d
  if (!d) return
  tip.textContent = `${d.dataset.at} ${d.dataset.by}，${d.dataset.likes} 赞。${d.dataset.text}`
  const r = d.getBoundingClientRect()
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left)) + 'px'
  tip.style.top = (r.bottom + tip.offsetHeight + 12 > innerHeight ? r.top - tip.offsetHeight - 8 : r.bottom + 8) + 'px'
})
addEventListener('scroll', () => (tip.hidden = true), { passive: true })

// The desk decision wins over the suggestion.
function paint() {
  const all = marks()
  document.querySelectorAll('.v').forEach((v) => {
    v.dataset.says ??= v.textContent
    const m = all[v.dataset.key]?.mark
    v.textContent = m ? NAMES[m] : v.dataset.says
    v.classList.toggle('set', !!m)
  })
}
addEventListener('storage', paint)
paint()
