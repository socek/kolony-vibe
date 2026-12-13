import { t, has } from '../i18n.js'
import { HUNGER_MAX } from './constants.js'
import { ICONS } from './icons.js'

// Raport przechowuje dane zamiast gotowych zdań, żeby przy wielu dniach liczby się sumowały.
// Pola zaczynające się od "_" nie są sumowane – zostaje wartość z ostatniego dnia.
// Treść: słownik rep.<k> (funkcja od { v, d }: v – dane, d – liczba dni), rada: rep.<k>.tip
// (pomijana w trybie skróconych komunikatów). c – kolor wpisu, i – ikonka na początku linii (src/game/icons.js) albo funkcja od danych wpisu.
export const REP = {
  nobat: { c: 'warn', i: 'battery' }, batFull: { c: '', i: 'battery' },
  waste: { c: 'warn', i: 'energy' }, // dawny wpis (zapisy sprzed 0.4 mogą go jeszcze mieć w raporcie)
  hunger: { c: 'neg', i: 'food' }, hungerHold: { c: 'warn', i: 'food' }, stall: { c: 'warn', i: 'build' }, short: { c: 'warn', i: 'work' }, black: { c: 'neg', i: 'energy' },
  crowd: { c: 'warn', i: 'house' }, born: { c: '', i: 'colonist' }, imm: { c: '', i: 'colonist' }, emig: { c: 'neg', i: 'colonist' }, debt: { c: 'neg', i: 'cr' }, loss: { c: 'warn', i: 'store' },
  nodep: { c: 'neg', i: 'min' }, minFull: { c: 'warn', i: 'store' }, trained: { c: 'pos', i: 'school' }, nosci: { c: 'warn', i: 'lab' }, noeng: { c: 'warn', i: 'repair' }, broke: { c: 'warn', i: 'repair' }, tamed: { c: 'pos', i: 'pen' }, ice: { c: 'pos', i: 'icefac' },
  nores: { c: 'warn', i: 'res' }, noproj: { c: 'warn', i: 'lab' }, synth: { c: '', i: 'synth' }, emp: { c: '', i: 'port' }, robBuilt: { c: 'pos', i: v => robIcon(Object.keys(v).filter(k => k !== 'a')) }, robNoMin: { c: 'warn', i: v => robIcon([v._k]) }, robNoRoom: { c: 'warn', i: 'hangar' }, robRot: { c: 'neg', i: 'robot' }, ship: { c: '', i: 'port' }, shipIn: { c: 'pos', i: 'port' }
}
// ikonka typu robota, gdy wpis dotyczy jednego typu; kilka typów – ogólna ikonka robota
function robIcon(ks) { return ks.length === 1 && ICONS[ks[0]] ? ks[0] : 'robot' }
// wpisy tekstowe bez własnej ikonki (także ze starszych zapisów) dostają ikonkę według koloru
export const ICON_BY_CLS = { pos: 'ok', neg: 'alert', warn: 'warn', sub: 'event', stop: 'stop', '': 'info' }
const iconOf = (i, cls) => (i && ICONS[i]) ? i : ICON_BY_CLS[cls || ''] || 'info'
for (const k in REP) {
  REP[k].f = (v, d) => t('rep.' + k, { v, d, max: HUNGER_MAX })
  Object.defineProperty(REP[k], 'tip', { get: () => has('rep.' + k + '.tip') ? t('rep.' + k + '.tip') : null })
}

export function mergeRep(old, neu) {
  for (const e of neu) {
    const o = e.k === 'txt' ? null : old.find(x => x.k === e.k)
    if (!o) { old.push(e); continue }
    o.d++
    for (const f in e.v) o.v[f] = f[0] === '_' ? e.v[f] : (o.v[f] || 0) + e.v[f]
  }
}

// Zwraca linie raportu do wyświetlenia: [{ cls, text, ic, n – ile razy wystąpiła ta linia }]; short – skrócone komunikaty (bez rad, co zrobić)
const withTip = (text, tip, short) => text && (tip && !short ? text + ' ' + tip : text)
export function repLines(s, short = false) {
  const D = s.repDays || 1, rp = s.report || []
  const L = [...rp.filter(e => e.top), ...rp.filter(e => !e.top)].map(e => {
    if (typeof e === 'string') return { cls: '', text: e.replace(/<[^>]+>/g, ''), ic: 'info' }
    if (e.k === 'txt') {
      const base = withTip(e.t, e.tip, short)
      return { cls: e.c || '', text: (D > 1 && e.day ? t('rep.dayPrefix', { d: e.day }) : '') + base, base, ic: iconOf(e.i, e.c) }
    }
    const x = withTip(REP[e.k].f(e.v, e.d), REP[e.k].tip, short)
    const ic = REP[e.k].i
    return x && { cls: REP[e.k].c, text: x, ic: typeof ic === 'function' ? ic(e.v || {}) : ic }
  }).filter(Boolean)
  // te same linie (np. kilka ukończonych budów tego samego budynku) łączymy w jedną z licznikiem n;
  // połączone wpisy z różnych dni tracą przedrostek dnia
  const out = [], seen = new Map()
  for (const l of L) {
    const key = l.cls + '|' + l.ic + '|' + (l.base != null ? l.base : l.text), m = seen.get(key)
    if (m) { m.n++; if (l.base != null) m.text = l.base; continue }
    const x = { cls: l.cls, text: l.text, ic: l.ic, n: 1 }
    seen.set(key, x); out.push(x)
  }
  return out.length ? out : [{ cls: '', text: t(D > 1 ? 'rep.calmDays' : 'rep.calmDay'), ic: 'ok', n: 1 }]
}
