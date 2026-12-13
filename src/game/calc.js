import { t } from '../i18n.js'
import { BLD, TECH, MAINT, INFRA, JOBS, HUNGER_MAX, SPEC, SPEC_REQ, SPEC_BONUS, techIn, techFx, PWR_ORDER, pwrOrder, plimOf, jobOrder, limOf, jobOn, capOf, batCapOf, houseCapOf } from './constants.js'
import { daysTxt } from './format.js'
import { depTotal } from './expeditions.js'
import { condMul, repairNeed, REPAIR_PER_WORKER } from './wear.js'
import { scenarioOf, seasonOf } from './scenarios.js'
import { workRate } from './workforce.js'
import { lawFx } from './laws.js'
import { PATENT_CR } from './projects.js'
import { siteCap } from './jobs.js'
import { ROB_JOBS, ROBOTS, OP_BOOST, AUTO_EFF, MECH_DEF, DRONE_DEF, ROB_EN, robCount } from './robots.js'

// Wylicza wszystko, co dzieje się w ciągu jednego dnia, bez zmieniania stanu.
export const SYNTH_MOR = 15

export function calc(s) {
  const t = s.tech, b = s.b, cap = houseCapOf(s), workRateV = workRate(s), workforce = s.pop * workRateV, enCap = batCapOf(s)
  const af = t.auto ? 0.75 : 1, wNeed = {}, E = {}
  let nb = 0
  // systemy celownicze: działa potrzebują połowy obsady
  const wMul = k => k === 'gun' && t.targeting ? 0.5 : 1
  for (const k in BLD) { wNeed[k] = b[k] * BLD[k].w * af * wMul(k); nb += b[k] }
  // budowniczowie: suma obsad placów budowy (z limitami ustawionymi na placach)
  wNeed.build = s.q.reduce((a, x) => a + siteCap(x, BLD[x.k].crew * af), 0)
  wNeed.repair = repairNeed(s) * af
  const scen = scenarioOf(s), sea = seasonOf(s) || { solar: 1, food: 1, heat: 0 }, mods = s.mods || {}
  wNeed.hunt = scen.hunt ? 8 * af : 0 // myśliwi (Mruczysko)

  // ile ludzi zadanie może dostać: potrzeba ograniczona limitem gracza (suwak w zakładce PRACOWNICY)
  const order = jobOrder(s), wCap = {}
  for (const k of [...INFRA, ...JOBS]) wCap[k] = Math.min(wNeed[k] || 0, limOf(s, k))
  // 0) roboty autonomiczne zajmują stanowiska na farmach i w kopalniach (w kolejności zadań) – ludzi potrzeba mniej
  const robA = {}, robPool = {}, opPool = {}
  for (const g in ROB_JOBS) { robPool[g] = 0; opPool[g] = 0 }
  for (const r in ROBOTS) { const R = ROBOTS[r]; if (ROB_JOBS[R.use]) (R.op ? opPool : robPool)[R.use] += robCount(s, r) }
  for (const g in ROB_JOBS) for (const k of order) {
    if (!ROB_JOBS[g].includes(k) || !jobOn(s, k)) continue
    const a = Math.min(robPool[g], wCap[k]); robA[k] = a; robPool[g] -= a
  }
  const capC = k => wCap[k] - (robA[k] || 0) // stanowiska dla ludzi
  // 1) specjaliści trafiają na swoje stanowiska w kolejności zadań (gdy ich za dużo – liczeni proporcjonalnie)
  const sp = s.spec || { sci: 0, eng: 0, sol: 0 }
  const spTot = sp.sci + sp.eng + sp.sol, spScale = spTot > workforce ? workforce / spTot : 1
  // infrastruktura ma pierwszeństwo: jeśli zwykłych pracowników nie starcza, pomagają w niej specjaliści
  const infraNeed = INFRA.reduce((a, k) => a + wNeed[k], 0), ordinary = workforce - spTot * spScale
  const infraFromSpec = Math.max(0, Math.min(spTot * spScale, infraNeed - ordinary))
  const spLeft = spTot > 0 ? 1 - infraFromSpec / (spTot * spScale) : 0
  const specA = {}
  let specUsed = infraFromSpec
  for (const T in SPEC) {
    let pool = (sp[T] || 0) * spScale * spLeft
    for (const k of order) {
      if (!SPEC[T].jobs.includes(k)) continue
      const a = Math.min(pool, Math.max(0, capC(k) - (specA[k] || 0)))
      specA[k] = (specA[k] || 0) + a; pool -= a; specUsed += a
    }
  }
  // 2) reszta (zwykli koloniści i wolni specjaliści) – najpierw infrastruktura, potem po kolei wg kolejności zadań;
  //    laboratorium i szpital obsadzają wyłącznie specjaliści
  let avail = workforce - specUsed
  const need = k => SPEC_REQ.includes(k) ? 0 : Math.max(0, capC(k) - (specA[k] || 0)), ordA = {}
  const take = ks => {
    const n = ks.reduce((a, k) => a + need(k), 0), r = n > 0 ? Math.min(1, avail / n) : 1
    ks.forEach(k => { ordA[k] = need(k) * r })
    avail -= Math.min(avail, n)
  }
  avail += infraFromSpec // ci specjaliści pracują w infrastrukturze jak zwykli koloniści
  take(INFRA)
  for (const k of order) take([k])
  // E – obsada (0..1), M – sprawność z premią specjalistów (stanowiska tylko dla specjalistów bez premii)
  // roboty z operatorem: kolonista pracujący z robotem daje więcej (najwyżej jeden robot na kolonistę)
  const M = {}, opA = {}, robShare = {}
  for (const k of [...INFRA, ...JOBS]) {
    const n = wNeed[k], st = specA[k] || 0, o = ordA[k] || 0, ra = robA[k] || 0
    if (!jobOn(s, k)) { E[k] = 0; M[k] = 0; continue }
    const g = Object.keys(ROB_JOBS).find(x => ROB_JOBS[x].includes(k))
    const op = g ? Math.min(opPool[g], st + o) : 0
    if (g) { opPool[g] -= op; opA[k] = op }
    E[k] = n > 0 ? (st + o + ra) / n : 1
    M[k] = n > 0 ? (SPEC_REQ.includes(k) ? E[k] : (o + SPEC_BONUS * st + AUTO_EFF * ra + OP_BOOST * op) / n) : 1
    // jaka część pracy na stanowisku to zasługa robotów (do zakładki ROBOTY)
    const num = o + SPEC_BONUS * st + AUTO_EFF * ra + OP_BOOST * op
    if (g && num > 0) robShare[k] = { auto: AUTO_EFF * ra / num, op: OP_BOOST * op / num }
    // zużyte i zepsute budynki pracują gorzej
    if (BLD[k]) M[k] *= condMul(s, k)
    // ustawa: obowiązkowa gimnastyka
    M[k] *= 1 + lawFx(s, 'eff')
  }
  // punkty napraw dziennie (inżynierowie naprawiają szybciej)
  const repairPts = wNeed.repair * (M.repair || 0) / Math.max(af, 0.01) * REPAIR_PER_WORKER * (1 + techFx(s, 'repair'))

  // budowniczowie trafiają na place budowy w kolejności kolejki, każdy plac najwyżej do swojego limitu
  const builders = wNeed.build * E.build, bMul = E.build > 0 ? M.build / E.build : 1
  let bl = builders
  const sites = s.q.map(x => {
    const B = BLD[x.k], need = B.crew * af, cap = siteCap(x, need), a = Math.min(bl, cap), r = need > 0 ? a / need : 0, rate = r * B.crew * bMul
    bl -= a
    return { a, need, cap, rate, pct: Math.min(100, x.d / B.bt * 100), eta: rate > 0 ? Math.ceil((B.bt - x.d) / rate) : Infinity }
  })

  let needed = 0
  for (const k in wNeed) needed += (wCap[k] ?? wNeed[k]) - (robA[k] || 0)
  // produkcja z budynku: liczba × wydajność × obsada
  const out = k => (b[k] || 0) * BLD[k].p * M[k]
  const huntFood = wNeed.hunt * (M.hunt || 0) / af * 1.3 // 1,3 t na myśliwego dziennie
  const foodCons = s.pop * 0.2 * s.ration * (1 + lawFx(s, 'food'))
  const otherFood = (out('farm') + out('farm2')) * sea.food * (mods.farmMul || 1) + out('kelp') + huntFood
  // syntezator nie robi zapasów: wytwarza tylko tyle, ile brakuje do dziennego spożycia ponad inne źródła,
  // i zużywa prąd proporcjonalnie do wykorzystania (nieużywany – wcale)
  const synthPot = out('synth'), synthUse = synthPot > 0 ? Math.min(1, Math.max(0, foodCons - otherFood) / synthPot) : 0
  const e = needed > 0 ? Math.min(1, workforce / needed) : 1
  const enProd = ((out('power') + out('power2')) * sea.solar + out('geo')) * (1 + techFx(s, 'en')) // słońce zależy od pory roku

  // Prąd: najpierw ogrzewanie i infrastruktura (mieszkania, chłodnie, osłony…), potem odbiorcy w kolejności gracza,
  // każdy typ najwyżej dla tylu budynków, ile ustawiono w zakładce ELEKTRYCZNOŚĆ.
  // P[k] – jaka część budynków danego typu pracuje z prądem (0..1); f – jaką część zapotrzebowania pokryto.
  const enUse = k => b[k] * BLD[k].en * E[k] * (k === 'synth' ? synthUse : 1)
  let enLeft = s.energy + enProd
  const give = n => { const g = Math.min(enLeft, n); enLeft -= g; return g }
  const heat = s.pop * (0.033 + sea.heat) // zimą dochodzi ogrzewanie
  const fixed = Object.keys(BLD).filter(k => BLD[k].en > 0 && !PWR_ORDER.includes(k))
  // roboty w użyciu pobierają prąd razem z infrastrukturą; mechy pracują tylko z żołnierzem
  const mechs = Math.min(robCount(s, 'mech'), sp.sol || 0), drones = robCount(s, 'drone')
  const sum = o => Object.values(o).reduce((a, v) => a + v, 0)
  const robEn = sum(robA) * ROB_EN.auto + sum(opA) * ROB_EN.op + mechs * ROB_EN.op + drones * ROB_EN.auto
  const enInfra = heat + robEn + fixed.reduce((a, k) => a + enUse(k), 0), gotInfra = give(enInfra)
  const P = {}, enWant = {}, enGot = {}
  for (const k of fixed) P[k] = enInfra > 0 ? gotInfra / enInfra : 1
  let enNeed = enInfra, enDone = gotInfra
  for (const k of pwrOrder(s)) {
    const share = b[k] > 0 ? Math.min(1, plimOf(s, k) / b[k]) : 0, want = enUse(k) * share, g = give(want)
    P[k] = want > 0 ? share * g / want : share
    enWant[k] = want; enGot[k] = g; enNeed += want; enDone += g
  }
  const f = enNeed > 0 ? enDone / enNeed : 1
  const pOut = k => out(k) * (P[k] ?? 1)
  const synthFood = synthPot * synthUse * (P.synth ?? 1)
  const foodProd = (pOut('farm') + pOut('farm2')) * sea.food * (mods.farmMul || 1) * (1 + techFx(s, 'farm')) + pOut('kelp') + huntFood + synthFood
  // kopalnie wydobywają najwyżej tyle, ile zmieści magazyn – przy pełnym stają, zamiast marnować złoża (minFull)
  const minPot = (pOut('mine') + pOut('mine2')) * (1 + techFx(s, 'min')), deps = depTotal(s), minRoom = Math.max(0, capOf(s, 'min') - s.min)
  const minProd = Math.min(minPot, deps, minRoom), minFull = minPot > 0 && deps > 0 && minRoom < Math.min(minPot, deps), resProd = pOut('lab') * (1 + lawFx(s, 'res')) * (1 + techFx(s, 'res'))
  // laboratoria bez technologii do zbadania pracują nad projektem (src/game/projects.js); patenty dają kredyty
  const labIdle = !s.rs && !nextTech(s), patentInc = labIdle && s.proj === 'patent' ? resProd * PATENT_CR : 0
  const taxInc = s.pop * s.tax * 0.0167 * (1 + lawFx(s, 'tax')) * (1 + techFx(s, 'tax')), trade = pOut('port'), maint = nb * MAINT + lawFx(s, 'cr')
  const unemp = avail
  const foodAfter = s.food + foodProd - foodCons
  const shortRatio = foodAfter < 0 && foodCons > 0 ? Math.min(1, -foodAfter / foodCons) : 0
  // głód: każdy dzień niedoboru wydłuża okres głodu i zabija coraz więcej osób; dnia HUNGER_MAX giną wszyscy.
  // Dzień pełnego jedzenia kończy głód, ale przy racjach głodowych tylko wstrzymuje umieranie.
  const hd = s.hungerDays || 0, starving = shortRatio > 0
  const hungerNext = starving ? hd + 1 : (s.ration >= 1 ? 0 : hd)
  // szpitale (obsadzone przez naukowców): słabsze epidemie, mniej zgonów z głodu, szybszy przyrost
  const hospRed = 1 - Math.pow(0.6, (b.hosp || 0) * E.hosp * P.hosp)
  const hungerDeaths = !starving ? 0 : hungerNext >= HUNGER_MAX ? s.pop : s.pop * 0.012 * hungerNext * (0.5 + 0.5 * shortRatio) * (1 - 0.3 * hospRed)
  // szkoły: tylu specjalistów dziennie kształcą
  const train = (b.school || 0) * E.school * P.school * 0.25
  // brak specjalistów na stanowiskach tylko dla nich
  const sciMissing = SPEC_REQ.reduce((a, k) => a + wNeed[k] - (specA[k] || 0), 0)
  const recB = 20 * (1 - Math.pow(0.75, b.rec * E.rec * P.rec * (t.holo ? 2 : 1)))
  // obrona: obsadzone i zasilone działa; każde kolejne daje coraz mniej
  // fauna (Mruczysko): ogrodzenia soniczne zmniejszają straty; zagrody oswajają mruczki
  const faunaRed = 1 - Math.pow(0.7, (b.fence || 0) * (M.fence || 0) * P.fence), tameRate = (b.pen || 0) * (E.pen || 0) * P.pen * 0.2
  const tameMor = Math.min(10, (s.tamed || 0) * 0.2), iceProd = pOut('icefac')
  const robDef = mechs * MECH_DEF + drones * DRONE_DEF
  const def = ((b.gun || 0) * M.gun * P.gun * (t.targeting ? 1.5 : 1) + robDef) * (1 + lawFx(s, 'def')) * (1 + techFx(s, 'def')), defRed = 1 - Math.pow(0.75, def)
  // przeludnienie: −2 morale od razu, do tego 0,7 pkt za każdy 1% ponad pojemność modułów (najwyżej −45)
  const crowd = s.pop > cap + 0.5 ? Math.min(45, 2 + (s.pop - cap) / Math.max(cap, 1) * 70) : 0
  const unempPen = s.pop > 0 ? unemp / s.pop * 30 : 0, black = (1 - f) * 30, starv = shortRatio * 40
  // syntetyczne jedzenie nie smakuje: kara proporcjonalna do jego udziału w diecie (do −15, gdy całe jest z syntezatorów)
  const synthMor = foodCons > 0 ? SYNTH_MOR * Math.min(1, synthFood / foodCons) : 0
  let mt = 55 - (s.tax - 10) * 1.5 + (s.ration - 1) * 40 + recB + tameMor - crowd - unempPen - black - starv - synthMor - (s.cr < 0 ? 10 : 0) + lawFx(s, 'mor')
  mt = Math.max(0, Math.min(100, mt))
  const foodCap = capOf(s, 'food'), minCap = capOf(s, 'min'), foodWaste = Math.max(0, foodAfter - foodCap), minWaste = Math.max(0, s.min + minProd - minCap)
  // efekt każdego zadania przy obecnej obsadzie i limitach (zakładka PRACOWNICY): wartość w jednostce zadania
  const farmFx = k => pOut(k) * sea.food * (mods.farmMul || 1)
  const fx = {
    farm: farmFx('farm'), farm2: farmFx('farm2'), kelp: pOut('kelp'), synth: synthFood, hunt: huntFood,
    power: out('power') * sea.solar, power2: out('power2') * sea.solar, geo: out('geo'),
    mine: pOut('mine'), mine2: pOut('mine2'), lab: resProd, port: trade, icefac: iceProd,
    school: train, hosp: hospRed * 100, rec: recB, gun: defRed * 100, fence: faunaRed * 100, pen: tameRate,
    build: sites.filter(x => x.rate > 0).length, repair: repairPts, factory: pOut('factory')
  }
  const enStore = Math.max(0, Math.min(enCap, s.energy + enProd - enDone)), enWaste = Math.max(0, s.energy + enProd - enDone - enCap)
  const facPts = pOut('factory')
  // ile dodają roboty: żywność i minerały dziennie (osobno z operatorem i autonomiczne), punkty obrony
  const robFx = { farm: { op: 0, auto: 0 }, mine: { op: 0, auto: 0 }, def: { op: mechs * MECH_DEF, auto: drones * DRONE_DEF } }
  const minScale = minPot > 0 ? minProd / minPot : 0
  for (const g in ROB_JOBS) for (const k of ROB_JOBS[g]) {
    const sh = robShare[k]
    if (!sh) continue
    const v = g === 'farm' ? (k === 'kelp' ? pOut(k) : pOut(k) * sea.food * (mods.farmMul || 1)) : pOut(k) * minScale
    robFx[g].op += v * sh.op; robFx[g].auto += v * sh.auto
  }
  return { minFull, labIdle, patentInc, robFx, facPts, robA, opA, robEn, robDef, mechs, drones, fx, faunaRed, tameRate, tameMor, iceProd, huntFood, season: seasonOf(s),  repairPts, E, M, specA, ordA, wCap, synthPot, synthUse, synthFood, synthMor, sciMissing, train, hospRed, spTot, wNeed, builders, sites, foodCap, minCap, foodWaste, minWaste, enCap, enStore, enWaste, cap, workforce, workRate: workRateV, needed, e, f, P, enWant, enGot, enInfra, gotInfra, heat, enProd, enNeed, foodProd, foodCons, minPot, deps, minProd, resProd, taxInc, trade, maint, unemp, shortRatio, hungerNext, hungerDeaths, mt, crowd, unempPen, black, starv, recB, def, defRed }
}

// najtańsza niezbadana technologia dostępna w scenariuszu tej gry (undefined – wszystko zbadane)
export const nextTech = s => Object.entries(TECH).filter(([k]) => !s.tech[k] && techIn(s, k)).map(e => e[1]).sort((a, b) => a.c - b.c)[0]
export const techPct = (s, k) => Math.min(100, (s.rp[k] || 0) / TECH[k].c * 100)
export function techEta(s, k, c) {
  if (c.resProd <= 0) return t('rt.noSci')
  return t('rt.eta', { d: daysTxt(Math.ceil((TECH[k].c - (s.rp[k] || 0)) / c.resProd)) })
}
