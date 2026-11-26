import { describe, it, expect, afterEach, vi } from 'vitest'
import { newState } from '../../src/game/state.js'
import { endTurn } from '../../src/game/turn.js'
import { marketPrices, houseCapOf } from '../../src/game/constants.js'
import { shipTrade, shipCan, shipNet, shipDepart, tickShipArrival, boardPax, paxMax, setPax, SHIPS } from '../../src/game/market.js'
import { startCampaign, tickCampaigns } from '../../src/game/campaigns.js'
import { buildBlock, slotsInfo } from '../../src/game/scenarios.js'
import { repLines } from '../../src/game/report.js'
import { fixRandom } from './helpers.js'

afterEach(() => vi.restoreAllMocks())
const st = (lvl = 3) => { const s = newState(); s.food = 100; s.min = 100; s.cr = 1000; s.b.port = lvl; s.dock = true; s.ship = {}; return s }
const docked = (lvl, mor = 80) => { const s = st(lvl); s.dock = false; s.mor = mor; tickShipArrival(s, true); return s }

describe('statek handlowy – handel', () => {
  it('handel ze statkiem jest natychmiastowy', () => {
    const s = st(), p = marketPrices(s, 'food')
    expect(shipTrade(s, 'food', -50)).toBe(true)
    expect(s.food).toBe(50)
    expect(s.cr).toBeCloseTo(1000 + 50 * p.sell)
    expect(shipTrade(s, 'min', 20)).toBe(true)
    expect(s.min).toBe(120)
  })
  it('bez statku w dokach nie da się handlować', () => {
    const s = st(); s.dock = false
    expect(shipCan(s, 'food', -10)).toBe('away')
    expect(shipTrade(s, 'food', -10)).toBe(false)
  })
  it('nie można sprzedać więcej, niż jest, ani kupić ponad miejsce i kredyty', () => {
    const s = st()
    expect(shipCan(s, 'food', -150)).toBe('stock')
    s.cr = 10
    expect(shipCan(s, 'min', 10)).toBe('cr')
    s.cr = 1e6
    expect(shipCan(s, 'min', 1000)).toBe('room')
  })
  it('ładownia rośnie z poziomem stacji, a odkupienie sprzedanego zwalnia w niej miejsce', () => {
    const s = st(0)
    expect(shipCan(s, 'food', -60)).toBe('hold')
    shipTrade(s, 'food', -50)
    expect(shipCan(s, 'min', -10)).toBe('hold')
    expect(shipTrade(s, 'food', 20)).toBe(true)
    expect(shipNet(s, 'food')).toBe(-30)
    s.b.port = 1
    expect(shipCan(s, 'min', -100)).toBe(null)
    expect(SHIPS.map(x => x.hold)).toEqual([50, 200, 500, 1500])
  })
  it('przy odlocie raport podsumowuje handel z postoju', () => {
    fixRandom(0.99)
    const s = st()
    shipTrade(s, 'min', -50)
    endTurn(s)
    expect(s.dock).toBe(false)
    expect(s.ship).toBeUndefined()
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
  it('bez stacji wahadłowiec nie ma pasażerów; im wyższy poziom, tym więcej chętnych', () => {
    fixRandom(0.5)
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
