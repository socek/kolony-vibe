import { RES, capOf, marketPrices, houseCapOf } from './constants.js'

// Statek handlowy (zakładka STATEK) – osobny handel obok rynku Imperium. Statek przylatuje co kilka dni (s.shipIn – dni do
// przylotu) i stoi w dokach przez jeden dzień (s.dock). Handel jest natychmiastowy, ale ograniczony ładownią: s.ship to
// tony netto przewiezione w tym postoju ({ surowiec: + kupione, − sprzedane }), s.shipCr – saldo kredytów z handlu.
// Kupno tego, co się sprzedało, zwalnia miejsce w ładowni. Na pokładzie przylatują chętni do osiedlenia się (s.dockPax);
// gracz przyjmuje ich suwakiem, a przyjętych nie można odesłać. Kto zostanie na pokładzie, odlatuje ze statkiem.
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

// Czy można przewieźć d ton (+ kupno, − sprzedaż); zwraca powód odmowy albo null
export function shipCan(s, k, d) {
  if (!s.dock) return 'away'
  const n = shipNet(s, k) + d, p = marketPrices(s, k)
  if (Math.abs(n) > Math.abs(shipNet(s, k)) && shipLoad(s, { ...s.ship, [k]: n }) > shipOf(s).hold) return 'hold'
  if (d < 0 && s[k] < -d) return 'stock'
  if (d > 0 && s[k] + d > capOf(s, k)) return 'room'
  if (d > 0 && s.cr < d * p.buy) return 'cr'
  return null
}

// Natychmiastowy handel ze statkiem w dokach
export function shipTrade(s, k, d) {
  if (shipCan(s, k, d)) return false
  const p = marketPrices(s, k), cr = d > 0 ? -d * p.buy : -d * p.sell
  s[k] += d; s.cr += cr
  s.ship = { ...(s.ship || {}), [k]: shipNet(s, k) + d }
  if (!s.ship[k]) delete s.ship[k]
  s.shipCr = (s.shipCr || 0) + cr
  return true
}

// Chętni na pokładzie: zwykli imigranci (gdy morale > 55) i zwabieni przez kampanie reklamowe (s.camp[].boost, zbierani
// do przylotu). Bez stacji statek jest za mały na pasażerów. camp – ilu z nich przyciągnęła każda kampania.
export function boardPax(s) {
  const sh = shipOf(s), camps = s.camp || []
  const base = sh.seats && s.mor > 55 ? sh.pax[0] + Math.random() * (sh.pax[1] - sh.pax[0]) : 0
  const boost = sh.seats ? camps.reduce((a, x) => a + (x.boost || 0), 0) : 0
  const n = Math.round(Math.min(sh.seats, base + boost)), camp = {}
  for (const x of camps) { if (n && x.boost) camp[x.k] = n * x.boost / (base + boost); x.boost = 0 }
  return n > 0 ? { n, got: 0, camp } : null
}

// Ilu pasażerów można przyjąć łącznie (razem z już przyjętymi) – ograniczają to wolne miejsca w kolonii
export function paxMax(s) {
  const x = s.dockPax
  if (!s.dock || !x) return 0
  return x.got + Math.max(0, Math.min(x.n - x.got, Math.floor(houseCapOf(s) - s.pop)))
}
// Suwak: przyjęcie v pasażerów łącznie; nie mniej niż już przyjęci – nie można odesłać kolonistów na statek
export function setPax(s, v) {
  const x = s.dockPax
  if (!s.dock || !x) return false
  v = Math.max(x.got, Math.min(paxMax(s), Math.round(v)))
  const d = v - x.got
  if (!d) return false
  s.pop += d; x.got = v
  for (const c of s.camp || []) if (x.camp[c.k]) c.got += d * x.camp[c.k] / x.n
  return true
}

// dni do przylotu następnego statku (stare zapisy i świeżo zbudowana stacja – najwyżej tyle, co co ile przylatuje)
export const shipIn = s => Math.min(s.shipIn ?? shipOf(s).every, shipOf(s).every)

// Koniec dnia: odlicza dni do przylotu; gdy statek przylatuje, na pokładzie są chętni do osiedlenia się.
// Zwraca { pax: liczba chętnych } w dniu przylotu albo null.
export function tickShipArrival(s) {
  if (s.dock) return null
  s.shipIn = shipIn(s) - 1
  if (s.shipIn > 0) return null
  s.dock = true; delete s.shipIn
  s.ship = {}; s.shipCr = 0; s.dockPax = boardPax(s)
  return { pax: s.dockPax ? s.dockPax.n : 0 }
}

// Początek dnia: statek, który stał w dokach, odlatuje. Zwraca dane do raportu:
// trade – sf/sm sprzedane, bf/bm kupione tony, cr – saldo kredytów; pax – a przyjęci, c – z kampanii, left – odlecieli dalej
export function shipDepart(s) {
  if (!s.dock) { delete s.ship; return null }
  const sh = s.ship || {}, x = s.dockPax, n = k => sh[k] || 0
  const trade = shipLoad(s) > 0 ? { sf: Math.max(0, -n('food')), sm: Math.max(0, -n('min')), bf: Math.max(0, n('food')), bm: Math.max(0, n('min')), cr: s.shipCr || 0 } : null
  const pax = x ? { a: x.got, c: x.got * Object.values(x.camp).reduce((a, v) => a + v, 0) / x.n, left: x.n - x.got } : null
  s.dock = false; s.shipIn = shipOf(s).every
  delete s.ship; delete s.shipCr; delete s.dockPax
  return { trade, pax }
}
