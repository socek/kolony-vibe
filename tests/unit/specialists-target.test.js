import { describe, it, expect, afterEach, vi } from 'vitest'
import { fixRandom } from './helpers.js'
import { newState } from '../../src/game/state.js'
import { calc } from '../../src/game/calc.js'
import { endTurn } from '../../src/game/turn.js'
import { repLines } from '../../src/game/report.js'
import { i18n } from '../../src/i18n.js'
import { specPosts, specTargets, specDeficit, trainPick, setSpecTarget, dismissSpec, specOrder, moveSpec, shiftSpec } from '../../src/game/specialists.js'

afterEach(() => vi.restoreAllMocks())
const fresh = () => { const s = newState('moon'); s.mor = 60; return s }

describe('cele specjalistów', () => {
  it('AUTO: cel naukowców to obsada laboratoriów i szpitali', () => {
    const s = fresh(); s.b.lab = 2; s.b.hosp = 1
    const c = calc(s)
    expect(specPosts(s, c).sci).toBe(Math.ceil(c.wNeed.lab + c.wNeed.hosp))
    expect(specTargets(s, c).sci).toBe(specPosts(s, c).sci)
  })
  it('zatrzymany budynek nie liczy się do stanowisk', () => {
    const s = fresh(); s.b.lab = 2
    const before = specPosts(s, calc(s)).sci
    s.lim.lab = 0
    expect(specPosts(s, calc(s)).sci).toBeLessThan(before)
  })
  it('domyślny priorytet szkół: naukowcy, inżynierowie, żołnierze', () => {
    expect(specOrder(fresh())).toEqual(['sci', 'eng', 'sol'])
  })
  it('szkoły kształcą pierwszą według priorytetu specjalizację poniżej celu', () => {
    const s = fresh(); s.spec = { sci: 4, eng: 0, sol: 0 }
    setSpecTarget(s, 'sci', 5); setSpecTarget(s, 'eng', 10); setSpecTarget(s, 'sol', 10)
    expect(trainPick(s, calc(s))).toBe('sci')
    moveSpec(s, 'sol', 'sci')
    expect(specOrder(s)).toEqual(['sol', 'sci', 'eng'])
    expect(trainPick(s, calc(s))).toBe('sol')
    s.spec.sol = 10
    expect(trainPick(s, calc(s))).toBe('sci')
  })
  it('przesuwanie priorytetu ▲ ▼', () => {
    const s = fresh()
    expect(shiftSpec(s, 'sci', -1)).toBe(false)
    expect(shiftSpec(s, 'sol', -1)).toBe(true)
    expect(specOrder(s)).toEqual(['sci', 'sol', 'eng'])
    expect(shiftSpec(s, 'sci', 1)).toBe(true)
    expect(specOrder(s)).toEqual(['sol', 'sci', 'eng'])
  })
  it('naukowcy domyślnie przed innymi, nawet przy mniejszym względnym braku', () => {
    const s = fresh(); s.spec = { sci: 4, eng: 10, sol: 0 }
    setSpecTarget(s, 'sci', 5); setSpecTarget(s, 'eng', 10); setSpecTarget(s, 'sol', 12)
    expect(trainPick(s, calc(s))).toBe('sci')
  })
  it('po osiągnięciu celów szkoły nie szkolą i nie zbierają postępu', () => {
    const s = fresh(); s.b.school = 2; s.spec = { sci: 5, eng: 5, sol: 5 }; s.trainProg = 0
    for (const T of ['sci', 'eng', 'sol']) setSpecTarget(s, T, 5)
    expect(trainPick(s, calc(s))).toBe(null)
    for (let i = 0; i < 10; i++) { endTurn(s); s.pending = null }
    expect(s.spec).toEqual({ sci: 5, eng: 5, sol: 5 })
    expect(s.trainProg).toBe(0)
  })
  it('szkoła kształci do celu', () => {
    const s = fresh(); s.b.school = 3; s.spec = { sci: 0, eng: 0, sol: 0 }
    setSpecTarget(s, 'sci', 3); setSpecTarget(s, 'eng', 0); setSpecTarget(s, 'sol', 0)
    for (let i = 0; i < 40; i++) { endTurn(s); s.pending = null }
    expect(s.spec.sci).toBe(3)
    expect(s.spec.eng + s.spec.sol).toBe(0)
  })
  it('raport: kilku wykształconych w jednym dniu to jedna linia z podziałem na specjalizacje', () => {
    fixRandom(0.99) // bez losowych zdarzeń
    const s = fresh(); s.b.school = 3; s.spec = { sci: 0, eng: 0, sol: 0 }; s.trainProg = 2.5
    setSpecTarget(s, 'sci', 1); setSpecTarget(s, 'eng', 1); setSpecTarget(s, 'sol', 0)
    endTurn(s)
    const L = repLines(s).map(l => l.text).filter(x => x.startsWith('Szkoły'))
    expect(L).toEqual(['Szkoły wykształciły 2 specjalistów (1 naukowiec i 1 inżynier).'])
  })
  it('raport: wykształceni z kilku dni sumują się, z odmianą', () => {
    fixRandom(0.99) // bez losowych zdarzeń
    const s = fresh(); s.b.school = 3; s.spec = { sci: 0, eng: 0, sol: 0 }; s.trainProg = 0
    setSpecTarget(s, 'sci', 0); setSpecTarget(s, 'eng', 0); setSpecTarget(s, 'sol', 5)
    endTurn(s); s.pending = null
    for (let i = 0; i < 60 && s.spec.sol < 5; i++) { endTurn(s, true); s.pending = null }
    expect(repLines(s).map(l => l.text)).toContain('Szkoły wykształciły w sumie 5 specjalistów (5 żołnierzy).')
  })
  it('raport po angielsku: lista specjalizacji z odmianą', () => {
    const s = fresh(); s.report = [{ k: 'trained', v: { a: 4, sci: 1, eng: 2, sol: 1 }, d: 1 }]
    i18n.lang = 'en'
    try { expect(repLines(s)[0].text).toBe('Schools trained 4 specialists (1 scientist, 2 engineers and 1 soldier).') } finally { i18n.lang = 'pl' }
  })
  it('raport: stary wpis (sprzed 0.5) z _k dalej się wyświetla', () => {
    const s = fresh(); s.report = [{ k: 'trained', v: { a: 1, _k: 'sci' }, d: 1 }]
    expect(repLines(s)[0].text).toBe('Szkoły wykształciły 1 specjalistę (ostatnio: naukowcy).')
  })
  it('zwolnienie zmniejsza liczbę i ustawia cel, żeby szkoła od razu nie dokształciła', () => {
    const s = fresh(); s.spec = { sci: 6, eng: 4, sol: 2 }
    expect(dismissSpec(s, 'sol')).toBe(true)
    expect(s.spec.sol).toBe(1)
    expect(specDeficit(s, calc(s)).by.sol).toBe(0)
    s.spec.sol = 0
    expect(dismissSpec(s, 'sol')).toBe(false)
  })
  it('AUTO wraca po usunięciu celu ręcznego', () => {
    const s = fresh(); setSpecTarget(s, 'eng', 50); setSpecTarget(s, 'eng', null)
    const c = calc(s)
    expect(specTargets(s, c).eng).toBe(specPosts(s, c).eng)
  })
})
