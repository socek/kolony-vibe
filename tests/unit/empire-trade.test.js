import { describe, it, expect, afterEach, vi } from 'vitest'
import { newState } from '../../src/game/state.js'
import { endTurn } from '../../src/game/turn.js'
import { marketPrices } from '../../src/game/constants.js'
import { empAdd, empCan, empNet, runEmp, empHold, empLoad } from '../../src/game/empireTrade.js'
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
  describe('ładownia statku do Imperium', () => {
    it('wysyłka 500 t jest dostępna bez stacji i bez technologii', () => {
      const s = st(); s.food = 500; s.cap = 1e6
      expect(s.tech.exchange).toBeFalsy()
      expect(empHold(s)).toBe(500)
      expect(empCan(s, 'food', -500)).not.toBe('hold')
    })
    it('wysyłka i zamówienie razem nie przekraczają ładowni', () => {
      const s = st(); s.food = 400; s.min = 400
      expect(empAdd(s, 'food', -300)).toBe(true)
      expect(empAdd(s, 'min', -200)).toBe(true)
      expect(empLoad(s)).toBe(500)
      expect(empCan(s, 'min', -1)).toBe('hold')
      expect(empCan(s, 'food', 1)).toBe(null) // zmniejszenie zlecenia zawsze wolno
    })
    it('tunel czasoprzestrzenny do stolicy zwiększa ładownię o połowę', () => {
      const s = st(); s.tech.exchange = 1
      expect(empHold(s)).toBe(750)
      s.b.port = 3
      expect(empHold(s)).toBe(2250)
    })
    it('tunel nie zmienia cen w Imperium', () => {
      const a = st(), b = st(); b.tech.exchange = 1
      expect(marketPrices(b, 'food')).toEqual(marketPrices(a, 'food'))
    })
    it('większa stacja daje większy statek', () => {
      const s = st(); s.b.port = 3
      expect(empHold(s)).toBe(1500)
    })
  })
})
