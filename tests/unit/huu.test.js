import { describe, it, expect, afterEach, vi } from 'vitest'
import { newState } from '../../src/game/state.js'
import { endTurn } from '../../src/game/turn.js'
import { tickOrders, canAccept, makeOffer, accept, ordMax, ordAuto } from '../../src/game/orders.js'
import { scenarioOf } from '../../src/game/scenarios.js'
import { fixRandom } from './helpers.js'

afterEach(() => vi.restoreAllMocks())
const quiet = () => {}

// Prymus Unii: cel – reputacja LUJ 100%; zlecenia z automatu, najwyżej jedno naraz
describe('scenariusz Prymus Unii', () => {
  it('zlecenia są przyjmowane z automatu i najwyżej jedno naraz', () => {
    fixRandom(0.3)
    const s = newState('huu')
    expect(ordAuto(s)).toBe(true); expect(ordMax(s)).toBe(1)
    s.m = s.ord.next
    tickOrders(s, quiet)
    expect(s.ord.active).toHaveLength(1)
    expect(s.ord.offers).toHaveLength(0)
    for (let i = 0; i < 40; i++) { s.m++; tickOrders(s, quiet) }
    expect(s.ord.active.length).toBeLessThanOrEqual(1)
    const x = makeOffer(s)
    expect(canAccept(s, x.id)).toBe('Możesz mieć tylko jedno zlecenie naraz.')
  })

  it('nowe zlecenie przychodzi dopiero po zakończeniu poprzedniego', () => {
    fixRandom(0.3)
    const s = newState('huu')
    s.m = s.ord.next; tickOrders(s, quiet)
    const id = s.ord.active[0].id
    s.ord.active = [] // zakończone
    let n = 0
    while (!s.ord.active.length && n < 30) { s.m++; n++; tickOrders(s, quiet) }
    expect(s.ord.active).toHaveLength(1)
    expect(s.ord.active[0].id).not.toBe(id)
  })

  it('bez laboratorium nie dostaje zleceń na technologię', () => {
    const s = newState('huu'); s.b.lab = 0
    for (let i = 0; i < 200; i++) expect(makeOffer(s).kind).not.toBe('tech')
  })

  it('cel: reputacja 100% wygrywa grę', () => {
    fixRandom(0.5)
    const s = newState('huu')
    expect(scenarioOf(s).goal.progress(s)).toBe(50)
    s.ord.rep = 100
    endTurn(s)
    expect(s.over && s.over.win).toBe(true)
  })

  it('inne scenariusze bez zmian: do 3 zleceń, ręczne przyjmowanie', () => {
    const s = newState()
    expect(ordAuto(s)).toBe(false); expect(ordMax(s)).toBe(3)
    const a = makeOffer(s), b = makeOffer(s)
    expect(accept(s, a.id)).toBe(true); expect(accept(s, b.id)).toBe(true)
  })
})
