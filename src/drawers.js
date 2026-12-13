import { watch } from 'vue'

// Wysuwane menu na telefonie: przesunięcie palcem w prawo wysuwa z lewej zakładki,
// w lewo – z prawej menu gry. Menu podąża za palcem; po puszczeniu otwiera się albo wraca.
// Tryb włącza się tylko na wąskim ekranie dotykowym (DRAWER_MQ), na komputerze nic się nie zmienia.
// Stan: ui.mobile (czy tryb jest włączony), ui.drawer – null | 'tabs' | 'menu'.
export const DRAWER_MQ = '(max-width: 899px) and (pointer: coarse)'
const MIN = 50 // tyle pikseli trzeba przesunąć, żeby otworzyć/zamknąć menu
const HINT_KEY = 'kolony-vibe-swipe-hint'

// gesty nie zaczynają się na elementach, które same obsługują ruch palca w poziomie
// (suwaki, uchwyty przeciągania, przewijane w poziomie drzewo technologii) ani na ekranach nakładki
const BLOCK = 'input, select, textarea, .drag, .tpop, .overlay, .tw, .consent'
function blocked(el) {
  if (!el || !el.closest) return true
  if (el.closest(BLOCK)) return true
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 1) {
      const o = getComputedStyle(n).overflowX
      if (o === 'auto' || o === 'scroll') return true
    }
  }
  return false
}

export function setupDrawers(ui) {
  const html = document.documentElement
  const mq = window.matchMedia ? window.matchMedia(DRAWER_MQ) : null
  const sync = () => { ui.mobile = !!(mq && mq.matches); if (!ui.mobile) ui.drawer = null }
  sync()
  if (mq) mq.addEventListener ? mq.addEventListener('change', sync) : mq.addListener(sync)
  try { ui.swipeHint = !localStorage.getItem(HINT_KEY) } catch (e) { ui.swipeHint = false }

  watch(() => [ui.mobile, ui.drawer], ([m, d]) => {
    html.classList.toggle('drawers', m)
    if (d) html.dataset.drawer = d; else delete html.dataset.drawer
    // pierwsze otwarcie menu: wskazówka o gestach nie jest już potrzebna
    if (d && ui.swipeHint) { ui.swipeHint = false; try { localStorage.setItem(HINT_KEY, '1') } catch (e) { /* brak zapisu */ } }
  }, { immediate: true })
  // otwarcie dowolnego ekranu (ustawienia, zapisy…) chowa wysunięte menu
  watch(() => ui.screen, s => { if (s) ui.drawer = null })

  const el = k => document.querySelector(k === 'tabs' ? '.main .tabs' : '.sidemenu')
  let g = null // trwający gest: { x, y, dir: null | 'h' | 'v', k – które menu, open – czy było otwarte, w – szerokość }

  const place = (k, p) => {
    const e = el(k); if (!e) return
    e.style.transition = 'none'
    e.style.transform = 'translateX(' + ((k === 'tabs' ? -1 : 1) * (1 - p) * 100) + '%)'
  }
  const release = k => { const e = el(k); if (e) { e.style.transition = ''; e.style.transform = '' } }

  window.addEventListener('touchstart', e => {
    g = null
    if (!ui.mobile || ui.screen || e.touches.length !== 1) return
    // przy otwartym menu gest musi zacząć się na nim albo na przyciemnieniu obok
    if (!ui.drawer && blocked(e.target)) return
    const p = e.touches[0]
    g = { x: p.clientX, y: p.clientY, dir: null, k: ui.drawer, open: !!ui.drawer, w: 0, dx: 0 }
  }, { passive: true })

  window.addEventListener('touchmove', e => {
    if (!g || g.dir === 'v') return
    const p = e.touches[0], dx = p.clientX - g.x, dy = p.clientY - g.y
    if (!g.dir) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return
      g.dir = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'
      if (g.dir === 'v') return
      // zamknięte: w prawo – zakładki, w lewo – menu; otwarte: tylko ruch w stronę zamknięcia
      if (!g.open) g.k = dx > 0 ? 'tabs' : 'menu'
      else if ((g.k === 'tabs') !== (dx < 0)) { g = null; return }
      const d = el(g.k); g.w = d ? d.offsetWidth : 300
    }
    if (e.cancelable) e.preventDefault()
    g.dx = dx
    const sign = g.k === 'tabs' ? 1 : -1
    const p0 = g.open ? 1 : 0, prog = Math.max(0, Math.min(1, p0 + sign * dx / g.w))
    place(g.k, prog)
  }, { passive: false })

  const end = () => {
    if (!g || g.dir !== 'h') { g = null; return }
    const { k, open, dx } = g; g = null
    release(k)
    const toward = (k === 'tabs') === (dx > 0) // ruch w stronę otwarcia tego menu
    if (Math.abs(dx) >= MIN) ui.drawer = toward ? k : null
    else ui.drawer = open ? k : null
  }
  window.addEventListener('touchend', end)
  window.addEventListener('touchcancel', () => { if (g && g.k) release(g.k); g = null })
}

export const openDrawer = (ui, k) => { ui.drawer = k }
export const closeDrawer = ui => { ui.drawer = null }
