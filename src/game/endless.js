import { t } from '../i18n.js'
import { BLD, DAYS } from './constants.js'
import { calc } from './calc.js'
import { ensureOrders } from './orders.js'

// Cele gry bez końca (Piaskownica i inne scenariusze z endless: true). Stan w s.end:
// 1) rangi kolonii – drabina bez końca: rank (obecna ranga), warunki kolejnej rosną; awans daje kredyty i stałą premię (fx),
// 2) daniny Imperium – co TRIB_EVERY dni żądanie żywności, minerałów albo kredytów (coraz więcej);
//    nieoddana danina to kara, TRIB_LOSE nieoddanych z rzędu kończy grę,
// 3) eskalacja zagrożeń – z każdym rokiem częstsze i groźniejsze zdarzenia oraz najazdy co RAID_EVERY dni,
// 4) wynik i rekordy (localStorage) – ranga, oddane daniny, przetrwane lata, ludność, najdłuższy okres bez głodu.
export const TRIB_EVERY = 90, TRIB_LOSE = 3, RAID_EVERY = 120, RAID_WARN = 10
const RANK_PERK = ['farm', 'en', 'min', 'res', 'tax'] // premia za awans, po kolei, +5% każda
const TRIB_BASE = { food: 300, min: 200, cr: 500 }
const TRIB_KINDS = Object.keys(TRIB_BASE)

export const isEndless = s => !!(s.end)

// nazwa rangi: 6 nazw, potem „Stolica sektora II, III…”
const ROMAN = ['', '', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
export function rankName(n) {
  if (n < 5) return t('inf.rank.' + n)
  const k = n - 4
  return t('inf.rank.5') + (k > 1 ? ' ' + (ROMAN[k] || k) : '')
}

// warunki zdobycia rangi n (n ≥ 1): ludność, morale, liczba budynków – rosną z każdą rangą
export function rankReq(n) {
  return { pop: Math.round(80 * Math.pow(1.35, n)), mor: Math.min(75, 45 + 5 * n), bld: Math.round(12 * Math.pow(1.3, n)) }
}
export const bldCount = s => Object.keys(s.b).reduce((a, k) => a + (BLD[k] ? s.b[k] || 0 : 0), 0)
// postęp do następnej rangi: [{ k, have, need, ok }]
export function rankProgress(s) {
  const r = rankReq(s.end.rank + 1), have = { pop: Math.floor(s.pop), mor: Math.round(s.mor), bld: bldCount(s) }
  return Object.keys(r).map(k => ({ k, have: have[k], need: r[k], ok: have[k] >= r[k] }))
}

// premie z awansów (dodawane w techFx, constants.js)
export const endFx = (s, key) => (s.end && s.end.fx && s.end.fx[key]) || 0

// rok gry (0 – pierwszy) i mnożnik zagrożenia
export const yearOf = s => Math.floor((s.m - 1) / DAYS)
export const threatOf = s => s.end ? 1 + 0.25 * yearOf(s) : 1
// szansa na zdarzenie losowe danego dnia i szansa, że zamiast losowego będzie złe
export const eventChance = s => Math.min(0.25, 0.1 * threatOf(s))
export const badBias = s => s.end ? Math.min(0.5, 0.1 * yearOf(s)) : 0

// danina nr i (0, 1, 2…): rodzaj po kolei, ilość rośnie o 30% z każdą
export function makeTribute(i, due) {
  const k = TRIB_KINDS[i % TRIB_KINDS.length]
  return { i, k, a: Math.round(TRIB_BASE[k] * (1 + 0.3 * i)), due }
}
const stockOf = (s, k) => k === 'cr' ? s.cr : s[k]
// danina jest do oddania dopiero w swoim okresie (ostatnie TRIB_EVERY dni przed terminem) – nie da się płacić z góry
export const tribOpen = s => !!(s.end && s.end.trib && s.end.trib.due - s.m <= TRIB_EVERY)
export const canPay = s => tribOpen(s) && stockOf(s, s.end.trib.k) >= s.end.trib.a

// siła najazdu nr i (od 0) – rośnie z każdym najazdem i z rokiem
export const raidPower = s => (1 + 0.4 * (s.end.raids || 0)) * threatOf(s)

export function initEndless(s) {
  s.end = { rank: 0, fx: {}, trib: makeTribute(0, s.m + TRIB_EVERY), paid: 0, miss: 0, missTot: 0, raids: 0, raidAt: s.m + RAID_EVERY, streak: 0, bestStreak: 0 }
}

// oddanie daniny (przycisk w raporcie)
export function payTribute(s) {
  if (!canPay(s)) return false
  const x = s.end.trib
  if (x.k === 'cr') s.cr -= x.a; else s[x.k] -= x.a
  s.end.paid++; s.end.miss = 0; s.mor = Math.min(100, s.mor + 3)
  const o = ensureOrders(s); o.rep = Math.min(100, o.rep + 5)
  s.end.trib = makeTribute(x.i + 1, x.due + TRIB_EVERY)
  ;(s.report = s.report || []).push({ k: 'txt', t: t('inf.tribPaid', { a: x.a, r: t('inf.res.' + x.k) }), c: 'pos', top: 1, i: 'cr' })
  return true
}

// wynik gry bez końca
export function endScore(s) {
  if (!s.end) return 0
  return s.end.rank * 1000 + s.end.paid * 200 + yearOf(s) * 300 + Math.round(s.pop) + s.end.bestStreak * 2
}

// dzień gry: awanse, daniny, najazdy, passa bez głodu; zwraca powody zatrzymania przewijania
export function tickEndless(s, note) {
  if (!s.end) initEndless(s)
  const e = s.end, stops = []
  // passa dni bez głodu
  e.streak = s.hungerDays > 0 ? 0 : e.streak + 1
  e.bestStreak = Math.max(e.bestStreak, e.streak)

  // awans (najwyżej jeden dziennie)
  if (rankProgress(s).every(x => x.ok)) {
    e.rank++
    const cr = 400 * e.rank, perk = RANK_PERK[(e.rank - 1) % RANK_PERK.length]
    s.cr += cr
    e.fx = { ...e.fx, [perk]: (e.fx[perk] || 0) + 0.05 }
    note(t('inf.rankUp', { n: rankName(e.rank), cr, perk: t('inf.perk.' + perk) }), 'pos', null, 'badge')
    stops.push('rank')
  }

  // danina: ostrzeżenie RAID_WARN dni przed terminem, potem kara
  const x = e.trib
  if (x.due - s.m === RAID_WARN && !canPay(s)) { note(t('inf.tribWarn', { a: x.a, r: t('inf.res.' + x.k), n: RAID_WARN }), 'warn', null, 'cr'); stops.push('tribute') }
  if (s.m >= x.due) {
    e.miss++; e.missTot++
    const fine = Math.round(250 * (1 + 0.3 * x.i))
    s.cr -= fine; s.mor -= 8
    note(t('inf.tribMissed', { a: x.a, r: t('inf.res.' + x.k), fine, m: e.miss, max: TRIB_LOSE }), 'neg', null, 'stop')
    e.trib = makeTribute(x.i + 1, x.due + TRIB_EVERY)
    stops.push('tribute')
  }

  // najazd: ostrzeżenie i atak; obrona (defRed) zatrzymuje część strat
  if (e.raidAt - s.m === RAID_WARN) { note(t('inf.raidWarn', { n: RAID_WARN, p: raidPower(s).toFixed(1) }), 'warn', null, 'gun'); stops.push('raid') }
  if (s.m >= e.raidAt) {
    const p = raidPower(s), { defRed } = calc(s), hit = 1 - defRed
    const cr = Math.round(150 * p * hit), pop = Math.round(4 * p * hit), mor = Math.round(6 * p * hit)
    s.cr -= cr; s.pop = Math.max(0, s.pop - pop); s.mor -= mor
    e.raids++; e.raidAt += RAID_EVERY
    note(t(hit < 0.3 ? 'inf.raidHeld' : 'inf.raid', { p: p.toFixed(1), d: Math.round(defRed * 100), cr, pop }), hit < 0.3 ? 'pos' : 'neg', hit >= 0.3 ? t('inf.raidTip') : null, 'gun')
    stops.push('raid')
  }
  saveRecords(s)
  return stops
}

// rekordy gry bez końca (wspólne dla wszystkich gier)
const REC = 'kolony-vibe-endless'
export function readRecords() {
  try { return JSON.parse(localStorage.getItem(REC) || 'null') || {} } catch (e) { return {} }
}
export function saveRecords(s) {
  if (!s.end) return
  const r = readRecords(), now = { rank: s.end.rank, score: endScore(s), days: s.m, streak: s.end.bestStreak, paid: s.end.paid }
  let ch = false
  for (const k in now) if (!(r[k] >= now[k])) { r[k] = now[k]; ch = true }
  if (ch) try { localStorage.setItem(REC, JSON.stringify(r)) } catch (e) { /* brak zapisu */ }
}
