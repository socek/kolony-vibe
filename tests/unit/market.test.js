import { describe, it, expect, afterEach, vi } from 'vitest'
import { newState } from '../../src/game/state.js'
import { endTurn } from '../../src/game/turn.js'
import { marketPrices, shipPrices, houseCapOf } from '../../src/game/constants.js'
import { robTrade, robTradeCan, robPrices, rollCargoRob, ROB_T, shipTrade, shipCan, shipLoad, rollCargo, rollShipLvl, rollShipPrices, shipOf, shipDepart, tickShipArrival, boardPax, paxMax, setPax, SHIPS } from '../../src/game/market.js'
import { startCampaign, tickCampaigns } from '../../src/game/campaigns.js'
import { buildBlock, slotsInfo } from '../../src/game/scenarios.js'
import { repLines } from '../../src/game/report.js'
import { fixRandom } from './helpers.js'

afterEach(() => vi.restoreAllMocks())
const st = (lvl = 3) => { const s = newState(); s.food = 100; s.min = 100; s.cr = 1000; s.b.port = lvl; s.dock = true; s.ship = {}; return s }
const docked = (lvl, mor = 80) => { const s = st(lvl); s.dock = false; s.mor = mor; tickShipArrival(s, true); s.dockLvl = lvl; return s }

describe('statek handlowy – handel', () => {
  it('handel ze statkiem jest natychmiastowy: kupno zabiera z ładowni, sprzedaż do niej dokłada', () => {
    const s = st(); s.cargo = { food: 100, min: 50 }
    const p = shipPrices(s, 'food')
    expect(shipTrade(s, 'food', -50)).toBe(true)
    expect(s.food).toBe(50)
    expect(s.cr).toBeCloseTo(1000 + 50 * p.sell)
    expect(s.cargo.food).toBe(150)
    expect(shipTrade(s, 'min', 20)).toBe(true)
    expect([s.min, s.cargo.min, shipLoad(s)]).toEqual([120, 30, 180])
  })
  it('bez statku w dokach nie da się handlować', () => {
    const s = st(); s.dock = false
    expect(shipCan(s, 'food', -10)).toBe('away')
    expect(shipTrade(s, 'food', -10)).toBe(false)
  })
  it('pełnemu statkowi nic się nie sprzeda, a od pustego nic się nie kupi', () => {
    const s = st(0); s.cargo = { food: 50, min: 0 }
    expect(shipCan(s, 'min', -10)).toBe('hold')
    expect(shipCan(s, 'food', 10)).toBe(null)
    expect(shipCan(s, 'min', 10)).toBe('cargo')
    expect(shipCan(s, 'food', 60)).toBe('cargo')
  })
  it('nie można sprzedać więcej, niż jest, ani kupić ponad miejsce i kredyty', () => {
    const s = st(); s.cargo = { food: 0, min: 1400 }
    expect(shipCan(s, 'food', -150)).toBe('stock')
    s.cr = 10
    expect(shipCan(s, 'min', 10)).toBe('cr')
    s.cr = 1e6
    expect(shipCan(s, 'min', 1000)).toBe('room')
  })
  it('ładunek przylatującego statku jest losowy i mieści się w ładowni', () => {
    for (const r of [0, 0.3, 0.99]) {
      fixRandom(r)
      const c = rollCargo(st(2))
      expect(c.food + c.min).toBeLessThanOrEqual(SHIPS[2].hold)
    }
    fixRandom(0); expect(shipLoad({ cargo: rollCargo(st(2)) })).toBe(0)
    fixRandom(0.99); expect(shipLoad({ cargo: rollCargo(st(2)) })).toBeGreaterThan(450)
  })
  it('losowe ceny na statku są zawsze korzystniejsze niż w Imperium, a zakup zawsze droższy od sprzedaży', () => {
    for (const r of [0, 0.5, 0.999]) for (const port of [0, 1]) for (const exchange of [false, true]) {
      fixRandom(r)
      const s = { pr: { food: 4, min: 6 }, b: { port }, tech: { exchange }, dockPr: rollShipPrices() }
      for (const k of ['food', 'min']) {
        const e = marketPrices(s, k), sh = shipPrices(s, k)
        expect(sh.sell).toBeGreaterThan(e.sell); expect(sh.buy).toBeLessThan(e.buy); expect(sh.buy).toBeGreaterThan(sh.sell)
      }
    }
  })
  it('ceny na statku są losowane przy przylocie i znikają przy odlocie', () => {
    const s = st(); s.dock = false
    fixRandom(0); tickShipArrival(s, true)
    const lo = shipPrices(s, 'food').sell
    shipDepart(s)
    fixRandom(0.99); tickShipArrival(s, true)
    expect(shipPrices(s, 'food').sell).toBeGreaterThan(lo)
    shipDepart(s)
    expect(s.dockPr).toBeUndefined()
  })
  it('przy odlocie raport podsumowuje handel z postoju', () => {
    fixRandom(0.99)
    const s = st(); s.cargo = { food: 0, min: 0 }
    shipTrade(s, 'min', -50)
    endTurn(s)
    expect(s.dock).toBe(false)
    expect(s.cargo).toBeUndefined()
    expect(repLines(s).map(l => l.text).join(' ')).toContain('Statek handlowy sprzedał 50 t minerałów')
  })
})

describe('statek handlowy – przyloty i pasażerowie', () => {
  it('statek przylatuje losowo – im większa stacja, tym większa dzienna szansa', () => {
    const arrives = (l, r) => { fixRandom(r); const s = st(l); s.dock = false; return !!tickShipArrival(s) }
    expect(SHIPS.map(x => x.every)).toEqual([10, 6, 4, 2])
    expect(arrives(0, 0.09)).toBe(true); expect(arrives(0, 0.11)).toBe(false)
    expect(arrives(3, 0.49)).toBe(true); expect(arrives(3, 0.51)).toBe(false)
  })
  it('statek bywa mniejszy, niż przyjmuje stacja – nigdy większy', () => {
    fixRandom(0.4); expect(rollShipLvl(st(3))).toBe(3)
    fixRandom(0.6); expect(rollShipLvl(st(3))).toBe(1)
    fixRandom(0.99); expect(rollShipLvl(st(3))).toBe(2)
    expect(rollShipLvl(st(0))).toBe(0)
    fixRandom(0.6)
    const s = st(3); s.dock = false; tickShipArrival(s, true)
    expect(shipOf(s).hold).toBe(SHIPS[1].hold)
    expect(shipLoad(s)).toBeLessThanOrEqual(SHIPS[1].hold)
  })
  it('pasażerowie czekają na pokładzie – do kolonii trafiają dopiero po przyjęciu', () => {
    fixRandom(0.5)
    const s = docked(2), pop = s.pop
    expect(s.dockPax.n).toBeGreaterThan(0)
    expect(s.pop).toBe(pop)
    expect(repLines({ report: [{ k: 'shipIn', v: { _h: 500, _l: 2, _p: s.dockPax.n }, d: 1 }] })[0].text).toContain('na pokładzie')
  })
  it('suwak przyjmuje pasażerów, ale przyjętych nie można odesłać', () => {
    fixRandom(0.5)
    const s = docked(2), pop = s.pop
    expect(setPax(s, 2)).toBe(true)
    expect(s.pop).toBe(pop + 2)
    expect(setPax(s, 0)).toBe(false)
    expect(s.pop).toBe(pop + 2)
    expect(s.dockPax.got).toBe(2)
  })
  it('nie można przyjąć więcej, niż jest wolnych miejsc', () => {
    fixRandom(0.5)
    const s = docked(3); s.pop = houseCapOf(s) - 1
    expect(paxMax(s)).toBe(1)
    setPax(s, 10)
    expect(s.dockPax.got).toBe(1)
  })
  it('nieprzyjęci odlatują ze statkiem i raport o tym mówi', () => {
    fixRandom(0.5)
    const s = docked(2)
    setPax(s, 1)
    const n = s.dockPax.n, v = shipDepart(s)
    expect(v.pax).toMatchObject({ a: 1, left: n - 1 })
    expect(s.dockPax).toBeUndefined()
  })
  it('bez stacji wahadłowiec nie ma pasażerów; im większy statek, tym więcej chętnych', () => {
    fixRandom(0.4) // < 0,5 – przylatuje największy statek, jaki przyjmuje stacja
    expect(docked(0).dockPax).toBeFalsy()
    const n = [1, 2, 3].map(l => docked(l).dockPax.n)
    expect(n[0]).toBeLessThan(n[1]); expect(n[1]).toBeLessThan(n[2])
  })
  it('chętni z kampanii zbierają się do przylotu statku, w granicach miejsc na statku', () => {
    fixRandom(0.5)
    const s = st(1); s.dock = false; s.mor = 70; s.cr = 5000; s.tech.propa = 1
    for (const k of ['holo', 'lottery', 'radio', 'influencer']) startCampaign(s, k)
    tickCampaigns(s, () => {}); tickCampaigns(s, () => {})
    const x = boardPax(s)
    expect(x.n).toBe(SHIPS[1].seats)
    expect(Object.keys(x.camp).length).toBe(4)
    expect(s.camp.every(c => c.boost === 0)).toBe(true)
  })
  it('bez stacji kampania działa tylko przez rzadkie statki czarterowe', () => {
    const s = st(0); s.pop = 50; s.cr = 2000
    startCampaign(s, 'posters')
    fixRandom(0.1) // szansa czarteru plakatów: 0,15 · 0,25 < 0,1
    tickCampaigns(s, () => {})
    expect(s.pop).toBe(50)
    expect(s.camp[0].boost).toBe(0)
    fixRandom(0.01)
    tickCampaigns(s, () => {})
    expect(s.pop).toBeGreaterThan(50)
  })
  it('na Chlupotce stacja handlowa nie zajmuje miejsca, na Parapecie zajmuje', () => {
    const a = newState('splash'); a.b.port = 1
    expect(slotsInfo(a).free('port')).toBe(true)
    expect(slotsInfo(newState('sill')).free('port')).toBe(false)
    expect(buildBlock(a, 'port')).toBe('')
  })
})

describe('statek handlowy – roboty', () => {
  it('robota można kupić tylko, jeśli statek go ma; zabiera to kredyty i miejsce w ładowni zwalnia się', () => {
    const s = st(); s.cargo = { food: 0, min: 0 }; s.cargoRob = { drone: 2 }
    const p = robPrices(s, 'drone').buy, cr = s.cr
    expect(robTradeCan(s, 'agro', 1)).toBe('cargo')
    expect(robTrade(s, 'drone', 1)).toBe(true)
    expect(s.rob.drone).toBe(1)
    expect(s.cargoRob.drone).toBe(1)
    expect(s.cr).toBeCloseTo(cr - p)
    expect(shipLoad(s)).toBe(ROB_T)
  })
  it('sprzedać można tylko własnego robota i tylko, gdy zmieści się w ładowni', () => {
    const s = st(0); s.cargo = { food: 50, min: 0 }; s.rob = { agro: 1 }
    expect(robTradeCan(s, 'miner', -1)).toBe('stock')
    expect(robTradeCan(s, 'agro', -1)).toBe('hold')
    s.cargo.food = 0
    expect(robTrade(s, 'agro', -1)).toBe(true)
    expect(s.rob.agro).toBe(0)
    expect(s.cargoRob.agro).toBe(1)
  })
  it('kupiony robot musi się gdzieś zmieścić', () => {
    const s = newState('sill'); s.dock = true; s.cr = 1e5; s.cargo = {}; s.cargoRob = { agro: 1 }
    expect(robTradeCan(s, 'agro', 1)).toBe('robRoom')
  })
  it('handel robotami trafia do raportu przy odlocie', () => {
    const s = st(); s.cargo = {}; s.cargoRob = { mech: 1 }; s.rob = { agro: 1 }
    robTrade(s, 'mech', 1); robTrade(s, 'agro', -1)
    const v = shipDepart(s).trade
    expect([v.rb, v.rs]).toEqual([1, 1])
    expect(repLines({ report: [{ k: 'ship', v, d: 1 }] })[0].text).toContain('kupił od kolonii 1 robota, sprzedał kolonii 1 robota')
    expect(s.cargoRob).toBeUndefined()
  })
  it('statek czasem przywozi roboty na sprzedaż, zawsze w granicach ładowni', () => {
    fixRandom(0.9); expect(rollCargoRob(st(0))).toEqual({})
    fixRandom(0.1)
    const s = st(1); s.cargo = { food: 190, min: 0 }
    const r = rollCargoRob(s)
    expect(Object.values(r).reduce((a, n) => a + n, 0) * ROB_T).toBeLessThanOrEqual(10)
  })
})
