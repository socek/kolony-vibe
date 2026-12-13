import { describe, it, expect, afterEach } from 'vitest'
import { i18n } from '../../src/i18n.js'
import { CHANGELOG, VERSION, versionLabel } from '../../src/game/changelog.js'
import { SERIES, MARKS, record } from '../../src/game/history.js'
import { ICONS, PAL, pixels } from '../../src/game/icons.js'
import { newState } from '../../src/game/state.js'
import pkg from '../../package.json'

afterEach(() => { i18n.lang = 'pl' })

describe('lista zmian', () => {
  it('wersja w kodzie zgadza się z package.json i z najnowszym wpisem', () => {
    expect(pkg.version.startsWith(VERSION)).toBe(true)
    expect(CHANGELOG[0].k).toBe(VERSION)
  })
  it('etykieta wersji jest wielką literą na żądanie', () => {
    expect(versionLabel()).toContain(VERSION)
    expect(versionLabel(true)).toBe(versionLabel().toUpperCase())
  })
  it.each(['pl', 'en'])('każdy wpis ma nazwę, punkty i datę (%s)', lang => {
    i18n.lang = lang
    for (const e of CHANGELOG) {
      expect(e.v).toBeTruthy()
      expect(Array.isArray(e.items) && e.items.length).toBeGreaterThan(0)
      expect(e.items.every(x => typeof x === 'string' && x.length > 0)).toBe(true)
      expect(e.date).toBeTruthy()
    }
  })
  it('wydania są od najnowszych', () => {
    const dated = CHANGELOG.filter(e => e.d).map(e => e.d)
    expect(dated).toEqual([...dated].sort().reverse())
  })
})

describe('historia', () => {
  it('serie i znaczniki mają nazwy w obu językach', () => {
    for (const lang of ['pl', 'en']) {
      i18n.lang = lang
      for (const x of [...SERIES, ...MARKS]) expect(x.n).toBeTruthy()
    }
  })
  it('record dopisuje punkt i znaczniki bez powtórzeń', () => {
    const s = newState()
    s.m = 5
    record(s, ['build', 'build', 'hunger', 'nieznany'])
    expect(s.hist).toHaveLength(1)
    expect(s.hist[0].d).toBe(4)
    for (const k of SERIES.map(x => x.k)) expect(Number.isFinite(s.hist[0][k])).toBe(true)
    expect(s.marks.map(m => m.k).sort()).toEqual(['bad', 'build'])
  })
})

describe('ikonki', () => {
  it('każda ikonka ma 8x8 i używa tylko znanych kolorów', () => {
    for (const [name, rows] of Object.entries(ICONS)) {
      expect(rows, name).toHaveLength(8)
      for (const r of rows) {
        expect(r, name).toHaveLength(8)
        expect([...r].every(c => c === '.' || PAL[c]), name).toBe(true)
      }
    }
  })
  it('pixels zwraca współrzędne i pamięta wynik', () => {
    const p = pixels('house')
    expect(p.length).toBeGreaterThan(0)
    expect(p[0]).toEqual({ x: expect.any(Number), y: expect.any(Number), fill: expect.any(String) })
    expect(pixels('house')).toBe(p)
    expect(pixels('brak')).toEqual([])
  })
})
