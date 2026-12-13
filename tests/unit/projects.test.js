import { describe, it, expect, afterEach, vi } from 'vitest'
import { newState } from '../../src/game/state.js'
import { endTurn } from '../../src/game/turn.js'
import { calc } from '../../src/game/calc.js'
import { TECH, OPT, techIn, techFx } from '../../src/game/constants.js'
import { PATENT_CR, setProject, optCost, optLevel, tickProject, projAvail } from '../../src/game/projects.js'
import { fixRandom } from './helpers.js'

afterEach(() => vi.restoreAllMocks())
// kolonia z całym drzewem zbadanym i laboratoriami w pracy
const done = (sc) => {
  const s = newState(sc)
  for (const k in TECH) if (techIn(s, k)) s.tech[k] = 1
  s.rs = null; s.rq = []; s.b.lab = (s.b.lab || 0) + 2
  return s
}

describe('projekty laboratoriów po zbadaniu drzewa', () => {
  it('laboratoria są bezczynne dopiero, gdy nie ma czego badać', () => {
    const s = newState(); s.rs = null
    expect(calc(s).labIdle).toBe(false)
    expect(calc(done()).labIdle).toBe(true)
  })

  it('patenty zamieniają punkty badań w kredyty', () => {
    fixRandom(0.5)
    const s = done(); setProject(s, 'patent')
    const c = calc(s)
    expect(c.resProd).toBeGreaterThan(0)
    expect(c.patentInc).toBeCloseTo(c.resProd * PATENT_CR)
  })

  it('optymalizacja: poziom rośnie po uzbieraniu punktów, koszt następnego rośnie, premia działa', () => {
    const s = done(); setProject(s, 'optFarm')
    const c0 = optCost(s, 'optFarm')
    expect(tickProject(s, c0 - 1)).toBe(null)
    expect(tickProject(s, 1)).toBe(1)
    expect(optLevel(s, 'optFarm')).toBe(1)
    expect(optCost(s, 'optFarm')).toBeGreaterThan(c0)
    expect(techFx(s, 'farm')).toBeCloseTo(OPT.optFarm.per)
  })

  it('dzień z wybraną optymalizacją dodaje postęp; bez projektu – wpis w raporcie', () => {
    fixRandom(0.5)
    const s = done()
    endTurn(s)
    expect(s.report.some(e => e.k === 'noproj')).toBe(true)
    setProject(s, 'optEn'); endTurn(s)
    expect(s.pp.optEn).toBeGreaterThan(0)
  })

  it('ponowny wybór odznacza projekt; bez kopalń nie ma optymalizacji wydobycia', () => {
    const s = done()
    setProject(s, 'optDef'); expect(s.proj).toBe('optDef')
    setProject(s, 'optDef'); expect(s.proj).toBe(null)
    expect(projAvail(newState('sill'), 'optMin')).toBe(false)
  })
})
