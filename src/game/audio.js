import { reactive } from 'vue'

export const audio = reactive({ sound: true })
let actx = null

// kontekst dźwięku powstaje przy pierwszym kliknięciu (wymóg przeglądarek); używają go efekty i muzyka
export function initAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return }
  try { actx = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { /* brak dźwięku */ }
}
export const audioCtx = () => actx

// zgaszony ekran, przełączona karta albo zminimalizowana przeglądarka: wstrzymaj dźwięk (muzykę i efekty);
// po powrocie gra dalej od miejsca, w którym przerwała (zatrzymany kontekst zatrzymuje też czas muzyki)
export function onVisibility(hidden) {
  if (!actx) return
  if (hidden) { if (actx.state === 'running') actx.suspend() }
  else if (actx.state === 'suspended') actx.resume()
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => onVisibility(document.hidden))

// Efekty dźwiękowe idą przez wspólny ogranicznik głośności: gdy kilka dźwięków zagra naraz (np. dźwięk tury,
// ukończona budowa i zdarzenie tego samego dnia), ich suma nie jest głośniejsza od pojedynczego dźwięku.
// Ten sam dźwięk wywołany kilka razy w jednej chwili (np. kilka budów naraz) gra tylko raz.
const VOL = 0.04, SAME_MS = 50
let fxOut = null, last = {}
function fxBus() {
  if (fxOut) return fxOut
  const lim = actx.createDynamicsCompressor()
  lim.threshold.value = -26; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08
  lim.connect(actx.destination)
  return (fxOut = lim)
}

export function beep(f, d) {
  if (!audio.sound || !actx) return
  const now = Date.now()
  if (last[f] && now - last[f] < SAME_MS) return
  last[f] = now
  try {
    const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime
    o.type = 'square'; o.frequency.value = f
    // obwiednia zaczepiona w czasie startu – bez tego wygaszanie potrafiło się nie wykonać i dźwięk był głośniejszy
    g.gain.setValueAtTime(VOL, t0)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d)
    o.connect(g); g.connect(fxBus()); o.start(t0)
    o.stop(t0 + d + 0.02)
  } catch (e) { /* ignoruj */ }
}
