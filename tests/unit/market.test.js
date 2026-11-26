import { describe, it, expect, afterEach, vi } from 'vitest'
import { newState } from '../../src/game/state.js'
import { endTurn } from '../../src/game/turn.js'
import { marketPrices } from '../../src/game/constants.js'
import { shipAdd, shipCan, shipNet, runShip } from '../../src/game/market.js'
import { repLines } from '../../src/game/report.js'
import { fixRandom } from './helpers.js'

afterEach(() => vi.restoreAllMocks())
const st = () => { const s = newState(); s.food = 100; s.min = 100; s.cr = 1000; return s }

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
    expect(shipCan(s, 'min', 1e5)).toBe('room')
  })
  it('następna tura wykonuje zlecenie po cenach z dnia złożenia i wpisuje je do raportu', () => {
    fixRandom(0.99)
    const s = st(), p = marketPrices(s, 'min').sell
    shipAdd(s, 'min', -50)
    const cr = s.cr, min = s.min
    endTurn(s)
    expect(s.ship).toBeUndefined()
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
})
