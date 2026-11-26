import { describe, it, expect, afterEach, vi } from 'vitest'
import { newState } from '../../src/game/state.js'
import { endTurn } from '../../src/game/turn.js'
import { marketPrices } from '../../src/game/constants.js'
import { empAdd, empCan, empNet, runEmp } from '../../src/game/empireTrade.js'
import { repLines } from '../../src/game/report.js'
import { fixRandom } from './helpers.js'

afterEach(() => vi.restoreAllMocks())
const st = () => { const s = newState(); s.food = 100; s.min = 100; s.cr = 1000; return s }

describe('handel z Imperium', () => {
  it('wysyłka i zamówienie nie zmieniają zapasów ani kredytów przed odlotem statku', () => {
    const s = st()
    expect(empAdd(s, 'food', -50)).toBe(true)
    expect(empAdd(s, 'min', 20)).toBe(true)
    expect([s.food, s.min, s.cr]).toEqual([100, 100, 1000])
  })
  it('wysłanie i zamówienie tej samej ilości się znoszą', () => {
    const s = st()
    empAdd(s, 'food', -50); empAdd(s, 'food', 50)
    expect(empNet(s, 'food')).toBe(0)
    expect(runEmp(s)).toBe(null)
  })
  it('nie można wysłać więcej, niż jest, ani zamówić ponad miejsce i kredyty', () => {
    const s = st()
    expect(empCan(s, 'food', -150)).toBe('stock')
    s.cr = 10
    expect(empCan(s, 'min', 10)).toBe('cr')
    s.cr = 1e6
    expect(empCan(s, 'min', 1000)).toBe('room')
  })
  it('następna tura rozlicza zlecenie po cenach z dnia zlecenia i wpisuje je do raportu', () => {
    fixRandom(0.99)
    const s = st(), p = marketPrices(s, 'min').sell
    empAdd(s, 'min', -50)
    const cr = s.cr
    endTurn(s)
    expect(s.emp).toBeUndefined()
    expect(s.cr - cr).toBeGreaterThan(50 * p - 100)
    expect(repLines(s).map(l => l.text).join(' ')).toContain('Statek do Imperium zabrał 50 t minerałów')
  })
  it('gdy towaru ubyło, statek zabiera tyle, ile jest', () => {
    const s = st()
    empAdd(s, 'food', -80); s.food = 30
    const v = runEmp(s)
    expect([v.sf, v.cut, s.food]).toEqual([30, 50, 0])
  })
})
