import { describe, it, expect, afterEach, vi } from 'vitest'
import { newState } from '../../src/game/state.js'
import { endTurn } from '../../src/game/turn.js'
import { siteRefund, siteToCancel, canDemolish, markDemolish, undoDemolish, demPending, applyDemolish } from '../../src/game/demolish.js'
import { fixRandom } from './helpers.js'
import { BLD } from '../../src/game/constants.js'

afterEach(() => vi.restoreAllMocks())
const site = (k, d) => ({ id: Math.random(), k, d })

// przycisk „−”: najpierw zaplanowane place, potem trwające, na końcu istniejące budynki (z końcem tury)
describe('rozbiórka budynków', () => {
  it('najpierw anuluje plac zaplanowany, potem trwający z najmniejszym postępem', () => {
    const s = { b: { farm: 2 }, q: [site('farm', 5), site('mine', 0), site('farm', 2), site('farm', 0), site('farm', 0)] }
    expect(siteToCancel(s, 'farm')).toBe(4)
    s.q.splice(4, 1); expect(siteToCancel(s, 'farm')).toBe(3)
    s.q.splice(3, 1); expect(siteToCancel(s, 'farm')).toBe(2)
    s.q.splice(2, 1); expect(siteToCancel(s, 'farm')).toBe(0)
    s.q.splice(0, 1); expect(siteToCancel(s, 'farm')).toBe(-1)
  })

  it('zwrot za anulowaną budowę: niezaczęta – całość, trwająca – przepada połowa zużytego', () => {
    expect(siteRefund({ k: 'farm', d: 0 })).toEqual({ cr: BLD.farm.cr, mi: BLD.farm.mi })
    const half = siteRefund({ k: 'farm', d: BLD.farm.bt / 2 })
    expect(half.cr).toBe(Math.round(BLD.farm.cr * 0.75))
    expect(siteRefund({ k: 'farm', d: BLD.farm.bt * 2 }).cr).toBe(Math.round(BLD.farm.cr / 2))
  })

  it('istniejący budynek tylko zaznacza do rozbiórki – najwyżej tyle, ile stoi – i można to cofnąć', () => {
    const s = { b: { farm: 2 }, q: [] }
    expect(markDemolish(s, 'farm')).toBe(true)
    expect(markDemolish(s, 'farm')).toBe(true)
    expect(markDemolish(s, 'farm')).toBe(false)
    expect(canDemolish(s, 'farm')).toBe(false)
    expect(s.b.farm).toBe(2)
    expect(undoDemolish(s, 'farm')).toBe(true)
    expect(demPending(s, 'farm')).toBe(1)
    expect(applyDemolish(s)).toEqual([['farm', 1]])
    expect(s.b.farm).toBe(1)
    expect(s.dem).toBeUndefined()
  })

  it('rozbiórka następuje z końcem tury i trafia do raportu', () => {
    fixRandom(0.5)
    const s = newState()
    const k = Object.keys(s.b).find(x => s.b[x] > 0), n = s.b[k]
    markDemolish(s, k)
    expect(s.b[k]).toBe(n)
    endTurn(s)
    expect(s.b[k]).toBe(n - 1)
    expect(demPending(s, k)).toBe(0)
    expect(s.report.some(e => e.k === 'txt' && /Rozebrano/.test(e.t))).toBe(true)
  })
})
