import { describe, it, expect, afterEach, vi } from 'vitest'
import { newState } from '../../src/game/state.js'
import { endTurn } from '../../src/game/turn.js'
import { marketPrices } from '../../src/game/constants.js'
import { shipAdd, shipCan, shipNet, runShip, shipPax, SHIPS } from '../../src/game/market.js'
import { startCampaign, tickCampaigns } from '../../src/game/campaigns.js'
import { buildBlock, slotsInfo } from '../../src/game/scenarios.js'
import { repLines } from '../../src/game/report.js'
import { fixRandom } from './helpers.js'

afterEach(() => vi.restoreAllMocks())
const st = (lvl = 3) => { const s = newState(); s.food = 100; s.min = 100; s.cr = 1000; s.b.port = lvl; s.dock = true; return s }

describe('statek handlowy', () => {
  it('kupno i sprzedaż nie zmieniają stanu od razu', () => {
    const s = st()
    expect(shipAdd(s, 'food', -50)).toBe(true)
    expect(shipAdd(s, 'min', 20)).toBe(true)
    expect([s.food, s.min, s.cr]).toEqual([100, 100, 1000])
    expect(s.ship).toEqual({ food: -50, min: 20 })
  })
  it('kupno i sprzedaż tej samej ilości się znoszą – statek nie leci', () => {
    const s = st()
    shipAdd(s, 'food', -50); shipAdd(s, 'food', 50)
    expect(shipNet(s, 'food')).toBe(0)
    expect(runShip(s)).toBe(null)
    expect(s.food).toBe(100)
  })
  it('nie można sprzedać więcej, niż jest, ani kupić ponad miejsce i kredyty', () => {
    const s = st()
    expect(shipCan(s, 'food', -150)).toBe('stock')
    shipAdd(s, 'food', -100)
    expect(shipCan(s, 'food', -10)).toBe('stock')
    expect(shipCan(s, 'food', 10)).toBe(null) // zmniejsza sprzedaż
    s.ship = {}; s.cr = 10 // bez sprzedaży, która by sfinansowała zakup
    expect(shipCan(s, 'min', 10)).toBe('cr')
    s.cr = 1e6
    expect(shipCan(s, 'min', 1000)).toBe('room')
  })
  it('odlot w następnej turze wykonuje zlecenie po cenach z dnia złożenia i wpisuje je do raportu', () => {
    fixRandom(0.99)
    const s = st(), p = marketPrices(s, 'min').sell
    shipAdd(s, 'min', -50)
    const cr = s.cr, min = s.min
    endTurn(s)
    expect(s.ship).toBeUndefined()
    expect(s.dock).toBe(false)
    expect(shipCan(s, 'min', -10)).toBe('away')
    expect(s.min).toBeLessThan(min - 40) // minus produkcja kopalni z tego dnia
    expect(s.cr - cr).toBeGreaterThan(50 * p - 100)
    expect(repLines(s).map(l => l.text).join(' ')).toContain('Statek handlowy sprzedał 50 t minerałów')
  })
  it('gdy towaru ubyło, statek zabiera tyle, ile jest', () => {
    const s = st()
    shipAdd(s, 'food', -80); s.food = 30
    const v = runShip(s)
    expect([v.sf, v.cut, s.food]).toEqual([30, 50, 0])
  })
  it('ładownia rośnie z poziomem stacji, a zmniejszenie zlecenia jest zawsze możliwe', () => {
    const s = st(0)
    expect(shipCan(s, 'food', -60)).toBe('hold')
    shipAdd(s, 'food', -50)
    expect(shipCan(s, 'min', -10)).toBe('hold')
    expect(shipCan(s, 'food', 10)).toBe(null)
    s.b.port = 1
    expect(shipCan(s, 'min', -100)).toBe(null)
    expect(SHIPS.map(x => x.hold)).toEqual([50, 200, 500, 1500])
  })
  it('bez stacji statek nie przywozi kolonistów, ze stacją – tym więcej, im wyższy poziom', () => {
    fixRandom(0.5)
    const s = st(0); s.mor = 70
    expect(shipPax(s, 100)).toBe(null)
    const got = [1, 2, 3].map(l => { const x = st(l); x.mor = 70; return shipPax(x, 100).a })
    expect(got[0]).toBeLessThan(got[1]); expect(got[1]).toBeLessThan(got[2])
  })
  it('kampanie dosadzają ludzi na statki handlowe, ale nie ponad miejsca na statku i w kolonii', () => {
    fixRandom(0.5)
    const s = st(1); s.mor = 70; s.cr = 5000; s.tech.propa = 1
    for (const k of ['holo', 'lottery', 'radio', 'influencer']) startCampaign(s, k)
    tickCampaigns(s, () => {})
    const v = shipPax(s, 100)
    expect(v.c).toBeGreaterThan(0)
    expect(v.a).toBe(SHIPS[1].seats)
    expect(shipPax(s, 2).nr).toBeGreaterThan(0)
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
    const b = newState('sill')
    expect(slotsInfo(b).free('port')).toBe(false)
    expect(buildBlock(a, 'port')).toBe('')
  })
  it('im większa stacja, tym częściej przylatuje statek; w dniu przylotu wysiadają pasażerowie', () => {
    fixRandom(0.99)
    const every = l => { const s = st(l); s.dock = false; delete s.shipIn; let n = 0; while (!s.dock && n < 50) { endTurn(s); n++ } return n }
    expect([0, 1, 2, 3].map(every)).toEqual(SHIPS.map(x => x.every))
    expect(SHIPS.map(x => x.every)).toEqual([10, 6, 4, 2])
    const s = st(2); s.dock = false; s.shipIn = 1; s.mor = 80
    const pop = s.pop
    endTurn(s)
    expect(s.dock).toBe(true)
    expect(s.pop).toBeGreaterThan(pop)
    expect(repLines(s).map(l => l.text).join(' ')).toContain('Przyleciał statek handlowy')
  })
})
