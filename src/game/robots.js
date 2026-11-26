import { localize } from '../i18n.js'
import { robTotal, robOut, hangarCap, ROB_PER_SLOT } from './constants.js'
import { slotsInfo, scenarioOf } from './scenarios.js'

// Roboty: produkują je fabryki (zakładka FABRYKA), na sztuki, według celów i priorytetu – jak szkoły specjalistów.
// use – gdzie pomaga: farmy, kopalnie albo obrona; op – robot z operatorem (wymaga kolonisty), bez op – autonomiczny.
// pts – praca fabryki (pkt produkcji), mi – minerały zużyte na jednego robota, req – wymagana technologia.
// Robot z operatorem: kolonista na farmie/w kopalni pracuje z nim za dwóch (OP_BOOST), a mech wymaga żołnierza.
// Robot autonomiczny: zastępuje kolonistę na stanowisku (AUTO_EFF jego wydajności), dron broni sam.
export const ROBOTS = {
  agro: { use: 'farm', op: true, pts: 3, mi: 30 },
  agroBot: { use: 'farm', op: false, pts: 5, mi: 60, req: 'autonomy' },
  miner: { use: 'mine', op: true, pts: 3, mi: 40 },
  minerBot: { use: 'mine', op: false, pts: 5, mi: 70, req: 'autonomy' },
  mech: { use: 'def', op: true, pts: 4, mi: 60 },
  drone: { use: 'def', op: false, pts: 4, mi: 50, req: 'autonomy' }
}
export const ROB_JOBS = { farm: ['farm', 'farm2', 'kelp'], mine: ['mine', 'mine2'] }
export const OP_BOOST = 1, AUTO_EFF = 0.8, MECH_DEF = 0.3, DRONE_DEF = 0.15
// energia dziennie na robota w użyciu (z operatorem / autonomiczny)
export const ROB_EN = { op: 0.1, auto: 0.25 }
// roboty poza hangarami niszczeją: tyle robota dziennie na każdego robota bez dachu nad głową
export const ROB_ROT = 0.01

export const robCount = (s, k) => (s.rob && s.rob[k]) || 0
// zakładka ROBOTY jest aktywna, gdy kolonia ma roboty albo hangary
export const hasRobots = s => !!s && (robTotal(s) > 0 || (s.b.hangar || 0) > 0)
// czy robot ma sens w tym scenariuszu (bez kopalń – bez robotów górniczych) i czy jest odkryty
export const robInScen = (s, k) => !(ROBOTS[k].use === 'mine' && (scenarioOf(s).ban || []).includes('mine'))
export const robUnlocked = (s, k) => robInScen(s, k) && (!ROBOTS[k].req || !!s.tech[ROBOTS[k].req])

// Priorytet fabryk (s.robOrd) – fabryki robią pierwszy z listy typ poniżej celu (s.robTgt). Brakujące – na końcu.
export const robOrder = s => { const K = Object.keys(ROBOTS).filter(k => robInScen(s, k)), o = (s.robOrd || []).filter(k => K.includes(k)); return [...o, ...K.filter(k => !o.includes(k))] }
export function moveRob(s, k, before) {
  if (k === before) return false
  const o = robOrder(s).filter(x => x !== k), i = before == null ? -1 : o.indexOf(before)
  o.splice(i < 0 ? o.length : i, 0, k)
  s.robOrd = o
  return true
}
export function shiftRob(s, k, d) {
  const o = robOrder(s), i = o.indexOf(k), j = i + d
  if (i < 0 || j < 0 || j >= o.length) return false
  return moveRob(s, k, d < 0 ? o[j] : (o[j + 1] ?? null))
}
export const robTarget = (s, k) => (s.robTgt && s.robTgt[k]) || 0
export function setRobTarget(s, k, v) {
  if (!s.robTgt) s.robTgt = {}
  s.robTgt[k] = Math.max(0, Math.round(v))
}
// co fabryki teraz produkują: pierwszy odkryty typ z listy, którego jest mniej niż cel
export const robPick = s => robOrder(s).find(k => robUnlocked(s, k) && robCount(s, k) < robTarget(s, k)) ?? null

// Czy zmieści się kolejny robot: w hangarze, a poza nim – bez limitu, chyba że scenariusz ma ograniczone miejsce:
// wtedy roboty bez hangaru zajmują miejsce jak budynki (ROB_PER_SLOT robotów na jedno miejsce)
export function robRoom(s) {
  if (robTotal(s) + 1 <= hangarCap(s)) return true
  const sl = slotsInfo(s)
  if (!sl) return true
  const out = robOut(s), extra = Math.ceil((out + 1) / ROB_PER_SLOT) - Math.ceil(out / ROB_PER_SLOT)
  return sl.used + extra <= sl.max
}

// Dlaczego fabryki stoją, choć jest co robić: 'work' – brak obsady albo prądu, 'min' – brak minerałów, 'room' – brak miejsca
export function robStall(s, c) {
  const k = robPick(s)
  if (!k) return null
  if (!(c.facPts > 0.01)) return 'work'
  if (!robRoom(s)) return 'room'
  if (s.min < ROBOTS[k].mi) return 'min'
  return null
}

// Przycisk FABRYKA (jak TECHNOLOGIE): 'nofac' – brak fabryki (nieaktywny), 'stall' – fabryki stoją (czerwony),
// 'done' – wszystkie cele osiągnięte (zielony), 'idle' – brak celów, nic do roboty (żółty), null – produkcja idzie
export function facTabState(s, c) {
  if (!(s.b.factory > 0)) return 'nofac'
  if (robPick(s)) return robStall(s, c) ? 'stall' : null
  return Object.keys(ROBOTS).some(k => robUnlocked(s, k) && robTarget(s, k) > 0) ? 'done' : 'idle'
}

// Jeden dzień fabryk i hangarów. add(k, v) dopisuje do raportu.
export function tickRobots(s, c, add) {
  s.robProg = (s.robProg || 0) + (robPick(s) ? c.facPts : 0)
  let k
  while ((k = robPick(s))) {
    const R = ROBOTS[k]
    if (s.robProg < R.pts) break
    if (!robRoom(s)) { add('robNoRoom'); break }
    if (s.min < R.mi) { add('robNoMin', { _mi: R.mi, _k: k }); break }
    s.min -= R.mi; s.robProg -= R.pts
    s.rob = { ...(s.rob || {}), [k]: robCount(s, k) + 1 }
    add('robBuilt', { a: 1, [k]: 1 })
  }
  // postęp nie przechodzi na zapas – najwyżej tyle, ile kosztuje bieżący robot
  k = robPick(s)
  s.robProg = k ? Math.min(s.robProg, ROBOTS[k].pts) : 0
  // roboty bez hangaru niszczeją (losowo któregoś typu, proporcjonalnie do liczby)
  const out = robOut(s)
  if (out > 0) {
    s.robRot = (s.robRot || 0) + out * ROB_ROT
    while (s.robRot >= 1 && robTotal(s) > 0) {
      s.robRot -= 1
      let r = Math.random() * robTotal(s)
      for (const x in s.rob) { r -= s.rob[x]; if (r < 0) { s.rob[x]--; add('robRot', { a: 1 }); break } }
    }
  } else s.robRot = 0
}

// nazwy i opisy ze słowników (rob.<k>.n / .d)
localize(ROBOTS, 'rob', ['n', 'd'])
