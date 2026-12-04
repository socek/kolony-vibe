import { t } from '../i18n.js'
import { calc } from './calc.js'
import { ORDER_KINDS } from './orders.js'
import { robCount } from './robots.js'
import { setCoupRatio } from './scenarios.js'

// Scenariusz „Przewrót” (coup): pokonać Imperium wojskowo, bez limitu czasu. Stan w s.cp:
// - kolonie (cols) odkrywane stacją dyplomatyczną (budynek embassy, 2 kolonie na każdy budynek, najwyżej 8);
//   każda ma siłę bazową i reputację; przyłącza się do przewrotu przy reputacji ≥ JOIN (90%),
//   a jej siła rośnie z reputacją (90% → ×1, 100% → ×1,5); reputacja bez kontaktu powoli spada;
// - zlecenia kolonii: oferta → przyjęcie → dostawa (+reputacja), zlecenia „wywrotowe” dają więcej reputacji, ale i czujności;
// - czujność Imperium (alert 0–100): rośnie z wojskiem, stacją dyplomatyczną i zleceniami wywrotowymi,
//   spada ze zleceniami LUJ i z czasem; od 50% – inspekcje z grzywną, przy 100% Imperium uderza pierwsze;
// - garnizon Imperium: 300 + 0,4 dziennie, ×(1 + czujność/100), ×1,2 za każdy nieudany przewrót;
// - przewrót: R = nasza siła / garnizon; od 0,8 szansa rośnie liniowo do 100% przy 1,4.
export const JOIN = 90, MAX_COLS = 8, R_MIN = 0.8, R_SURE = 1.4
export const FORCE = { gun: 5, mech: 8, drone: 4, sol: 2 }
const BASES = [40, 50, 60, 70, 85, 95, 110, 120] // siła bazowa kolejno odkrywanych kolonii
const R = Math.round, rnd = () => Math.random()

export const isCoup = s => !!s.cp
export function initCoup(s) {
  s.cp = { alert: 10, fails: 0, cols: [], seq: 0, mil: milCount(s), emb: 0, inspAt: 0, won: false }
}

// liczba jednostek wojskowych (do wzrostu czujności przy rozbudowie wojska)
const milCount = s => (s.b.gun || 0) + robCount(s, 'mech') + robCount(s, 'drone')

// siła własnego wojska: działa (obsada i zasilanie), mechy, drony, żołnierze
export function ownForce(s, c = calc(s)) {
  const f = v => Number.isFinite(v) ? v : 0
  const gun = (s.b.gun || 0) * f(c.M.gun) * (c.P.gun == null ? 1 : f(c.P.gun)) * FORCE.gun
  return gun + c.mechs * FORCE.mech + c.drones * FORCE.drone + ((s.spec && s.spec.sol) || 0) * FORCE.sol
}
// siła kolonii, jeśli się przyłączy (0 poniżej progu)
export const colMul = rep => rep < JOIN ? 0 : 1 + (rep - JOIN) / 20
export const colForce = x => x.base * colMul(x.rep)
export const allyForce = s => s.cp.cols.reduce((a, x) => a + colForce(x), 0)
export const totalForce = (s, c) => ownForce(s, c) + allyForce(s)

export const garrison = s => (300 + 0.4 * s.m) * (1 + s.cp.alert / 100) * Math.pow(1.2, s.cp.fails)
export const ratio = (s, c) => totalForce(s, c) / garrison(s)
setCoupRatio(s => ratio(s, calc(s)))
export const chanceOf = r => Math.max(0, Math.min(1, (r - R_MIN) / (R_SURE - R_MIN)))

// zlecenie LUJ wykonane obniża czujność o 5 (przykrywka) – w orders.js (grant)
const bumpAlert = (s, d) => { s.cp.alert = Math.max(0, Math.min(100, s.cp.alert + d)) }

// odkrywanie kolonii stacją dyplomatyczną
function discover(s, note) {
  const want = Math.min(MAX_COLS, 2 * (s.b.embassy || 0))
  while (s.cp.cols.length < want) {
    const i = s.cp.cols.length
    const x = { id: ++s.cp.seq, n: i, base: BASES[i], rep: 30 + R(rnd() * 20), next: s.m + 3 + R(rnd() * 10), offer: null, active: null }
    s.cp.cols.push(x)
    note(t('cp.contact', { n: colName(x), f: x.base }), 'sub', null, 'embassy')
  }
}
export const colName = x => t('cp.col.' + x.n)

// zlecenie kolonii: surowce albo ludzie, czasem wywrotowe (więcej reputacji, ale i czujności)
function makeColOrder(s, x) {
  const scale = Math.max(1, s.pop / 100), kinds = ['food', 'min', 'people', ...(s.b.port ? ['energy'] : [])]
  const kind = kinds[Math.floor(rnd() * kinds.length)], sub = rnd() < 0.3
  const amount = { food: R(100 * scale / 10) * 10, min: R(80 * scale / 10) * 10, energy: R(60 * scale / 10) * 10, people: R(4 + 4 * scale) }[kind]
  return { kind, amount, sub, days: 20 + R(rnd() * 15), expires: s.m + 7, rep: sub ? 12 : 7, cr: R(amount * (kind === 'people' ? 20 : 1.2) / 10) * 10 }
}

export function acceptCol(s, id) {
  const x = s.cp.cols.find(y => y.id === id)
  if (!x || !x.offer || x.active) return false
  x.active = { ...x.offer, deadline: s.m + x.offer.days }; x.offer = null
  return true
}
export function canDeliverCol(s, id) {
  const x = s.cp.cols.find(y => y.id === id), o = x && x.active
  if (!o) return t('ord.expired')
  const k = ORDER_KINDS[o.kind]
  if (k.need && k.need(s)) return k.need(s)
  return k.have(s) >= o.amount ? '' : t('ord.few', { n: R(k.have(s)), u: k.unit })
}
export function deliverCol(s, id) {
  if (canDeliverCol(s, id)) return false
  const x = s.cp.cols.find(y => y.id === id), o = x.active
  ORDER_KINDS[o.kind].take(s, o.amount)
  s.cr += o.cr
  x.rep = Math.min(100, x.rep + o.rep)
  if (o.sub) bumpAlert(s, 8)
  x.active = null; x.next = s.m + 10 + R(rnd() * 15)
  ;(s.report = s.report || []).push({ k: 'txt', t: t('cp.delivered', { n: colName(x), r: x.rep }), c: 'pos', top: 1, i: 'embassy' })
  return true
}

// przewrót (przycisk w panelu); zwraca { win, chance }
export function launchCoup(s) {
  const c = calc(s), r = ratio(s, c)
  if (r < R_MIN || s.over) return null
  const chance = chanceOf(r), win = rnd() < chance
  if (win) {
    s.cp.won = true
    s.over = { win: true, t: t('over.coup.t'), d: t('over.coup.d') }
  } else coupFailed(s)
  return { win, chance }
}
function coupFailed(s) {
  // połowa wojska ginie, sojusznicy tracą zaufanie, Imperium się zbroi
  s.b.gun = Math.floor((s.b.gun || 0) / 2)
  if (s.rob) for (const k of ['mech', 'drone']) if (s.rob[k]) s.rob[k] = Math.floor(s.rob[k] / 2)
  if (s.spec && s.spec.sol) { const lost = Math.ceil(s.spec.sol / 2); s.spec.sol -= lost; s.pop = Math.max(0, s.pop - lost) }
  for (const x of s.cp.cols) x.rep = Math.min(x.rep, 60)
  s.cp.alert = Math.max(s.cp.alert, 80)
  s.cp.fails++
  s.cp.mil = milCount(s)
  ;(s.report = s.report || []).push({ k: 'txt', t: t('cp.failed'), c: 'neg', top: 1, i: 'stop' })
}

// dzień: kontakty, oferty i terminy zleceń kolonii, czujność, inspekcje, atak Imperium; zwraca powody zatrzymania
export function tickCoup(s, note) {
  if (!s.cp) initCoup(s)
  const cp = s.cp, stops = []
  bumpAlert(s, -0.1) // czujność sama powoli opada (najpierw, żeby pełne 100% dało się osiągnąć)
  // wojsko i stacja dyplomatyczna podnoszą czujność
  const mil = milCount(s)
  if (mil > cp.mil) bumpAlert(s, mil - cp.mil)
  cp.mil = mil
  const emb = s.b.embassy || 0
  if (emb > cp.emb) bumpAlert(s, 5 * (emb - cp.emb))
  cp.emb = emb
  discover(s, note)

  for (const x of cp.cols) {
    if (!x.active) x.rep = Math.max(0, x.rep - 0.05) // bez kontaktu reputacja powoli spada
    if (x.offer && s.m > x.offer.expires) x.offer = null
    if (x.active && s.m > x.active.deadline) {
      x.rep = Math.max(0, x.rep - 10); x.active = null; x.next = s.m + 10
      note(t('cp.orderFail', { n: colName(x), r: R(x.rep) }), 'neg', null, 'embassy'); stops.push('orderFail')
    }
    if (!x.offer && !x.active && s.m >= x.next) {
      x.offer = makeColOrder(s, x); x.next = s.m + 20 + R(rnd() * 15)
      note(t(x.offer.sub ? 'cp.newSub' : 'cp.new', { n: colName(x) }), 'sub', t('cp.newTip'), 'embassy'); stops.push('order')
    }
  }

  // inspekcje od 50% czujności
  if (cp.alert >= 50 && s.m >= cp.inspAt) {
    const fine = R(200 + 4 * cp.alert)
    s.cr -= fine; s.mor -= 3; cp.inspAt = s.m + 30
    note(t('cp.inspect', { f: fine, a: R(cp.alert) }), 'warn', t('cp.inspectTip'), 'alert'); stops.push('evBad')
  }
  // czujność 100%: Imperium uderza pierwsze – bitwa obronna
  if (cp.alert >= 100 && !s.over) {
    const c = calc(s), r = ratio(s, c)
    if (rnd() < chanceOf(r)) { cp.won = true; s.over = { win: true, t: t('over.coup.t'), d: t('over.coupDef.d') } }
    else s.over = { win: false, t: t('over.purge.t'), d: t('over.purge.d') }
    stops.push('evBad')
  }
  return stops
}
