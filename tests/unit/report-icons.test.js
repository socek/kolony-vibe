import { describe, it, expect } from 'vitest'
import { REP, ICON_BY_CLS, repLines } from '../../src/game/report.js'
import { ICONS } from '../../src/game/icons.js'
import { newState } from '../../src/game/state.js'
import { endTurn } from '../../src/game/turn.js'
import { fixRandom } from './helpers.js'

// każda linia raportu zaczyna się ikonką rodzaju wpisu
describe('ikonki w raporcie', () => {
  it('każdy rodzaj wpisu ma istniejącą ikonkę', () => {
    for (const k in REP) expect(ICONS[REP[k].i], k).toBeTruthy()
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
