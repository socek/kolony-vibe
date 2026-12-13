import { describe, it, expect } from 'vitest'
import { REP, ICON_BY_CLS, repLines } from '../../src/game/report.js'
import { ICONS } from '../../src/game/icons.js'
import { newState } from '../../src/game/state.js'
import { endTurn } from '../../src/game/turn.js'
import { fixRandom } from './helpers.js'
import { ROBOTS } from '../../src/game/robots.js'

// każda linia raportu zaczyna się ikonką rodzaju wpisu
describe('ikonki w raporcie', () => {
  it('każdy rodzaj wpisu ma istniejącą ikonkę', () => {
    // ikonka stała albo wyliczana z danych wpisu (roboty) – dla pustych danych też musi istnieć
    for (const k in REP) expect(ICONS[typeof REP[k].i === 'function' ? REP[k].i({}) : REP[k].i], k).toBeTruthy()
    for (const c in ICON_BY_CLS) expect(ICONS[ICON_BY_CLS[c]], c).toBeTruthy()
  })

  it('wpis tekstowy bierze własną ikonkę, a bez niej – ikonkę według koloru (także stare zapisy)', () => {
    const s = { repDays: 1, report: [
      { k: 'txt', t: 'Ukończono budowę.', c: 'pos', i: 'build' },
      { k: 'txt', t: 'Coś złego.', c: 'neg' },
      { k: 'txt', t: 'Nieznana ikonka.', c: 'sub', i: 'nie-ma-takiej' },
      'stary wpis <b>tekstowy</b>',
      { k: 'crowd', v: {}, d: 1 }
    ] }
    expect(repLines(s).map(l => l.ic)).toEqual(['build', 'alert', 'event', 'info', 'house'])
  })

  it('spokojny dzień i raport po rozegranych dniach mają ikonki', () => {
    expect(repLines({ repDays: 1, report: [] })[0].ic).toBe('ok')
    const spy = fixRandom(0.5)
    try {
      const s = newState()
      expect(repLines(s).every(l => ICONS[l.ic])).toBe(true)
      for (let i = 0; i < 30; i++) endTurn(s)
      expect(repLines(s).every(l => ICONS[l.ic])).toBe(true)
    } finally { spy.mockRestore() }
  })
})

describe('ikonki robotów', () => {
  it('każdy typ robota ma własną ikonkę', () => {
    for (const k in ROBOTS) expect(ICONS[k], k).toBeTruthy()
  })
  it('wpis o robotach jednego typu ma ikonkę tego typu, kilku typów – ogólną', () => {
    const ic = report => repLines({ repDays: 1, report })[0].ic
    expect(ic([{ k: 'robBuilt', v: { a: 2, drone: 2 }, d: 1 }])).toBe('drone')
    expect(ic([{ k: 'robBuilt', v: { a: 2, drone: 1, mech: 1 }, d: 1 }])).toBe('robot')
    expect(ic([{ k: 'robNoMin', v: { _mi: 30, _k: 'agro' }, d: 1 }])).toBe('agro')
    expect(ic([{ k: 'robRot', v: { a: 1 }, d: 1 }])).toBe('robot')
  })
})

describe('łączenie tych samych linii raportu', () => {
  it('te same linie łączą się w jedną z licznikiem, także z różnych dni (bez przedrostka dnia)', () => {
    const e = (t, day) => ({ k: 'txt', t, c: 'pos', i: 'farm', day })
    const L = repLines({ repDays: 3, report: [e('Ukończono budowę: Farma.', 1), e('Ukończono budowę: Kopalnia.', 1), e('Ukończono budowę: Farma.', 2), e('Ukończono budowę: Farma.', 3)] })
    expect(L.map(l => [l.text, l.n])).toEqual([['Ukończono budowę: Farma.', 3], [expect.stringContaining('Ukończono budowę: Kopalnia.'), 1]])
  })
  it('pojedyncza linia zachowuje przedrostek dnia', () => {
    const L = repLines({ repDays: 2, report: [{ k: 'txt', t: 'Coś.', c: '', day: 2 }] })
    expect(L[0].n).toBe(1)
    expect(L[0].text).not.toBe('Coś.')
  })
})
