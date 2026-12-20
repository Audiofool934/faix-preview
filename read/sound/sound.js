const field = document.getElementById('fixed')
function recalculate() {
  const n = field.valueAsNumber
  const cells = { value:n, saved:n, gain:n, lost:303+n, new:303+n, kept:126-n, both:207-n }
  for (const [name, count] of Object.entries(cells)) {
    document.getElementById(name).textContent = count
  }
}
field.disabled = false
field.addEventListener('input', recalculate)
document.querySelector('#stops').hidden = false
for (const button of document.querySelectorAll('#stops button')) {
  button.addEventListener('click', () => {
    field.value = button.value
    recalculate()
  })
}
recalculate()
