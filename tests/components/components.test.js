import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { game, ui, decide, devAct } from '../../src/store.js'
import { repLines } from '../../src/game/report.js'
import { newState } from '../../src/game/state.js'
import { calc } from '../../src/game/calc.js'
import { TECH } from '../../src/game/constants.js'
import { settings, stopDefaults } from '../../src/game/stops.js'
import App from '../../src/App.vue'
import ResourceTiles from '../../src/components/ResourceTiles.vue'
import BuildTab from '../../src/components/tabs/BuildTab.vue'
import WorkTab from '../../src/components/tabs/WorkTab.vue'
import PowerTab from '../../src/components/tabs/PowerTab.vue'
import ShipTab from '../../src/components/tabs/ShipTab.vue'
import MarketTab from '../../src/components/tabs/MarketTab.vue'
import ExpeditionsTab from '../../src/components/tabs/ExpeditionsTab.vue'
import PolicyTab from '../../src/components/tabs/PolicyTab.vue'
import ResearchTab from '../../src/components/tabs/ResearchTab.vue'
import ReportTab from '../../src/components/tabs/ReportTab.vue'
import SettingsScreen from '../../src/components/screens/SettingsScreen.vue'
import MenuScreen from '../../src/components/screens/MenuScreen.vue'

beforeEach(() => {
  game.s = newState()
  Object.assign(ui, { tab: 'raport', qty: 50, screen: null, busy: false, turn: null, devMsg: '', expRange: 'near', expTeam: 5 })
  Object.assign(settings.stops, stopDefaults())
})
afterEach(() => { vi.restoreAllMocks(); localStorage.clear() })

const card = (w, text) => w.findAll('.card').find(c => c.text().includes(text))

describe('cała aplikacja', () => {
  it('renderuje się bez ostrzeżeń Vue', () => {
    const warn = vi.spyOn(console, 'warn')
    const w = mount(App)
    expect(w.text()).toContain('KOLONY')
    expect(warn).not.toHaveBeenCalled()
  })

  it('każda zakładka się otwiera', async () => {
    const w = mount(App)
    for (const b of w.findAll('.tabs button')) {
      await b.trigger('click')
      expect(w.find('.panel').text().length).toBeGreaterThan(20)
    }
  })
})

describe('kafelki zasobów', () => {
  it('pokazują stan złóż i ostrzegają o głodzie', async () => {
    const w = mount(ResourceTiles)
    expect(w.text()).toContain('złoża: 1200 t')
    game.s.hungerDays = 3
    await nextTick()
    expect(w.text()).toContain('głód: dzień 3/12')
  })
  it('kafelek energii pokazuje bilans i na ile dni starczy baterii', async () => {
    const w = mount(ResourceTiles), en = () => w.findAll('.tile').find(x => x.text().includes('Energia')).text()
    const tile = () => w.findAll('.tile').find(x => x.text().includes('Energia'))
    const c = calc(game.s), bal = Math.round(c.enProd - c.enNeed)
    expect(bal).toBeGreaterThan(0)
    expect(tile().find('.d').text()).toBe('+' + bal)
    expect(tile().find('.d').classes()).toContain('pos')
    expect(en()).not.toContain('starczy')
    game.s.b.power = 0; game.s.b.power2 = 0; game.s.b.geo = 0; game.s.energy = 30
    await nextTick()
    const need = calc(game.s).enNeed
    expect(tile().find('.d').text()).toBe(String(-Math.round(need)))
    expect(tile().find('.d').classes()).toContain('neg')
    expect(en()).toContain('baterie: starczy na ' + Math.floor(30 / need))
  })
})

describe('raport', () => {
  it('zdarzenia idą od najstarszych – wynik decyzji trafia za wcześniejsze wpisy', () => {
    game.s.report = [{ k: 'txt', t: 'wcześniejszy wpis', top: 1, day: game.s.m }, { k: 'born', v: { a: 2 }, d: 1 }]
    game.s.pending = 'trader'
    decide(0)
    const L = repLines(game.s).map(l => l.text)
    expect(L[0]).toBe('wcześniejszy wpis')
    expect(L[1]).toMatch(/^★ /) // po zdarzeniach dnia; podsumowanie dnia (liczby) zostaje pod zdarzeniami
    expect(L[2]).toMatch(/Urodziło się/)
  })
})

describe('budowa', () => {
  it('budynek bez technologii jest zablokowany', () => {
    const w = mount(BuildTab)
    expect(card(w, 'Działo magnetyczne').classes()).toContain('locked')
    expect(card(w, 'Farma hydroponiczna').classes()).not.toContain('locked')
  })

  it('BUDUJ pobiera koszt i tworzy plac budowy', async () => {
    const w = mount(BuildTab)
    const farm = card(w, 'Farma hydroponiczna')
    await farm.findAll('button').at(1).trigger('click')
    expect(game.s.cr).toBe(380)
    expect(game.s.q).toMatchObject([{ k: 'farm', d: 0 }])
    expect(w.text()).toContain('PLACE BUDOWY')
  })

  it('przycisk BUDUJ jest nieaktywny bez środków', () => {
    game.s.cr = 10
    const w = mount(BuildTab)
    expect(card(w, 'Farma hydroponiczna').findAll('button').at(1).attributes('disabled')).toBeDefined()
  })
})

describe('place budowy', () => {
  it('▼ zmienia kolejność placów, a suwak wstrzymuje budowę', async () => {
    game.s.q = [{ k: 'farm', d: 0 }, { k: 'house', d: 0 }]
    const w = mount(BuildTab)
    const names = () => w.findAll('[data-site]').map(x => x.text())
    expect(names()[0]).toContain('Farma')
    await w.find('[data-site] button[title="Niżej (mniej ważne)"]').trigger('click')
    expect(names()[0]).toContain('Moduł')
    expect(game.s.q[0].k).toBe('house')
    await w.findAll('[data-site] input[type=range]').at(0).setValue(0)
    expect(game.s.q[0].lim).toBe(0)
    expect(w.findAll('[data-site]').at(0).text()).toContain('WSTRZYMANA')
  })
})

describe('elektryczność', () => {
  it('lista odbiorców z suwakiem: odłączenie farm zapisuje limit', async () => {
    const w = mount(PowerTab)
    expect(w.findAll('[data-pwr]').length).toBeGreaterThan(0)
    const farm = w.find('[data-pwr="farm"] input[type=range]')
    await farm.setValue(0)
    expect(game.s.plim.farm).toBe(0)
    expect(w.find('[data-pwr="farm"]').text()).toContain('WYŁĄCZONE')
    await farm.setValue(farm.attributes('max'))
    expect(game.s.plim.farm).toBeUndefined()
  })
})

describe('liczniki na zakładkach', () => {
  it('BUDOWA pokazuje liczbę budów, WYPRAWY liczbę wypraw', async () => {
    game.s.q = [{ k: 'farm', d: 0 }, { k: 'house', d: 0 }]; game.s.exp = [{ r: 'near', team: 4, left: 3, days: 3 }]
    const w = mount(App)
    const tab = n => w.findAll('.tabs button').find(b => b.text().startsWith(n))
    expect(tab('BUDOWA').find('.tcount').text()).toBe('2')
    expect(tab('WYPRAWY').find('.tcount').text()).toBe('1')
    game.s.q = []; game.s.exp = []; await nextTick()
    expect(tab('BUDOWA').find('.tcount').exists()).toBe(false)
  })
  it('IMPERIUM pokazuje liczbę zleceń (oferty i przyjęte)', async () => {
    game.s.ord = { rep: 50, offers: [{ id: 1 }], active: [{ id: 2 }, { id: 3 }] }
    const w = mount(App)
    expect(w.findAll('.tabs button').find(b => b.text().startsWith('IMPERIUM')).find('.tcount').text()).toBe('3')
  })
  it('TECHNOLOGIE: nieaktywne bez laboratorium, czerwone bez naukowców, żółte bez projektu, zielone gdy wszystko zbadane', async () => {
    const w = mount(App)
    const tech = () => w.findAll('.tabs button').find(b => b.text() === 'TECHNOLOGIE')
    const cls = () => ['alldone', 'tneg', 'twarn'].filter(x => tech().classes().includes(x))
    expect(tech().attributes('disabled')).toBeDefined()
    await tech().trigger('click')
    expect(ui.tab).toBe('raport')
    game.s.b.lab = 1; game.s.spec.sci = 0
    await nextTick()
    expect(tech().attributes('disabled')).toBeUndefined()
    expect(cls()).toEqual(['tneg'])
    expect(tech().attributes('title')).toBe('W laboratoriach nie pracuje żaden naukowiec – badania stoją')
    game.s.spec.sci = 20
    await nextTick()
    expect(cls()).toEqual(['twarn'])
    game.s.rs = 'graph'
    await nextTick()
    expect(cls()).toEqual([])
    game.s.spec.sci = 3 // za mało, ale ktoś bada – żółto
    await nextTick()
    expect(cls()).toEqual(['twarn'])
    expect(tech().attributes('title')).toBe('Laboratoriom brakuje 5 naukowców – badania idą wolniej')
    await tech().trigger('click')
    expect(ui.tab).toBe('nauka')
    expect(w.find('[data-tstatus]').classes()).toContain('warn')
    expect(w.find('[data-tstatus]').text()).toBe('Laboratoriom brakuje 5 naukowców – badania idą wolniej')
    game.s.spec.sci = 0; await nextTick()
    expect(w.find('[data-tstatus]').classes()).toContain('neg')
    game.s.spec.sci = 20; await nextTick()
    expect(w.find('[data-tstatus]').exists()).toBe(false)
    for (const k of Object.keys(TECH)) game.s.tech[k] = true
    await nextTick()
    expect(cls()).toEqual(['alldone'])
    expect(w.find('[data-tstatus]').classes()).toContain('pos')
    game.s.b.lab = 0 // rozebrane laboratorium – powrót do raportu
    await nextTick(); await nextTick()
    expect(tech().attributes('disabled')).toBeDefined()
    expect(ui.tab).toBe('raport')
  })
})

describe('praca', () => {
  it('▲ przesuwa zadanie wyżej, a suwak ustawia limit ludzi', async () => {
    const w = mount(WorkTab)
    const before = w.findAll('[data-job]').map(x => x.attributes('data-job'))
    const k = before[2]
    await w.find(`[data-job="${k}"] button[title="Wyżej (ważniejsze)"]`).trigger('click')
    expect(w.findAll('[data-job]').map(x => x.attributes('data-job'))[1]).toBe(k)
    const farm = w.find('[data-job="farm"] input[type=range]')
    await farm.setValue(0)
    expect(game.s.lim.farm).toBe(0)
    expect(w.find('[data-job="farm"]').text()).toContain('STOP')
    await farm.setValue(farm.attributes('max'))
    expect(game.s.lim.farm).toBeUndefined()
  })
  it('przy zadaniu widać efekt przy obecnym limicie – zmienia się z suwakiem', async () => {
    const w = mount(WorkTab), farmTxt = () => w.find('[data-job="farm"]').text()
    const full = calc(game.s).fx.farm
    expect(full).toBeGreaterThan(0)
    expect(farmTxt()).toContain('efekt: +' + (Math.round(full * 10) / 10).toLocaleString('pl-PL') + ' t żywności/dzień')
    const farm = w.find('[data-job="farm"] input[type=range]')
    await farm.setValue(Math.floor(farm.attributes('max') / 2))
    const half = calc(game.s).fx.farm
    expect(half).toBeLessThan(full)
    expect(farmTxt()).toContain('efekt: +' + (Math.round(half * 10) / 10).toLocaleString('pl-PL') + ' t')
    await farm.setValue(0)
    expect(farmTxt()).toContain('efekt: +0 t żywności/dzień')
    expect(w.find('[data-job="repair"] .t').text()).not.toContain('×')
    expect(w.find('[data-job="build"]').text()).toContain('efekt: brak budów')
    game.s.q = [{ k: 'farm', d: 0, id: 1 }, { k: 'house', d: 0, id: 2 }, { k: 'store', d: 0, id: 3 }]
    await nextTick()
    expect(w.find('[data-job="build"]').text()).toContain('efekt: budowane 3 z 3 budynków – obsada: Farma hydroponiczna 100%, Moduł mieszkalny 100%, Magazyn minerałów 100%')
    game.s.lim.build = 3
    await nextTick()
    expect(w.find('[data-job="build"]').text()).toContain('efekt: budowane 1 z 3 budynków – obsada: Farma hydroponiczna 60%, Moduł mieszkalny 0%, Magazyn minerałów 0%')
    game.s.lim.build = 0
    await nextTick()
    expect(w.find('[data-job="build"]').text()).toContain('efekt: budowane 0 z 3 budynków – obsada: Farma hydroponiczna 0%, Moduł mieszkalny 0%, Magazyn minerałów 0%')
    expect(w.find('[data-job="power"]').text()).toMatch(/efekt: \+[\d,]+ kWh\/dzień/)
  })
})

describe('kafelek badań', () => {
  it('pokazuje badaną technologię i za ile będzie gotowa, a bez projektu – ostrzeżenie', async () => {
    game.s.b.lab = 1; game.s.spec.sci = 8; game.s.rs = 'hydro'; game.s.rp = { hydro: 0 }
    const w = mount(ResourceTiles), tile = () => w.findAll('.tile').find(x => x.text().includes('Badania'))
    expect(tile().find('.tnote').text()).toMatch(/^Aeroponika · za \d+ dn/)
    game.s.rs = null; await nextTick()
    expect(tile().find('.tnote').text()).toBe('brak projektu')
  })
})

describe('rynek', () => {
  it('zamówienie jest zablokowane dopiero, gdy nie zmieści się nawet 1 t; poniżej wybranej ilości – żółte i do limitu', async () => {
    game.s.food = 390; game.s.cr = 5000; ui.qty = 50
    const w = mount(MarketTab), kup = () => card(w, 'Żywność').findAll('button').find(b => b.text().startsWith('ZAMÓW'))
    expect(kup().attributes('disabled')).toBeUndefined()
    expect(kup().classes()).toContain('part')
    expect(kup().text()).toContain('(10 t)')
    expect(kup().attributes('title')).toBe('Tylko 10 t – Brak miejsca w chłodniach')
    await kup().trigger('click')
    expect(game.s.emp.food).toBe(10)
    expect(kup().attributes('disabled')).toBeDefined()
    expect(kup().classes()).not.toContain('part')
  })
  it('wysyłka mniejszej ilości niż wybrana – do stanu magazynu', async () => {
    game.s.food = 30; ui.qty = 50
    const w = mount(MarketTab), btn = () => card(w, 'Żywność').findAll('button').find(b => b.text().startsWith('WYŚLIJ'))
    expect(btn().text()).toContain('(30 t)')
    await btn().trigger('click')
    expect(game.s.emp.food).toBe(-30)
  })
  it('Imperium: WYŚLIJ i ZAMÓW czekają na statek, ANULUJ cofa zlecenie, a ta sama ilość w obie strony się znosi', async () => {
    game.s.food = 100; game.s.cr = 1000; ui.qty = 50
    const w = mount(MarketTab), btn = p => card(w, 'Żywność').findAll('button').find(b => b.text().startsWith(p))
    await btn('WYŚLIJ').trigger('click')
    expect([game.s.food, game.s.cr]).toEqual([100, 1000])
    expect(w.find('[data-emp="food"]').text()).toContain('wysyłka 50 t')
    expect(card(w, 'Żywność').find('.meter [data-after]').classes()).toContain('dec')
    expect(w.find('[data-after="food"]').text()).toContain('po przylocie statku z Imperium: 50/')
    await btn('ZAMÓW').trigger('click')
    expect(w.find('[data-emp="food"]').exists()).toBe(false)
    await btn('ZAMÓW').trigger('click')
    await w.find('[data-emp="food"] button').trigger('click')
    expect(game.s.emp).toEqual({})
  })
  it('statek: handel jest natychmiastowy, a pasażerów przyjmuje suwak', async () => {
    game.s.food = 100; game.s.cr = 1000; game.s.dock = true; game.s.ship = {}; game.s.b.port = 1
    game.s.dockPax = { n: 3, got: 0, camp: {} }; ui.qty = 50
    const pop = game.s.pop
    const w = mount(ShipTab), btn = p => card(w, 'Żywność').findAll('button').find(b => b.text().startsWith(p))
    await btn('SPRZEDAJ').trigger('click')
    expect(game.s.food).toBe(50)
    expect(w.find('[data-ship="food"]').text()).toContain('sprzedane na statek: 50 t')
    expect(w.find('[data-cargo="food"]').text()).toBe('na statku 50/200 t')
    expect(card(w, 'Żywność').text()).toContain('w kolonii: 50/')
    expect(w.find('[data-pax]').text()).toContain('zaproszeni 0/3')
    await w.find('[data-pax] input').setValue(2)
    expect(game.s.pop).toBe(pop) // suwak tylko wybiera
    expect(w.find('[data-invite]').text()).toBe('ZAPROŚ 2')
    await w.find('[data-invite]').trigger('click')
    expect(game.s.pop).toBe(pop + 2)
    expect(w.find('[data-pax]').text()).toContain('zaproszeni 2/3')
    expect(w.find('[data-invite]').attributes('disabled')).toBeDefined()
    await w.find('[data-pax] input').setValue(0)
    expect(w.find('[data-pax] input').element.value).toBe('2') // zaproszonych nie można odesłać
  })
  it('menu deweloperskie sprowadza statek handlowy do doków', () => {
    devAct('ship')
    expect(game.s.dock).toBe(true)
    expect(ui.devMsg).toContain('Statek handlowy w dokach')
    devAct('ship')
    expect(ui.devMsg).toBe('Statek już stoi w dokach.')
  })
  it('statek: roboty kupuje się i sprzedaje po sztuce', async () => {
    game.s.dock = true; game.s.b.port = 1; game.s.cr = 5000; game.s.cargo = {}; game.s.cargoRob = { drone: 1 }; game.s.b.hangar = 1
    const w = mount(ShipTab), row = w.find('[data-shiprob="drone"]')
    expect(row.text()).toContain('na statku 1 · w kolonii 0')
    expect(w.find('[data-shiprob="agro"]').classes()).toContain('off')
    await row.findAll('button').find(b => b.text().startsWith('KUP')).trigger('click')
    expect(game.s.rob.drone).toBe(1)
    expect(w.find('[data-shiprob="drone"]').text()).toContain('na statku 0 · w kolonii 1')
  })
  it('statek bez pasażerów pokazuje wyszarzony suwak kolonistów', () => {
    game.s.dock = true; game.s.b.port = 1; game.s.dockPax = null
    const w = mount(ShipTab), p = w.find('[data-pax]')
    expect(p.classes()).toContain('off')
    expect(p.find('input').attributes('disabled')).toBeDefined()
    expect(p.text()).toContain('zaproszeni 0/0')
    expect(p.text()).toContain('nie ma nikogo chętnego')
  })
  it('przycisk FABRYKA: nieaktywny bez fabryki, żółty bez celów; zakładka pokazuje roboty i zmienia cel', async () => {
    const w = mount(App)
    const b = () => w.findAll('.tabs button').find(x => x.text() === 'FABRYKA')
    expect(b().attributes('disabled')).toBeDefined()
    game.s.tech.robotics = 1; game.s.b.factory = 1; await nextTick()
    expect(b().attributes('disabled')).toBeUndefined()
    expect(b().classes()).toContain('twarn')
    await b().trigger('click'); expect(ui.tab).toBe('fabryka')
    const agro = w.find('[data-rob="agro"]')
    expect(agro.text()).toContain('Egzoszkielet rolniczy: 0 / cel 0')
    expect(w.find('[data-rob="drone"]').text()).toContain('Wymaga technologii: Autonomiczne roboty')
    await agro.findAll('button').find(x => x.text() === '+').trigger('click')
    expect(game.s.robTgt.agro).toBe(1)
    expect(w.find('[data-fac]').text()).toContain('Teraz: Egzoszkielet rolniczy')
    game.s.b.factory = 0; await nextTick()
    expect(ui.tab).toBe('raport')
  })
  it('zakładka ROBOTY: nieaktywna bez robotów i hangarów; pokazuje liczby, hangary i to, co roboty dają', async () => {
    const w = mount(App)
    const b = () => w.findAll('.tabs button').find(x => x.text() === 'ROBOTY')
    expect(b().attributes('disabled')).toBeDefined()
    game.s.b.hangar = 1; game.s.rob = { agro: 12, drone: 2 }; game.s.spec.sol = 0; await nextTick()
    await b().trigger('click'); expect(ui.tab).toBe('roboty')
    expect(w.find('[data-robsum]').text()).toContain('14 robotów')
    expect(w.find('[data-use="farm"]').text()).toMatch(/Na farmach \(12\)\+[\d,]+ t żywności\/dzień/)
    const h = w.find('[data-robhangar]').text()
    expect(h).toContain('HANGARY: 1'); expect(h).toContain('Roboty w hangarach10'); expect(h).toContain('Roboty na zewnątrz4')
    expect(w.find('[data-robinfo="drone"]').text()).toContain('+0,3 pkt obrony')
    game.s.rob = {}; game.s.b.hangar = 0; await nextTick()
    expect(ui.tab).toBe('raport')
  })
  it('przycisk STATEK jest aktywny tylko, gdy statek stoi w dokach', async () => {
    const w = mount(App)
    const b = () => w.findAll('.tabs button').find(x => x.text() === 'STATEK')
    expect(b().attributes('disabled')).toBeDefined()
    expect(b().attributes('title')).toMatch(/przylatuje średnio co 10 dni/)
    game.s.dock = true; await nextTick()
    expect(b().attributes('disabled')).toBeUndefined()
    await b().trigger('click'); expect(ui.tab).toBe('statek')
    game.s.dock = false; await nextTick()
    expect(ui.tab).toBe('raport')
  })
})

describe('wyprawy', () => {
  it('WYŚLIJ WYPRAWĘ zabiera ludzi i pokazuje wyprawę w terenie', async () => {
    const w = mount(ExpeditionsTab)
    await w.findAll('button').find(b => b.text() === 'WYŚLIJ WYPRAWĘ').trigger('click')
    expect(game.s.exp).toHaveLength(1)
    expect(w.text()).toContain('W TERENIE')
  })
})

describe('polityka', () => {
  it('uruchomienie kampanii pokazuje, ile jeszcze trwa', async () => {
    const w = mount(PolicyTab)
    await w.findAll('button').find(b => b.text().includes('−150 kr')).trigger('click')
    expect(game.s.camp).toHaveLength(1)
    expect(w.text()).toContain('trwa · jeszcze 10 dni')
  })
})

describe('technologie', () => {
  const block = (w, k) => w.find('[data-tech="' + k + '"]')
  const btn = (w, t) => w.findAll('button').find(b => b.text() === t)

  it('kliknięcie bloku pokazuje szczegóły i pozwala dodać do kolejki', async () => {
    const w = mount(ResearchTab)
    await block(w, 'graph').trigger('click')
    expect(w.find('.tdetail').text()).toContain('Ogniwa grafenowe')
    await btn(w, 'DODAJ DO KOLEJKI').trigger('click')
    expect(game.s.rs).toBe('graph')
    expect(block(w, 'graph').classes()).toContain('active')
  })

  it('technologia z nieodkrytymi wymaganiami jest zablokowana', async () => {
    const w = mount(ResearchTab)
    expect(block(w, 'rover').classes()).toContain('locked')
    await block(w, 'rover').trigger('click')
    expect(btn(w, 'DODAJ DO KOLEJKI')).toBeUndefined()
  })
})

describe('raport', () => {
  it('pokazuje prognozę głodu, gdy brakuje jedzenia', () => {
    game.s.b.farm = 0; game.s.food = 0
    const w = mount(ReportTab)
    expect(w.text()).toContain('GŁÓD')
  })
})

describe('menu i ustawienia', () => {
  it('menu prowadzi do ustawień', async () => {
    const w = mount(MenuScreen)
    await w.findAll('button').find(b => b.text() === 'USTAWIENIA').trigger('click')
    expect(ui.screen).toBe('settings')
  })

  it('NIC wyłącza wszystkie powody zatrzymania', async () => {
    const w = mount(SettingsScreen)
    await w.findAll('button').find(b => b.text() === 'NIC').trigger('click')
    expect(Object.values(settings.stops).every(v => v === false)).toBe(true)
  })
})
