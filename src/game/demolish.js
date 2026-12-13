// Rozbiórka (przycisk „−” w zakładce BUDOWA), po kolei:
// 1) anuluje plac budowy zaplanowany (bez postępu), 2) potem trwający (ten z najmniejszym postępem),
// 3) a dopiero gdy placów nie ma – zaznacza istniejący budynek do rozbiórki (s.dem[k]).
// Rozbiórka istniejącego budynku następuje z końcem tury (applyDemolish w turn.js), do tego czasu można ją cofnąć.

import { BLD } from './constants.js'

// zwrot za anulowany plac budowy: niewykorzystana część kosztu w całości + połowa części już zużytej
// (zużyte = koszt × postęp budowy); niezaczęta budowa – cały koszt
export function siteRefund(x) {
  const used = Math.min(1, Math.max(0, (x.d || 0) / BLD[x.k].bt)), f = 1 - used / 2
  return { cr: Math.round(BLD[x.k].cr * f), mi: Math.round(BLD[x.k].mi * f) }
}

export const demPending = (s, k) => (s.dem && s.dem[k]) || 0

// indeks placu budowy danego budynku do anulowania albo -1
export function siteToCancel(s, k) {
  const ix = s.q.map((x, i) => i).filter(i => s.q[i].k === k)
  if (!ix.length) return -1
  const planned = ix.filter(i => !(s.q[i].d > 0))
  if (planned.length) return planned[planned.length - 1]
  return ix.reduce((a, i) => s.q[i].d <= s.q[a].d ? i : a)
}

export const canDemolish = (s, k) => siteToCancel(s, k) >= 0 || (s.b[k] || 0) > demPending(s, k)

export function markDemolish(s, k) {
  if ((s.b[k] || 0) <= demPending(s, k)) return false
  s.dem = { ...(s.dem || {}), [k]: demPending(s, k) + 1 }
  return true
}

export function undoDemolish(s, k) {
  const n = demPending(s, k)
  if (!n) return false
  if (n > 1) s.dem[k] = n - 1; else delete s.dem[k]
  return true
}

// koniec tury: rozbiera zaznaczone budynki (najwyżej tyle, ile ich jeszcze stoi); zwraca [[k, ile]]
export function applyDemolish(s) {
  const out = []
  for (const k in s.dem || {}) {
    const n = Math.min(s.dem[k], s.b[k] || 0)
    if (n > 0) { s.b[k] -= n; out.push([k, n]) }
  }
  delete s.dem
  return out
}
