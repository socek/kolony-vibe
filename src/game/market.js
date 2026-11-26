import { RES, capOf, marketPrices } from './constants.js'

// Statek handlowy (zakładka STATEK) – osobny handel obok rynku Imperium. Statek przylatuje co kilka dni (s.shipIn – dni do
// przylotu) i stoi w dokach przez jeden dzień (s.dock). Zlecenia zbierają się w s.ship ({ surowiec: tony netto, + kupno,
// − sprzedaż }) i wykonują się przy odlocie, na początku następnej tury, po cenach z tego dnia. Kupno i sprzedaż tej
// samej ilości się znoszą – saldo 0 oznacza brak transakcji.
// Poziom stacji handlowej (0 – brak stacji, przylatuje wahadłowiec) wyznacza wielkość statku: ładownię (t), miejsca dla
// kolonistów i co ile dni przylatuje (every). pax – zwykli imigranci na statku [od, do] (przy morale powyżej 55),
// seats – maks. liczba pasażerów razem z chętnymi z kampanii
export const SHIPS = [
  { hold: 50, pax: [0, 0], seats: 0, every: 10 },
  { hold: 200, pax: [1.5, 5], seats: 8, every: 6 },
  { hold: 500, pax: [3, 8], seats: 16, every: 4 },
  { hold: 1500, pax: [5, 12], seats: 30, every: 2 }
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
  if (!s.dock) return 'away'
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
  if (want < 0.5) { for (const x of s.camp || []) x.boost = 0; return null }
  // kampanie dostają swoją część przybyłych (do podsumowania kampanii)
  const fromCamp = want > 0 ? a * camp / (base + camp) : 0
  for (const x of s.camp || []) { if (x.boost) x.got += fromCamp * x.boost / camp; x.boost = 0 }
  s.pop += a
  return { a, c: fromCamp, nr: want - a }
}

// dni do przylotu następnego statku (stare zapisy i świeżo zbudowana stacja – najwyżej tyle, co co ile przylatuje)
export const shipIn = s => Math.min(s.shipIn ?? shipOf(s).every, shipOf(s).every)

// Koniec dnia: odlicza dni do przylotu; gdy statek przylatuje, wysiadają pasażerowie (room – wolne miejsca w kolonii).
// Zwraca { pax } w dniu przylotu albo null.
export function tickShipArrival(s, room) {
  if (s.dock) return null
  s.shipIn = shipIn(s) - 1
  if (s.shipIn > 0) return null
  s.dock = true; delete s.shipIn
  return { pax: shipPax(s, room) }
}

// Początek dnia: statek, który stał w dokach, wykonuje zlecenia i odlatuje
export function shipDepart(s) {
  if (!s.dock && !shipOn(s)) return null
  const v = runShip(s)
  if (s.dock) { s.dock = false; s.shipIn = shipOf(s).every }
  return v
}
