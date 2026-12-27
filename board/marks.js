// Marks live in this browser only. The desk writes them and the big screen reads them.
const KEY = 'faix-board-lab-marks'
const NAMES = { go: '要发', done: '已发', no: '不要' }
function readMarks() {
  const all = JSON.parse(localStorage.getItem(KEY) ?? '{}')
  if (!all || typeof all !== 'object' || Array.isArray(all)) throw Error('标记格式异常')
  return all
}
function marks() {
  try {
    const all = readMarks()
    for (const [key, entry] of Object.entries(all)) {
      if (typeof entry?.mark !== 'string' || !Object.hasOwn(NAMES, entry.mark)) delete all[key]
    }
    return all
  } catch { return {} }
}
function setMark(key, value) {
  try {
    const all = readMarks()
    if (all[key]?.mark === value) delete all[key]
    else all[key] = { mark: value, at: Date.now() }
    localStorage.setItem(KEY, JSON.stringify(all))
    return true
  } catch { return false }
}

async function copyDraftText(text) {
  let ok = true
  try { await navigator.clipboard.writeText(text) } catch {
    const field = document.createElement('textarea'), focus = document.activeElement
    field.value = text
    field.readOnly = true
    field.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
    document.body.append(field)
    try { field.select(); ok = document.execCommand('copy') }
    catch { ok = false }
    finally { field.remove(); focus?.focus({preventScroll:true}) }
  }
  return ok
}

// Number only the drafts included in this copy, in clipboard order.
function confirmGroupCopy(fields) {
  if (!fields.length) return false
  const stale = fields.flatMap((t, i) => t.hasAttribute('data-stale') ? [i + 1] : [])
  return !stale.length || window.confirm(
    `本次群消息中，第 ${stale.join('、')} 条的编辑稿尚未与当前原稿核对。\n仍要复制全部消息吗？取消后可到选题台核对。`
  )
}
