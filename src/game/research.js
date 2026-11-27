import { TECH, techReady, techReqs } from './constants.js'
import { techAvail } from './scenarios.js'

// Kolejka badań: s.rs – badany projekt, s.rq – technologie czekające w kolejce.

// stan technologii: done / active / queued / ready (można badać) / locked (brak wymagań)
export function techState(s, k) {
  if (s.tech[k]) return 'done'
  if (s.rs === k) return 'active'
  if ((s.rq || []).includes(k)) return 'queued'
  return techReady(s, k) ? 'ready' : 'locked'
}

// technologię można dodać do kolejki, jeśli każde jej wymaganie jest odkryte, badane albo już w kolejce
export function canQueue(s, k) {
  if (!techAvail(s, k)) return false
  const st = techState(s, k)
  if (st === 'done' || st === 'active' || st === 'queued') return false
  const planned = new Set([s.rs, ...(s.rq || [])])
  return techReqs(s, k).every(r => s.tech[r] || planned.has(r))
}

// jeśli nic nie jest badane, bierze pierwszą technologię z kolejki, której wymagania są już odkryte
export function nextResearch(s) {
  if (s.rs) return
  const i = (s.rq || []).findIndex(k => techReady(s, k))
  if (i >= 0) s.rs = s.rq.splice(i, 1)[0]
}

export function queueTech(s, k) {
  if (!canQueue(s, k)) return false
  if (!s.rq) s.rq = []
  s.rq.push(k)
  nextResearch(s)
  return true
}

// usuwa technologię z kolejki razem z technologiami, które od niej zależą
export function unqueueTech(s, k) {
  const drop = new Set([k])
  let changed = true
  while (changed) {
    changed = false
    for (const q of s.rq) if (!drop.has(q) && TECH[q].req.some(r => drop.has(r))) { drop.add(q); changed = true }
  }
  s.rq = s.rq.filter(q => !drop.has(q))
  if (drop.has(s.rs)) { s.rs = null; nextResearch(s) }
}

// zaczyna badać od razu (postęp poprzedniego projektu zostaje, a on sam wraca na początek kolejki)
export function researchNow(s, k) {
  if (!techReady(s, k) || s.tech[k] || s.rs === k) return false
  s.rq = (s.rq || []).filter(q => q !== k)
  if (s.rs) s.rq.unshift(s.rs)
  s.rs = k
  return true
}

// głębokość w drzewie: 0 dla technologii bez wymagań, potem 1 + najgłębsze wymaganie
export function techDepth(k) {
  const r = TECH[k].req
  return r.length ? 1 + Math.max(...r.map(techDepth)) : 0
}

// Stan przycisku TECHNOLOGIE (od najważniejszego): nolab – brak laboratorium (przycisk nieaktywny),
// done – wszystko zbadane, nosci – laboratoriom brakuje naukowców, idle – nic nie jest badane; null – w porządku
// Stan przycisku TECHNOLOGIE: 'nolab' – brak laboratorium (nieaktywny), 'done' – wszystko zbadane (zielony),
// 'nosci' – w laboratoriach nie pracuje żaden naukowiec (czerwony), 'idle' – brak projektu (żółty),
// 'fewsci' – naukowców za mało, ale ktoś bada (żółty), null – wszystko w porządku
export function techTabState(s, c) {
  if (!(s.b.lab > 0)) return 'nolab'
  if (Object.keys(TECH).every(k => !techAvail(s, k) || s.tech[k])) return 'done'
  if ((c.wCap.lab || 0) > 0.5 && (c.specA.lab || 0) < 0.5) return 'nosci'
  if (!s.rs) return 'idle'
  if (labMissing(c) > 0) return 'fewsci'
  return null
}
// ilu naukowców brakuje w laboratoriach (do opisu stanu 'fewsci')
export const labMissing = c => Math.max(0, Math.ceil((c.wCap.lab || 0) - (c.specA.lab || 0) - 0.5))
// kolor stanu – ten sam na przycisku TECHNOLOGIE i w statusie w zakładce
export const TECH_STATE_CLS = { done: 'pos', nosci: 'neg', idle: 'warn', fewsci: 'warn' }
