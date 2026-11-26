import { RES, capOf, shipPrices, houseCapOf, SHIP_PR } from './constants.js'

// Statek handlowy (zakładka STATEK) – osobny handel obok rynku Imperium. Statek przylatuje losowo, średnio co kilka dni
// (szansa 1/every dziennie), i stoi w dokach przez jeden dzień (s.dock). Statek przywozi losowy
// ładunek (s.cargo – tony każdego surowca): kupno zabiera towar z ładowni, sprzedaż dokłada go do niej – pełnemu statkowi
// nic się nie sprzeda, pustawy ma mało do kupienia. Handel jest natychmiastowy; s.ship to tony netto w tym postoju
// ({ surowiec: + kupione, − sprzedane }) do raportu, s.shipCr – saldo kredytów z handlu. Na pokładzie przylatują chętni do osiedlenia się (s.dockPax);
// gracz przyjmuje ich suwakiem, a przyjętych nie można odesłać. Kto zostanie na pokładzie, odlatuje ze statkiem.
// Poziom stacji handlowej (0 – brak stacji, przylatuje wahadłowiec) wyznacza wielkość statku: ładownię (t), miejsca dla
// kolonistów i co ile dni średnio przylatuje (every). pax – zwykli imigranci na statku [od, do] (przy morale powyżej 55),
// seats – maks. liczba pasażerów razem z chętnymi z kampanii
export const SHIPS = [
  { hold: 50, pax: [0, 0], seats: 0, every: 10 },
  { hold: 200, pax: [1.5, 5], seats: 8, every: 6 },
  { hold: 500, pax: [3, 8], seats: 16, every: 4 },
  { hold: 1500, pax: [5, 12], seats: 30, every: 2 }
]
export const stationLvl = s => Math.min(SHIPS.length - 1, (s.b && s.b.port) || 0)
// statek, który stoi w dokach (s.dockLvl – wylosowana wielkość), a poza postojem – największy, jaki przyjmuje stacja
export const shipOf = s => SHIPS[s.dock && s.dockLvl != null ? s.dockLvl : stationLvl(s)]
// co ile dni średnio przylatuje statek – zależy od poziomu stacji, nie od wielkości statku
export const shipEvery = s => SHIPS[stationLvl(s)].every
// wielkość przylatującego statku: połowa szans na największy, jaki przyjmuje stacja, reszta – losowo mniejszy
export function rollShipLvl(s) {
  const L = stationLvl(s)
  return !L || Math.random() < 0.5 ? L : Math.floor(Math.random() * L)
}
// losowe ceny na czas postoju (mnożniki ceny bazowej, patrz SHIP_PR w constants.js)
export function rollShipPrices() {
  const r = ([a, b]) => a + Math.random() * (b - a), out = {}
  for (const k in RES) { const sell = r(SHIP_PR.sell); out[k] = { sell, buy: sell + r(SHIP_PR.spread) } }
  return out
}
export const shipNet = (s, k) => (s.ship && s.ship[k]) || 0
// zajęte miejsce w ładowni (suma ładunku)
export const shipLoad = s => Object.values(s.cargo || {}).reduce((a, n) => a + n, 0)
export const cargoOf = (s, k) => (s.cargo && s.cargo[k]) || 0
// losowy ładunek: zapełnienie ładowni od 0 do 100%, losowo podzielone między żywność i minerały (po 10 t)
export function rollCargo(s) {
  const h = shipOf(s).hold, f = Math.random(), r = Math.random(), r10 = v => Math.round(v / 10) * 10
  const food = r10(h * f * r)
  return { food, min: Math.min(h - food, r10(h * f * (1 - r))) }
}
export const shipOn = s => Object.keys(RES).some(k => shipNet(s, k))

// Czy można przewieźć d ton (+ kupno, − sprzedaż); zwraca powód odmowy albo null
export function shipCan(s, k, d) {
  if (!s.dock) return 'away'
  const p = shipPrices(s, k)
  if (d < 0 && s[k] < -d) return 'stock'
  if (d < 0 && shipLoad(s) - d > shipOf(s).hold) return 'hold'
  if (d > 0 && cargoOf(s, k) < d) return 'cargo'
  if (d > 0 && s[k] + d > capOf(s, k)) return 'room'
  if (d > 0 && s.cr < d * p.buy) return 'cr'
  return null
}

// Natychmiastowy handel ze statkiem w dokach
export function shipTrade(s, k, d) {
  if (shipCan(s, k, d)) return false
  const p = shipPrices(s, k), cr = d > 0 ? -d * p.buy : -d * p.sell
  s[k] += d; s.cr += cr
  s.cargo = { ...(s.cargo || {}), [k]: cargoOf(s, k) - d }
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

// Koniec dnia: statek przylatuje losowo (szansa 1/every stacji), losowej wielkości i z losowymi cenami; force – przylot na pewno (menu deweloperskie).
// Na pokładzie są chętni do osiedlenia się. Zwraca { pax: liczba chętnych } w dniu przylotu albo null.
export function tickShipArrival(s, force = false) {
  if (s.dock) return null
  if (!force && Math.random() >= 1 / shipEvery(s)) return null
  s.dock = true; delete s.shipIn // shipIn – odliczanie z wcześniejszej wersji
  s.dockLvl = rollShipLvl(s); s.dockPr = rollShipPrices()
  s.ship = {}; s.shipCr = 0; s.cargo = rollCargo(s); s.dockPax = boardPax(s)
  return { pax: s.dockPax ? s.dockPax.n : 0 }
}

// Początek dnia: statek, który stał w dokach, odlatuje. Zwraca dane do raportu:
// trade – sf/sm sprzedane, bf/bm kupione tony, cr – saldo kredytów; pax – a przyjęci, c – z kampanii, left – odlecieli dalej
export function shipDepart(s) {
  if (!s.dock) { delete s.ship; return null }
  const sh = s.ship || {}, x = s.dockPax, n = k => sh[k] || 0
  const trade = shipOn(s) ? { sf: Math.max(0, -n('food')), sm: Math.max(0, -n('min')), bf: Math.max(0, n('food')), bm: Math.max(0, n('min')), cr: s.shipCr || 0 } : null
  const pax = x ? { a: x.got, c: x.got * Object.values(x.camp).reduce((a, v) => a + v, 0) / x.n, left: x.n - x.got } : null
  s.dock = false
  delete s.ship; delete s.shipCr; delete s.cargo; delete s.dockPax; delete s.dockLvl; delete s.dockPr
  return { trade, pax }
}
