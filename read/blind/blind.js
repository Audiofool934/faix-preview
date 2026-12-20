(() => {
  const results = JSON.parse(document.querySelector('#answers').textContent)
  const menu = document.querySelector('#group')
  results['00'].forEach((_, i) => menu.add(new Option('第 ' + (i + 1) + ' 组', i)))
  function update() {
    const n = menu.value
    for (const cell of document.querySelectorAll('[data-cell]')) {
      const rows = results[cell.dataset.cell]
      const points = n === 'all' ? rows.flat() : rows[Number(n)]
      cell.querySelector('strong').textContent = points.filter(Boolean).length + ' / ' + points.length
      cell.querySelector('.grid').replaceChildren(...points.map(hit => {
        const dot = document.createElement('i')
        if (hit) dot.className = 'hit'
        return dot
      }))
    }
    document.querySelector('#count').textContent = n === 'all' ? '每种条件 96 题' : '每种条件 12 题'
  }
  menu.addEventListener('change', update)
  document.querySelector('#controls').hidden = false
})()
