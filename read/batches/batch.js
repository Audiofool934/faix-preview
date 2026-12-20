(() => {
  const figure = document.querySelector('figure')
  const cpu = document.getElementById('cpu')
  const extra = document.getElementById('overhead')
  const wait = document.getElementById('wait')
  const gpu = Number(figure.dataset.whole)
  const half = Number(figure.dataset.half)
  const bars = figure.querySelectorAll('.track i')

  function render() {
    const c = cpu.valueAsNumber
    const h = extra.valueAsNumber
    const first = half + h + (wait.checked ? half : 0)
    const next = Math.max(first + c, half * 2 + h)
    const whole = gpu + 2 * c
    const split = next + c
    const scale = Math.max(whole, split)
    const saved = whole - split
    const common = wait.checked ? 0 : Math.min(half, c)
    document.getElementById('idle').textContent = 'CPU 和 GPU 同时工作了 ' + common + ' 微秒'
    document.getElementById('delay').hidden = !h
    const spans = [
      [0, gpu], [gpu, c], [gpu + c, c],
      [0, half], [half, h], [half + h, half], [first, c], [next, c]
    ]
    bars.forEach((bar, index) => {
      const [start, duration] = spans[index]
      bar.style.left = start * 100 / scale + '%'
      bar.style.width = duration * 100 / scale + '%'
    })
    for (const slider of [cpu, extra]) {
      const value = slider.value + ' 微秒'
      slider.setAttribute('aria-valuetext', value)
      document.getElementById(slider.id + '-time').textContent = value
    }
    document.querySelector('#whole h3 span').textContent = (whole / 1000).toFixed(3) + ' 毫秒'
    document.querySelector('#split h3 span').textContent = (split / 1000).toFixed(3) + ' 毫秒'
    document.getElementById('result').textContent = saved ?
      '拆批' + (saved > 0 ? '提前 ' : '晚了 ') + Math.abs(saved) + ' 微秒交付。' : '两种方案同时交付。'
  }
  figure.addEventListener('input', render)
  figure.querySelector('button').addEventListener('click', () => {
    cpu.value = cpu.defaultValue
    extra.value = extra.defaultValue
    wait.checked = false
    render()
  })
  figure.querySelector('fieldset').hidden = false
  render()
})()
