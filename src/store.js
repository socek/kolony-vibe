import { moveJob, shiftJob, setLim, movePwr, shiftPwr, setPlim, newSite, moveSite, shiftSite, setSiteLim } from './game/jobs.js'
import { setProject } from './game/projects.js'
import { payTribute } from './game/endless.js'
import { acceptCol, deliverCol, launchCoup } from './game/coup.js'
import { siteToCancel, markDemolish, undoDemolish, siteRefund } from './game/demolish.js'
import { t } from './i18n.js'
import { reactive, computed } from 'vue'
import { BLD, TECH, DAYS, marketPrices } from './game/constants.js'
import { calc } from './game/calc.js'
import { newState, save, load } from './game/state.js'
import { endTurn, clampStore, snapshot } from './game/turn.js'
import { EVENTS } from './game/events.js'
import { dateOf } from './game/format.js'
import { beep } from './game/audio.js'
import { settings, stopWhy } from './game/stops.js'
import { sendExpedition, stopRepeat, addDeposit, nbTrade } from './game/expeditions.js'
import { shipTrade, setPax, tickShipArrival, robTrade } from './game/market.js'
import { empAdd, empCancel } from './game/empireTrade.js'
import { moveRob, shiftRob, setRobTarget, robTarget, hasRobots } from './game/robots.js'
import { startCampaign } from './game/campaigns.js'
import { accept, deliver, makeOffer, ensureOrders } from './game/orders.js'
import { queueTech, unqueueTech, researchNow, nextResearch } from './game/research.js'
import { resolveChoice } from './game/choices.js'
import { syncCond } from './game/wear.js'
import { pickHint } from './game/hints.js'
import { toggleLaw } from './game/laws.js'
import { saveSlot, loadSlot, deleteSlot, importText } from './game/saves.js'
import { track } from './analytics.js'
import { specTargets, setSpecTarget, dismissSpec, moveSpec, shiftSpec } from './game/specialists.js'
import { playTheme, themeFor } from './game/music.js'
import { buildBlock, endless } from './game/scenarios.js'
import { BADGES, newBadges } from './game/badges.js'
import { hall, recordGame, grantBadges } from './game/scores.js'

const loaded = load(), saved = loaded.s
const resumable = saved && !saved.over ? saved : null

// game.s – stan gry (zapisywany), ui – stan interfejsu
export const game = reactive({ s: resumable || newState() })
export const ui = reactive({
  tab: 'raport', qty: 50, expRange: 'near', expTeam: 5, expGoal: 'dep', expSol: 0, expEng: 0, expRepeat: false, screen: 'boot', from: null, bootPlayed: false, busy: false, turn: null, devMsg: '',
  savedDay: resumable ? resumable.m : null, saveDropped: loaded.dropped, lastPlace: null, turnsDone: 0, hint: null, reasons: [],
  // telefon: wysuwane menu (src/drawers.js) – mobile: tryb włączony, drawer: null | 'tabs' | 'menu', swipeHint: wskazówka o gestach
  mobile: false, drawer: null, swipeHint: false
})
export const c = computed(() => calc(game.s))

const persist = () => save(game.s)

// TECHNOLOGIE bez laboratorium są nieaktywne (także skrót klawiszowy)
export function setTab(t) { if (t === 'nauka' && !(game.s && game.s.b.lab > 0)) return; if (t === 'fabryka' && !(game.s && game.s.b.factory > 0)) return; if (t === 'roboty' && !hasRobots(game.s)) return; if (t === 'statek' && !(game.s && game.s.dock)) return; ui.tab = t; ui.drawer = null; beep(880, 0.03) }
// from – ekran, z którego przyszliśmy (ZASADY, O GRZE i ZMIANY wracają tam, skąd je otwarto: ekran startowy albo menu)
export function showScreen(name) { ui.from = ui.screen; ui.screen = name }
export function closeScreen() { ui.screen = null; ui.from = null; ui.drawer = null }
export function goBack() { ui.screen = ui.from || null; ui.from = null }

// NOWA GRA prowadzi do wyboru scenariusza, a wybór scenariusza – do wstępu fabularnego
export function newGame() { ui.screen = 'scenarios' }
export function startScenario(k) { game.s = newState(k); track('game_start', { scenario: k }); ui.tab = 'raport'; ui.saveDropped = false; persist(); ui.screen = 'intro' }

// zapisy: przejście na wczytaną grę (ze slotu albo importu)
function useGame(st) {
  game.s = st; ui.tab = 'raport'; ui.saveDropped = false; ui.savedDay = st.over ? null : st.m
  persist(); track('game_load')
  ui.from = null; ui.screen = st.over ? 'end' : null
}
export function saveGameSlot(i) { const ok = saveSlot(i, game.s); if (ok) beep(700, 0.08); return ok }
export function loadGameSlot(i) { const st = loadSlot(i); if (st) useGame(st); return !!st }
export function deleteGameSlot(i) { deleteSlot(i) }
export async function importGame(text) { const st = await importText(text); if (st) useGame(st); return !!st }

export function build(k) {
  const s = game.s, x = BLD[k]
  if (buildBlock(s, k)) return
  s.cr -= x.cr; s.min -= x.mi; s.q.push(newSite(s, k))
  track('build', { building: k, day: s.m })
  beep(520, 0.08); persist()
}
// anulowanie budowy: zwrot według postępu (siteRefund) – niezaczęta w całości, przy trwającej przepada połowa zużytego
export function cancelSite(i) {
  const s = game.s, x = s.q.splice(i, 1)[0]
  if (x) { const r = siteRefund(x); s.cr += r.cr; s.min += r.mi; clampStore(s) }
  beep(180, 0.08); persist()
}
// kolejność placów budowy (id placu) i limit budowniczych na placu
export function siteTo(id, before) { if (moveSite(game.s, id, before)) { beep(600, 0.03); persist() } }
export function siteShift(id, d) { if (shiftSite(game.s, id, d)) { beep(600, 0.03); persist() } }
export function siteLimit(id, v) { setSiteLim(game.s, id, v); persist() }
// rozbiórka: najpierw plac zaplanowany, potem trwający, a na końcu istniejący budynek – z końcem tury (src/game/demolish.js)
export function demolish(k) {
  const s = game.s, i = siteToCancel(s, k)
  if (i >= 0) return cancelSite(i)
  if (markDemolish(s, k)) { beep(180, 0.08); persist() }
}
export function undoDemolishB(k) { if (undoDemolish(game.s, k)) { beep(520, 0.05); persist() } }

// scenariusz Przewrót (src/game/coup.js): zlecenia kolonii i ogłoszenie przewrotu
export function acceptColB(id) { if (acceptCol(game.s, id)) { beep(660, 0.05); persist() } }
export function deliverColB(id) { if (deliverCol(game.s, id)) { beep(990, 0.1); persist() } }
export function launchCoupB() {
  const r = launchCoup(game.s)
  if (!r) return null
  beep(r.win ? 880 : 150, 0.3)
  afterTurns()
  return r
}

// danina Imperium w grze bez końca (src/game/endless.js)
export function payTributeB() { if (payTribute(game.s)) { beep(990, 0.12); persist() } }

// projekt laboratoriów po zbadaniu całego drzewa (src/game/projects.js)
export function chooseProject(k) { if (setProject(game.s, k)) { beep(880, 0.04); persist() } }

export const prices = k => marketPrices(game.s, k)
// Imperium: wysyłka i zamówienie trafiają na statek, który odleci na koniec dnia (rozliczenie w następnej turze)
// a – ile ton (domyślnie wybrana ilość; przycisk podaje mniej, gdy całej ilości nie da się przehandlować)
export function empSend(k, a = ui.qty) { if (a > 0 && empAdd(game.s, k, -a)) { beep(740, 0.05); persist() } }
export function empRequest(k, a = ui.qty) { if (a > 0 && empAdd(game.s, k, a)) { beep(740, 0.05); persist() } }
// fabryki: cele produkcji robotów i priorytet
export function robTgt(k, v) { setRobTarget(game.s, k, v); persist() }
export function robStep(k, d) { setRobTarget(game.s, k, robTarget(game.s, k) + d); beep(660, 0.03); persist() }
export function robTo(k, before) { if (moveRob(game.s, k, before)) { beep(660, 0.03); persist() } }
export function robShift(k, d) { if (shiftRob(game.s, k, d)) { beep(660, 0.03); persist() } }
export function cancelEmp(k) { empCancel(game.s, k); beep(440, 0.05); persist() }
// statek handlowy w dokach: handel natychmiastowy (w granicach ładowni) i przyjmowanie pasażerów
export function shipSell(k, a = ui.qty) { if (a > 0 && shipTrade(game.s, k, -a)) { beep(740, 0.05); persist() } }
export function shipBuy(k, a = ui.qty) { if (a > 0 && shipTrade(game.s, k, a)) { beep(740, 0.05); persist() } }
export function shipRobBuy(k) { if (robTrade(game.s, k, 1)) { beep(740, 0.05); persist() } }
export function shipRobSell(k) { if (robTrade(game.s, k, -1)) { beep(740, 0.05); persist() } }
export function shipPax(v) { if (setPax(game.s, v)) persist() }

export function setRation(r) { game.s.ration = r; persist() }
export function setTax(v) { game.s.tax = v }
export const saveNow = persist
// cele specjalistów: d = +1/−1 zmienia cel (z AUTO przechodzi na cel ręczny), null wraca do AUTO
export function specTarget(T, d) {
  const s = game.s
  if (d == null) setSpecTarget(s, T, null)
  else setSpecTarget(s, T, specTargets(s, c.value)[T] + d)
  beep(600, 0.03); persist()
}
export function dismiss(T) { if (dismissSpec(game.s, T)) { beep(300, 0.06); persist() } }
// priorytet szkół: kolejność specjalizacji
export function specTo(T, before) { if (moveSpec(game.s, T, before)) { beep(600, 0.03); persist() } }
export function specShift(T, d) { if (shiftSpec(game.s, T, d)) { beep(600, 0.03); persist() } }
// kolejność zadań i limity ludzi
export function moveTo(k, before) { moveJob(game.s, k, before); beep(600, 0.03); persist() }
export function shift(k, d, visible) { if (shiftJob(game.s, k, d, visible)) { beep(600, 0.03); persist() } }
export function limit(k, v) { setLim(game.s, k, v); persist() }
// kolejność odbiorców prądu i liczba zasilanych budynków
export function pwrTo(k, before) { movePwr(game.s, k, before); beep(600, 0.03); persist() }
export function pwrShift(k, d, visible) { if (shiftPwr(game.s, k, d, visible)) { beep(600, 0.03); persist() } }
export function pwrLimit(k, v) { setPlim(game.s, k, v); persist() }
// stała wyprawa: przerwanie (wraca w terminie, ale już nie wyrusza znowu)
export function stopExpRepeat(i) { if (stopRepeat(game.s, i)) { beep(300, 0.05); persist() } }
export function sendExp() { if (sendExpedition(game.s, ui.expRange, ui.expTeam, ui.expGoal, ui.expSol, ui.expEng, ui.expRepeat)) { track('expedition', { range: ui.expRange, goal: ui.expGoal, team: ui.expTeam }); ui.expSol = 0; ui.expEng = 0; beep(440, 0.12); persist() } }
export function neighborTrade(k) { if (nbTrade(game.s, k)) { beep(740, 0.05); persist() } }
export function law(k) { if (toggleLaw(game.s, k, t)) { track('law', { law: k, on: game.s.laws.includes(k) }); beep(650, 0.08); persist() } }
export function campaign(k) { if (startCampaign(game.s, k)) { track('campaign', { campaign: k }); beep(700, 0.1); persist() } }
// decyzja w zdarzeniu z wyborem
export function decide(i) {
  const s = game.s
  if (!s.pending) return
  const ev = s.pending, txt = resolveChoice(s, s.pending, i)
  if (!txt) return
  track('choice', { event: ev, option: i })
  if (!Array.isArray(s.report)) s.report = []
  s.report.push({ k: 'txt', t: '★ ' + txt, c: 'sub', day: s.m - 1, top: 1, i: 'event' })
  s.pending = null
  beep(600, 0.08); persist(); closeScreen()
}
export function acceptOrder(id) { if (accept(game.s, id)) { track('order_accept'); beep(700, 0.08); persist() } }
export function deliverOrder(id) {
  const txt = deliver(game.s, id)
  if (!txt) return
  game.s.report.push({ k: 'txt', t: t('ord.prefix') + txt, c: 'pos', day: game.s.m - 1, top: 1, i: 'cr' })
  beep(990, 0.12); persist()
}
export function research(k) { if (queueTech(game.s, k)) { track('research', { tech: k }); beep(880, 0.08); persist() } }
export function unresearch(k) { unqueueTech(game.s, k); beep(300, 0.05); persist() }
export function researchFirst(k) { if (researchNow(game.s, k)) { beep(990, 0.08); persist() } }

// po każdym dniu: nowe odznaki; po końcu gry: zapis do tabeli wyników
function checkBadges() {
  const s = game.s, nb = newBadges(s, hall.badges)
  if (!nb.length) return
  grantBadges(nb)
  for (const k of nb) track('badge_earned', { badge: k, scenario: s.sc || 'moon', day: s.m })
  s.earned = [...(s.earned || []), ...nb]
  for (const k of nb) s.report.push({ k: 'txt', t: t('turn.badge', { n: BADGES.find(b => b.k === k).n }), c: 'pos', top: 1, i: 'badge' })
  beep(1200, 0.12)
}
function afterTurns() {
  checkBadges()
  if (game.s.over) ui.lastPlace = recordGame(game.s) || ui.lastPlace
  persist(); ui.tab = 'raport'; ui.turnsDone++
  if (game.s.over) { track('game_end', { scenario: game.s.sc || 'moon', result: game.s.over.win ? 'win' : 'lose', reason: game.s.over.t, day: game.s.m, place: ui.lastPlace || 0 }); ui.screen = 'end'; beep(game.s.over.win ? 880 : 150, 0.4) }
  else showHint()
  ui.reasons = []
}
// podpowiedź kontekstowa przy pierwszym wystąpieniu sytuacji (decyzja i koniec gry mają pierwszeństwo)
function showHint() {
  const s = game.s
  if (!settings.hints || s.pending) return
  const k = pickHint(ui.reasons, s.hintsShown || [], settings.hintOff)
  if (!k) return
  s.hintsShown = [...(s.hintsShown || []), k]
  ui.hint = k; ui.screen = 'hint'
}
export function closeHint(never) { if (never && ui.hint) settings.hintOff[ui.hint] = true; ui.hint = null; persist(); closeScreen() }
// muzyka: motyw zależny od sytuacji (spokój / kryzys / zwycięstwo / porażka), wyłączana w ustawieniach
export function syncMusic() { playTheme(settings.music ? themeFor(game.s, c.value) : null) }
export function showStats() { ui.tab = 'statystyki'; closeScreen() }

// Rozgrywa n dni z animacją; przy n > 1 zatrzymuje się na ważnych wydarzeniach.
export function advance(n) {
  const s = game.s
  if (ui.busy || s.over) return
  ui.busy = true
  // KONIEC DNIA i ▶▶ 7 DNI jako osobne zdarzenia
  track(n === 1 ? 'end_day' : 'skip_7_days', { day: s.m, scenario: s.sc || 'moon' })
  const p0 = snapshot(s)
  const label = () => { const e = endless(game.s); return { day: e ? game.s.m + 1 : Math.min(game.s.m + 1, DAYS), date: dateOf(game.s.m + 1, e) } }
  ui.turn = { ...label(), fill: 0, out: false }
  let i = 0, why = []
  const step = () => {
    const raw = endTurn(game.s, i > 0, settings.auto)
    ui.reasons.push(...raw)
    why = raw.filter(k => k === 'over' || k === 'choice' || (n > 1 && settings.stops[k]))
    i++
    persist() // zapis od razu, nie dopiero po animacji
    ui.tab = 'raport'
    ui.turn.fill = n > 1 ? i / n * 100 : 100
    beep(330 + i * 60, 0.04)
    if (i < n && !why.length) { Object.assign(ui.turn, label()); setTimeout(step, 90) } else finish()
  }
  const finish = () => {
    if (n > 1) {
      game.s.prev = p0
      if (i < n && !game.s.over) game.s.report.push({ k: 'txt', t: t('stop.halted', { n: i, why: why.map(stopWhy).join(', ') }), c: 'stop', top: 1 })
    }
    beep(660, 0.06)
    setTimeout(() => {
      ui.turn.out = true
      setTimeout(() => { ui.turn = null; ui.busy = false; afterTurns(); if (game.s.pending && !game.s.over) ui.screen = 'choice' }, 200)
    }, n > 1 ? 150 : 200)
  }
  setTimeout(step, n > 1 ? 120 : 200)
}

// --- menu deweloperskie ---
export function devAct(a) {
  const s = game.s
  ui.devMsg = ''
  if (a === 'finish') { s.q.forEach(x => s.b[x.k]++); ui.devMsg = 'Ukończono budów: ' + s.q.length + '.'; s.q = [] }
  else if (a === 'fill') { const cc = calc(s); s.food = cc.foodCap; s.min = cc.minCap; s.energy = cc.enCap; ui.devMsg = 'Magazyny pełne.' }
  else if (a === 'cash') { s.cr += 1000; ui.devMsg = '+1000 kr.' }
  else if (a === 'alltech') { for (const k in TECH) s.tech[k] = 1; s.rs = null; s.rp = {}; s.rq = []; ui.devMsg = 'Odkryto wszystkie technologie.' }
  else if (a === 'repairall') { syncCond(s); for (const k in s.cond) for (const x of s.cond[k]) { x.c = 100; x.broken = false } ui.devMsg = 'Wszystkie budynki naprawione.' }
  else if (a === 'order') { ensureOrders(s); makeOffer(s); ui.devMsg = 'Nowa oferta zlecenia LUJ (zakładka IMPERIUM).' }
  else if (a === 'dep') { addDeposit(s, 'Złoże deweloperskie', 1000); ui.devMsg = 'Dodano złoże 1000 t.' }
  else if (a === 'ship') {
    if (s.dock) ui.devMsg = 'Statek już stoi w dokach.'
    else { const x = tickShipArrival(s, true); ui.devMsg = 'Statek handlowy w dokach (zakładka STATEK)' + (x.pax ? ', na pokładzie chętnych: ' + x.pax : '') + '.' }
  }
  else if (a === 'expback') { s.exp.forEach(x => x.left = 1); ui.devMsg = 'Wyprawy wrócą na koniec dnia.' }
  else if (a.startsWith('ch:')) { if (!s.pending) { s.pending = a.slice(3); ui.screen = 'choice'; persist(); return } ui.devMsg = 'Najpierw rozstrzygnij bieżącą decyzję.' }
  else if (a === 'revive') { s.over = null; ui.devMsg = 'Gra wznowiona.' }
  else if (a === 'skip7' || a === 'skip30') {
    const n = a === 'skip7' ? 7 : 30, p0 = snapshot(s)
    let i = 0
    while (i < n && !s.over && !s.pending) { endTurn(s, i > 0, settings.auto); i++ }
    s.prev = p0
    ui.devMsg = 'Przewinięto ' + i + ' dni bez zatrzymywania.'
    if (s.over) { afterTurns(); return }
  } else if (a.startsWith('ev')) {
    const m = EVENTS[+a.slice(2)](s)
    ui.devMsg = m ? '★ ' + m : 'Zdarzenie nie miało zastosowania.'
    if (m) { if (!Array.isArray(s.report)) s.report = []; s.report.push({ k: 'txt', t: '★ ' + m, c: 'sub', day: s.m, top: 1, i: 'event' }) }
  }
  s.mor = Math.max(0, Math.min(100, s.mor))
  persist()
}
export function devSet(obj, key, value) { obj[key] = +value || 0; persist() }
export function devTech(k, on) {
  const s = game.s
  if (on) { s.tech[k] = 1; s.rq = (s.rq || []).filter(q => q !== k); if (s.rs === k) { s.rs = null; nextResearch(s) } } else delete s.tech[k]
  persist()
}
