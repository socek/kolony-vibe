import { t, localize } from '../i18n.js'

// p – produkcja dziennie, w – pracownicy, en – zużycie energii kWh/dzień,
// crew – maks. liczba budowniczych, bt – praca potrzebna do budowy (osobodni)
export const BLD = {
  farm: { cr: 120, mi: 40, w: 10, en: 1.5, p: 8, crew: 5, bt: 30 },
  farm2: { cr: 200, mi: 70, w: 10, en: 2.5, p: 12, crew: 6, bt: 45, req: 'hydro' },
  synth: { cr: 300, mi: 120, w: 2, en: 8, p: 14, crew: 6, bt: 60, req: 'synth' },
  power: { cr: 150, mi: 60, w: 6, en: 0, p: 10, crew: 5, bt: 35 },
  power2: { cr: 240, mi: 90, w: 6, en: 0, p: 16, crew: 6, bt: 50, req: 'graph' },
  battery: { cr: 35, mi: 20, w: 0.25, en: 0, crew: 3, bt: 4 },
  fridge: { cr: 110, mi: 40, w: 2, en: 1, crew: 4, bt: 20 },
  store: { cr: 100, mi: 30, w: 2, en: 0, crew: 4, bt: 20 },
  mine: { cr: 140, mi: 20, w: 12, en: 2, p: 6, crew: 6, bt: 50 },
  mine2: { cr: 230, mi: 40, w: 14, en: 3, p: 10, crew: 8, bt: 70, req: 'drill' },
  house: { cr: 100, mi: 50, w: 2, en: 1, crew: 4, bt: 20 },
  school: { cr: 260, mi: 80, w: 4, en: 1.5, crew: 6, bt: 45 },
  hosp: { cr: 280, mi: 90, w: 3, en: 2, crew: 6, bt: 50 },
  rec: { cr: 200, mi: 60, w: 6, en: 1.5, crew: 6, bt: 50 },
  lab: { cr: 250, mi: 80, w: 8, en: 2, p: 2, crew: 8, bt: 80 },
  // handlowa stacja kosmiczna na orbicie (klucz „port” z dawnych wersji); każda kolejna to wyższy poziom stacji
  port: { cr: 600, mi: 250, w: 15, en: 3.5, p: 13, crew: 15, bt: 300, max: 3 },
  shield: { cr: 180, mi: 90, w: 0, en: 0.5, crew: 6, bt: 60, req: 'shield' },
  // fabryka robotów: p – punkty produkcji dziennie (robot kosztuje kilka punktów i minerały); hangar mieści HANGAR_CAP robotów
  factory: { cr: 400, mi: 200, w: 8, en: 5, p: 1, crew: 8, bt: 90, req: 'robotics' },
  hangar: { cr: 120, mi: 80, w: 0, en: 0.5, crew: 4, bt: 20 },
  // --- budynki tylko w niektórych scenariuszach (sc) ---
  fence: { cr: 180, mi: 60, w: 3, en: 1, crew: 4, bt: 25, sc: ['purr'] },
  pen: { cr: 150, mi: 40, w: 3, en: 0.5, crew: 4, bt: 20, sc: ['purr'] },
  kelp: { cr: 100, mi: 20, w: 6, en: 0.5, p: 9, crew: 4, bt: 20, sc: ['splash'] },
  platform: { cr: 150, mi: 80, w: 0, en: 0, crew: 4, bt: 20, sc: ['splash'] },
  golf: { cr: 250, mi: 60, w: 0, en: 0.5, crew: 4, bt: 25, sc: ['splash'], max: 18 },
  module: { cr: 200, mi: 120, w: 0, en: 0.5, crew: 5, bt: 30, sc: ['sill'] },
  gallery: { cr: 2500, mi: 800, w: 10, en: 6, crew: 20, bt: 400, sc: ['sill'], max: 1 },
  geo: { cr: 260, mi: 120, w: 5, en: 0, p: 18, crew: 6, bt: 50, sc: ['ice'] },
  icefac: { cr: 300, mi: 150, w: 8, en: 4, p: 6, crew: 6, bt: 50, sc: ['ice'] },
  gun: { cr: 220, mi: 100, w: 4, en: 1, crew: 5, bt: 40, req: 'cannon' },
  // stacja dyplomatyczna (scenariusz Przewrót): każda odkrywa 2 kolonie (src/game/coup.js)
  embassy: { cr: 450, mi: 200, w: 0, en: 1.5, crew: 4, bt: 70, max: 4, sc: ['coup'] }
}

// Grupy budynków na liście budowy
export const BLD_GROUPS = [
  { k: 'food', icon: 'food', color: 'var(--green)', ks: ['farm', 'farm2', 'synth', 'kelp', 'fridge'] },
  { k: 'ind', icon: 'mine', color: 'var(--yellow)', ks: ['power', 'power2', 'geo', 'battery', 'mine', 'mine2', 'store', 'lab', 'factory', 'hangar'] },
  { k: 'pop', icon: 'pop', color: 'var(--red)', ks: ['house', 'school', 'hosp', 'rec', 'pen', 'port', 'platform', 'module'] },
  { k: 'def', icon: 'shield', color: 'var(--cyan)', ks: ['shield', 'gun', 'fence'] },
  { k: 'goal', icon: 'res', color: 'var(--white)', ks: ['golf', 'gallery', 'icefac', 'embassy'] }
]

// Gałęzie drzewa technologii (kolumny schematu)
export const TECH_BRANCHES = [
  { k: 'food', color: 'var(--green)' },
  { k: 'ind', color: 'var(--yellow)' },
  { k: 'pop', color: 'var(--red)' },
  { k: 'def', color: 'var(--cyan)' },
  { k: 'exp', color: 'var(--white)' },
  { k: 'trade', color: 'var(--text)' }
]
// Technologie Imperium (imp): nie ma ich w drzewie. Pojawiają się tylko przez zlecenie LUJ na technologię
// (orders.js) – po przyjęciu zlecenia trafiają do s.impTech i na górę zakładki TECHNOLOGIE.
// Każda może być zaproponowana najwyżej raz w grze. fx – premie (techFx), np. farm: 0.2 = +20% plonów z farm.

// Technologie: g – gałąź, c – koszt w punktach badań, req – wymagane technologie, d – efekt
export const TECH = {
  hydro: { g: 'food', c: 40, req: [] },
  cryo: { g: 'food', c: 50, req: [] },
  synth: { g: 'food', c: 120, req: ['hydro', 'graph'] },
  graph: { g: 'ind', c: 50, req: [] },
  drill: { g: 'ind', c: 60, req: [], nosc: ['sill'] }, // kopalnia głębinowa – bez sensu na stacji bez kopalń
  supercap: { g: 'ind', c: 70, req: ['graph'] },
  auto: { g: 'ind', c: 90, req: ['graph'] },
  robotics: { g: 'ind', c: 110, req: ['auto'] },
  autonomy: { g: 'ind', c: 160, req: ['robotics', 'supercap'] },
  med: { g: 'pop', c: 80, req: [] },
  stack: { g: 'pop', c: 70, req: [] },
  creche: { g: 'pop', c: 90, req: ['med', 'auto'] },
  holo: { g: 'pop', c: 100, req: ['graph'] },
  cannon: { g: 'def', c: 70, req: [] },
  shield: { g: 'def', c: 110, req: ['graph'] },
  targeting: { g: 'def', c: 100, req: ['cannon', 'auto'] },
  sonar: { g: 'exp', c: 60, req: ['drill'] },
  rover: { g: 'exp', c: 90, req: ['sonar', 'auto'] },
  chrono1: { g: 'ind', c: 120, req: ['graph'], sc: ['ticktock'] },
  chrono2: { g: 'ind', c: 180, req: ['chrono1', 'auto'], sc: ['ticktock'] },
  stretch: { g: 'ind', c: 300, req: ['chrono2', 'med'], sc: ['ticktock'] },
  // „Bezpośredni tunel czasoprzestrzenny do stolicy” – klucz exchange został z dawnej Giełdy międzygwiezdnej (zapisy)
  exchange: { g: 'trade', c: 60, req: [] },
  propa: { g: 'trade', c: 80, req: ['exchange', 'holo'] },
  impSoil: { g: 'imp', imp: true, c: 110, req: [], fx: { farm: 0.2 } },
  impFusion: { g: 'imp', imp: true, c: 130, req: [], fx: { en: 0.2 } },
  impDrill: { g: 'imp', imp: true, c: 120, req: [], fx: { min: 0.25 }, nosc: ['sill'] },
  impArchive: { g: 'imp', imp: true, c: 140, req: [], fx: { res: 0.2 } },
  impTax: { g: 'imp', imp: true, c: 100, req: [], fx: { tax: 0.2 } },
  impAlloy: { g: 'imp', imp: true, c: 110, req: [], fx: { repair: 0.4 } },
  impCradle: { g: 'imp', imp: true, c: 120, req: [], fx: { growth: 0.25 } },
  impGuard: { g: 'imp', imp: true, c: 120, req: [], fx: { def: 0.3 } }
}
export const IMP_TECH = Object.keys(TECH).filter(k => TECH[k].imp)
// Optymalizacje – projekty laboratoriów po zbadaniu całego drzewa (src/game/projects.js): każdy poziom
// daje per premii w dziedzinie fx, koszt kolejnego poziomu rośnie o połowę (c – koszt pierwszego)
export const OPT = {
  optFarm: { fx: 'farm', per: 0.03, c: 80 },
  optEn: { fx: 'en', per: 0.03, c: 80 },
  optMin: { fx: 'min', per: 0.03, c: 80, nosc: ['sill'] },
  optRepair: { fx: 'repair', per: 0.05, c: 60 },
  optDef: { fx: 'def', per: 0.05, c: 70 }
}
// suma premii z odkrytych technologii Imperium, poziomów optymalizacji i awansów kolonii w grze bez końca
// (s.end.fx, src/game/endless.js) dla danego klucza (0, gdy żadnych)
export const techFx = (s, key) => IMP_TECH.reduce((a, k) => a + ((s.tech && s.tech[k] && TECH[k].fx[key]) || 0), 0) +
  Object.keys(OPT).reduce((a, k) => a + (OPT[k].fx === key ? ((s.opt && s.opt[k]) || 0) * OPT[k].per : 0), 0) +
  ((s.end && s.end.fx && s.end.fx[key]) || 0)

export const RES = { food: { base: 4 }, min: { base: 6 } }
// Ceny w Imperium: stacja handlowa poprawia obie strony o 5%, ale zakup zawsze zostaje droższy od sprzedaży
export const marketPrices = (s, k) => {
  const p = s.pr[k], m = s.b.port ? 1 : 0
  return { sell: p * 0.8 * 1.05 ** m, buy: p * 1.45 * 0.95 ** m }
}
// Ceny na statku handlowym w doku: mnożniki ceny bazowej losowane przy każdym przylocie (s.dockPr, market.js).
// Sprzedaż 0,92–1,12, zakup o 0,05–0,12 drożej – zawsze korzystniej niż w Imperium, nawet z premiami stacji i giełdy
// (tam sprzedaż najwyżej 0,8·1,05 = 0,84, zakup najmniej 1,45·0,95 ≈ 1,38).
export const SHIP_PR = { sell: [0.92, 1.12], spread: [0.05, 0.12] }
export const shipPrices = (s, k) => {
  const m = (s.dockPr && s.dockPr[k]) || { sell: 1.02, buy: 1.1 }
  return { sell: s.pr[k] * m.sell, buy: s.pr[k] * m.buy }
}

export const BATCAP = 25, STBASE = 150, STCAP = 250, MAINT = 1, MORK = 0.11
export const HUNGER_MAX = 12 // po tylu dniach głodu kolonia wymiera
export const DAYS = 365, YEAR = 2150, KEY = 'kolony-vibe-v2'

export const INFRA = ['battery', 'fridge', 'store', 'house', 'shield', 'platform', 'module', 'golf', 'hangar', 'embassy']
// Roboty: s.rob – liczba robotów każdego typu (robots.js). Hangar mieści HANGAR_CAP robotów, reszta stoi pod gołym niebem
// (niszczeje), a w scenariuszach z ograniczonym miejscem zajmuje miejsce: ROB_PER_SLOT robotów na jedno miejsce.
export const HANGAR_CAP = 10, ROB_PER_SLOT = 5
export const robTotal = s => Object.values(s.rob || {}).reduce((a, n) => a + n, 0)
export const hangarCap = s => ((s.b && s.b.hangar) || 0) * HANGAR_CAP
export const robOut = s => Math.max(0, robTotal(s) - hangarCap(s))
export const JOBS = ['build', 'repair', 'farm', 'farm2', 'synth', 'power', 'power2', 'mine', 'mine2', 'school', 'hosp', 'rec', 'lab', 'port', 'gun', 'hunt', 'kelp', 'geo', 'icefac', 'fence', 'pen', 'gallery', 'factory']
// domyślna kolejność zadań (wyżej = pierwsze dostaje ludzi); gracz zmienia ją w zakładce PRACOWNICY
export const JOB_ORDER = ['repair', 'farm', 'farm2', 'synth', 'kelp', 'hunt', 'power', 'power2', 'geo', 'build', 'mine', 'mine2', 'icefac', 'factory', 'lab', 'hosp', 'school', 'rec', 'port', 'gun', 'fence', 'pen', 'gallery']
export const TABS = [['raport'], ['budowa'], ['praca'], ['prad'], ['wyprawy'], ['rynek'], ['polityka'], ['nauka'], ['statystyki'], ['statek'], ['fabryka'], ['roboty'], ['kolonia']]
// zakładka „kolonia” (MAPA) jest zawsze ostatnia
export const RATIONS = [[0.75], [1], [1.25]]
export const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

// Specjaliści: jobs – stanowiska, na których dają premię; req – stanowiska tylko dla nich
export const SPEC = {
  sci: { jobs: ['lab', 'hosp'], req: ['lab', 'hosp'] },
  eng: { jobs: ['build', 'repair', 'geo', 'icefac', 'power', 'power2', 'mine', 'mine2', 'synth', 'port', 'factory'], req: [] },
  sol: { jobs: ['gun', 'fence', 'hunt'], req: [] }
}
export const SPEC_BONUS = 1.5 // sprawność specjalisty na swoim stanowisku (zwykły kolonista = 1)
export const SPEC_REQ = ['lab', 'hosp']
// kolejność zadań w tej grze: zapisana przez gracza, a brakujące (np. nowe w wersji gry) – na końcu w domyślnej kolejności
export const jobOrder = s => { const o = (s.order || []).filter(k => JOBS.includes(k)); return [...o, ...JOB_ORDER.filter(k => !o.includes(k))] }
// limit ludzi w zadaniu (0 = STOP, Infinity = bez limitu); infrastruktura nie ma limitu
export const limOf = (s, k) => INFRA.includes(k) ? Infinity : ((s.lim || {})[k] ?? Infinity)
export const jobOn = (s, k) => limOf(s, k) > 0
// Prąd (zakładka ELEKTRYCZNOŚĆ): odbiorcy w kolejności gracza; s.plim[k] – ile budynków danego typu dostaje prąd
// (brak = wszystkie). Ogrzewanie i pozostałe budynki (mieszkania, chłodnie, osłony…) są zasilane zawsze jako pierwsze.
export const PWR_ORDER = ['farm', 'farm2', 'kelp', 'synth', 'hosp', 'mine', 'mine2', 'icefac', 'factory', 'lab', 'school', 'port', 'rec', 'gun', 'fence', 'pen']
export const pwrOrder = s => { const o = (s.pwr || []).filter(k => PWR_ORDER.includes(k)); return [...o, ...PWR_ORDER.filter(k => !o.includes(k))] }
export const plimOf = (s, k) => (s.plim || {})[k] ?? Infinity
export const jobName = k => k === 'build' || k === 'repair' || k === 'hunt' ? t('job.' + k) : BLD[k].n
// pojemność magazynu danego surowca: żywność w chłodniach, minerały w magazynach minerałów
export const capOf = (s, k) => k === 'food'
  ? STBASE + (s.b.fridge || 0) * STCAP * (s.tech.cryo ? 1.5 : 1)
  : STBASE + (s.b.store || 0) * STCAP
// pojemność baterii i liczba miejsc w modułach mieszkalnych (zależą od technologii)
export const batCapOf = s => (s.b.battery || 0) * BATCAP * (s.tech.supercap ? 2 : 1)
export const HOUSE_CAP = 60
export const houseCapOf = s => (s.b.house || 0) * HOUSE_CAP * (s.tech.stack ? 1.5 : 1)
// czy technologia istnieje w scenariuszu tej gry (część technologii jest tylko w wybranych scenariuszach)
// technologia jest w scenariuszu: sc – tylko w tych scenariuszach, nosc – nie w tych (np. bez budynku, który odblokowuje)
// technologia Imperium – dopiero po przyjęciu zlecenia LUJ (s.impTech)
export const techIn = (s, k) => { const x = TECH[k], sc = s.sc || 'moon'; return (!x.sc || x.sc.includes(sc)) && !(x.nosc || []).includes(sc) && (!x.imp || (s.impTech || []).includes(k)) }
// wymagania liczące się w tym scenariuszu – technologii nieobecnych w scenariuszu nie trzeba badać
export const techReqs = (s, k) => TECH[k].req.filter(r => techIn(s, r))
// czy wszystkie wymagania technologii są odkryte
export const techReady = (s, k) => techReqs(s, k).every(r => s.tech[r])

// Teksty (nazwy, opisy, etykiety) pochodzą ze słowników w src/locales – tu stają się getterami zależnymi od języka.
localize(BLD, 'bld', ['n', 'd'])
localize(TECH, 'tech', ['n', 'd'])
localize(SPEC, 'spec', ['n', 'one'])
for (const k in RES) Object.defineProperty(RES[k], 'n', { get: () => t(k === 'food' ? 'tile.food' : 'tile.min'), enumerable: true })
for (const g of BLD_GROUPS) Object.defineProperty(g, 'n', { get: () => t('bldgrp.' + g.k), enumerable: true })
for (const b of TECH_BRANCHES) Object.defineProperty(b, 'n', { get: () => t('branch.' + b.k), enumerable: true })
// pary [wartość, etykieta] – etykieta jako getter, więc destrukturyzacja [k, l] dalej działa
const labels = (arr, prefix) => arr.forEach(x => Object.defineProperty(x, 1, { get: () => t(prefix + x[0]), enumerable: true }))
labels(TABS, 'tab.')
labels(RATIONS, 'ration.')
