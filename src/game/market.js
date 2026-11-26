import { RES, capOf, marketPrices } from './constants.js'

// Handel z Imperium idzie statkiem: zlecenia zbierają się w s.ship ({ surowiec: tony netto, + kupno, − sprzedaż })
// i wykonują się na początku następnej tury po cenach z tego dnia. Kupno i sprzedaż tej samej ilości się znoszą –
// saldo 0 oznacza, że statek nie leci.
// Poziom stacji handlowej (0 – brak stacji) wyznacza wielkość statku: ładownię (t) i miejsca dla kolonistów.
// pax – zwykli imigranci na statku [od, do] (przy morale powyżej 55), seats – maks. liczba pasażerów razem z kampaniami
export const SHIPS = [
  { hold: 50, pax: [0, 0], seats: 0 },
  { hold: 200, pax: [1.5, 5], seats: 8 },
  { hold: 500, pax: [3, 8], seats: 16 },
  { hold: 1500, pax: [5, 12], seats: 30 }
]
export const stationLvl = s => Math.min(SHIPS.length - 1, (s.b && s.b.port) || 0)
export const shipOf = s => SHIPS[stationLvl(s)]
export const shipNet = (s, k) => (s.ship && s.ship[k]) || 0
export const shipLoad = (s, ship = s.ship || {}) => Object.values(ship).reduce((a, n) => a + Math.abs(n), 0)
export const shipOn = s => Object.keys(RES).some(k => shipNet(s, k))

// Kredyty potrzebne na wszystkie zakupy i wpływy ze wszystkich sprzedaży w zleceniu
export function shipCredits(s, ship = s.ship || {}) {
  let cr = 0
  for (const k in ship) { const n = ship[k], p = marketPrices(s, k); cr += n > 0 ? -n * p.buy : -n * p.sell }
  return cr
}

// Czy można dopisać d ton (+ kupno, − sprzedaż); zwraca powód odmowy albo null
export function shipCan(s, k, d) {
  const n = shipNet(s, k) + d
  if (Math.abs(n) > Math.abs(shipNet(s, k)) && shipLoad(s, { ...s.ship, [k]: n }) > shipOf(s).hold) return 'hold'
  if (n < 0 && -n > s[k]) return 'stock'
  if (n > 0 && s[k] + n > capOf(s, k)) return 'room'
  if (d > 0 && n > 0 && s.cr + shipCredits(s, { ...s.ship, [k]: n }) < 0) return 'cr'
  return null
}

export function shipAdd(s, k, d) {
  if (shipCan(s, k, d)) return false
  s.ship = { ...(s.ship || {}), [k]: shipNet(s, k) + d }
  if (!s.ship[k]) delete s.ship[k]
  return true
}
export const shipCancel = (s, k) => { if (s.ship) delete s.ship[k] }

// Rozładunek statku. Jeśli od złożenia zlecenia ubyło towaru, kredytów albo miejsca, statek zabiera tyle, ile się da.
// Zwraca dane do raportu: sf/sm – sprzedane, bf/bm – kupione tony, cr – saldo kredytów, cut – tony, które nie poleciały
export function runShip(s) {
  if (!shipOn(s)) { delete s.ship; return null }
  const v = { sf: 0, sm: 0, bf: 0, bm: 0, cr: 0, cut: 0 }, ship = s.ship
  let hold = shipOf(s).hold // stację mogła zmniejszyć rozbiórka
  const ks = Object.keys(ship).sort((a, b) => ship[a] - ship[b]) // najpierw sprzedaż – wpływy mogą opłacić zakupy
  for (const k of ks) {
    const n = ship[k], p = marketPrices(s, k), f = k === 'food' ? 'f' : 'm'
    if (n < 0) { const a = Math.min(-n, s[k], hold); hold -= a; s[k] -= a; s.cr += a * p.sell; v.cr += a * p.sell; v['s' + f] += a; v.cut += -n - a }
    else { const a = Math.max(0, Math.min(n, capOf(s, k) - s[k], s.cr / p.buy, hold)); hold -= a; s[k] += a; s.cr -= a * p.buy; v.cr -= a * p.buy; v['b' + f] += a; v.cut += n - a }
  }
  delete s.ship
  return v
}

// Koloniści na statku handlowym: zwykli imigranci (gdy morale > 55) i zwabieni przez kampanie reklamowe (s.camp[].boost).
// Bez stacji statek jest za mały na pasażerów. room – wolne miejsca w kolonii. Zwraca dane do raportu albo null.
export function shipPax(s, room) {
  const sh = shipOf(s)
  if (!sh.seats) return null
  const base = s.mor > 55 ? sh.pax[0] + Math.random() * (sh.pax[1] - sh.pax[0]) : 0
  const camp = (s.camp || []).reduce((a, x) => a + (x.boost || 0), 0)
  const want = Math.min(sh.seats, base + camp), a = Math.max(0, Math.min(want, room))
  if (want < 0.5) return null
  // kampanie dostają swoją część przybyłych (do podsumowania kampanii)
  const fromCamp = want > 0 ? a * camp / (base + camp) : 0
  for (const x of s.camp || []) if (x.boost) x.got += fromCamp * x.boost / camp
  s.pop += a
  return { a, c: fromCamp, nr: want - a }
}
