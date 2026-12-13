import { RES, capOf, marketPrices } from './constants.js'
import { SHIPS, stationLvl } from './market.js'

// Handel z Imperium (zakładka IMPERIUM): towar się wysyła albo zamawia, a statek do Imperium odlatuje na koniec dnia.
// Zlecenia zbierają się w s.emp ({ surowiec: tony netto, + zamówione, − wysłane }) i rozliczają na początku następnej
// tury, po cenach z dnia zlecenia – dopiero wtedy zmieniają się zapasy i kredyty. Do tego czasu zlecenie można
// zmniejszyć albo anulować; wysłanie i zamówienie tej samej ilości się znoszą.
export const empNet = (s, k) => (s.emp && s.emp[k]) || 0
export const empOn = s => Object.keys(RES).some(k => empNet(s, k))

// Ładownia statku do Imperium (t na jedno zlecenie, wysyłka i zamówienie razem): taka jak statków handlowych na danym
// poziomie stacji, ale nie mniej niż EMP_MIN – bez stacji i na niskich poziomach statek do Imperium zabiera 500 t.
// Tunel czasoprzestrzenny do stolicy (technologia exchange) powiększa ładownię o połowę.
export const EMP_MIN = 500, TUNNEL_HOLD = 1.5
export const empHold = s => Math.max(EMP_MIN, SHIPS[stationLvl(s)].hold) * (s.tech.exchange ? TUNNEL_HOLD : 1)
export const empLoad = (s, emp = s.emp || {}) => Object.values(emp).reduce((a, n) => a + Math.abs(n), 0)

// Przewidywane saldo kredytów całego zlecenia (+ wpływy z wysłanego, − koszt zamówionego)
export function empCredits(s, emp = s.emp || {}) {
  let cr = 0
  for (const k in emp) { const n = emp[k], p = marketPrices(s, k); cr += n > 0 ? -n * p.buy : -n * p.sell }
  return cr
}

// Czy można dopisać d ton (+ zamówienie, − wysyłka); zwraca powód odmowy albo null
export function empCan(s, k, d) {
  const n = empNet(s, k) + d
  if (n < 0 && -n > s[k]) return 'stock'
  if (n > 0 && s[k] + n > capOf(s, k)) return 'room'
  const load = empLoad(s, { ...s.emp, [k]: n })
  if (load > empHold(s) && load > empLoad(s)) return 'hold'
  if (d > 0 && n > 0 && s.cr + empCredits(s, { ...s.emp, [k]: n }) < 0) return 'cr'
  return null
}

export function empAdd(s, k, d) {
  if (empCan(s, k, d)) return false
  s.emp = { ...(s.emp || {}), [k]: empNet(s, k) + d }
  if (!s.emp[k]) delete s.emp[k]
  return true
}
export const empCancel = (s, k) => { if (s.emp) delete s.emp[k] }

// Rozliczenie statku do Imperium. Jeśli od zlecenia ubyło towaru, kredytów albo miejsca, statek zabiera tyle, ile się da.
// Zwraca dane do raportu: sf/sm – wysłane, bf/bm – zamówione tony, cr – saldo kredytów, cut – tony, które nie poleciały
export function runEmp(s) {
  if (!empOn(s)) { delete s.emp; return null }
  const v = { sf: 0, sm: 0, bf: 0, bm: 0, cr: 0, cut: 0 }, emp = s.emp
  const ks = Object.keys(emp).sort((a, b) => emp[a] - emp[b]) // najpierw wysyłka – wpływy mogą opłacić zamówienia
  for (const k of ks) {
    const n = emp[k], p = marketPrices(s, k), f = k === 'food' ? 'f' : 'm'
    if (n < 0) { const a = Math.min(-n, s[k]); s[k] -= a; s.cr += a * p.sell; v.cr += a * p.sell; v['s' + f] += a; v.cut += -n - a }
    else { const a = Math.max(0, Math.min(n, capOf(s, k) - s[k], s.cr / p.buy)); s[k] += a; s.cr -= a * p.buy; v.cr -= a * p.buy; v['b' + f] += a; v.cut += n - a }
  }
  delete s.emp
  return v
}
