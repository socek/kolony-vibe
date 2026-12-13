import { OPT } from './constants.js'

// Projekty laboratoriów, gdy nie ma już czego badać (całe drzewo zbadane, żadnej technologii Imperium w toku):
// - patenty: punkty badań zamieniają się w kredyty (PATENT_CR za punkt), liczone w calc jako patentInc,
// - optymalizacje (OPT w constants.js): punkty zbierają się w s.pp[k]; po uzbieraniu optCost poziom s.opt[k] rośnie o 1.
// Wybrany projekt: s.proj (null – laboratoria czekają). Technologie zawsze mają pierwszeństwo przed projektami.
export const PATENT_CR = 3
export const PROJECTS = ['patent', ...Object.keys(OPT)]
export const projAvail = (s, k) => k === 'patent' || (!!OPT[k] && !(OPT[k].nosc || []).includes(s.sc || 'moon'))
export const optLevel = (s, k) => (s.opt && s.opt[k]) || 0
export const optCost = (s, k) => Math.round(OPT[k].c * Math.pow(1.5, optLevel(s, k)))
export const optPct = (s, k) => Math.min(100, ((s.pp && s.pp[k]) || 0) / optCost(s, k) * 100)

// wybór projektu (null – żaden); ten sam drugi raz – odznacza
export function setProject(s, k) {
  if (k && !projAvail(s, k)) return false
  s.proj = k && s.proj !== k ? k : null
  return true
}

// dzień pracy laboratoriów nad optymalizacją; zwraca nowy poziom, gdy został osiągnięty
export function tickProject(s, pts) {
  const k = s.proj
  if (!k || k === 'patent' || !projAvail(s, k) || pts <= 0) return null
  s.pp = { ...(s.pp || {}), [k]: ((s.pp && s.pp[k]) || 0) + pts }
  const need = optCost(s, k)
  if (s.pp[k] < need) return null
  s.pp[k] -= need
  s.opt = { ...(s.opt || {}), [k]: optLevel(s, k) + 1 }
  return s.opt[k]
}
