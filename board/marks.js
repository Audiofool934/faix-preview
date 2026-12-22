// Marks live in this browser only. The desk writes them and the big screen reads them.
const KEY = 'faix-board-lab-marks'
const NAMES = { go: '要发', done: '已发', no: '不要' }
function marks() { try { return JSON.parse(localStorage.getItem(KEY)) ?? {} } catch { return {} } }
function setMark(key, value) {
  const all = marks()
  if (all[key]?.mark === value) delete all[key]
  else all[key] = { mark: value, at: Date.now() }
  try { localStorage.setItem(KEY, JSON.stringify(all)) } catch { return false }
  return true
}
