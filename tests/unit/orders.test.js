import { describe, it, expect, afterEach, vi } from 'vitest'
import { newState, migrate } from '../../src/game/state.js'
import { TECH, IMP_TECH, marketPrices } from '../../src/game/constants.js'
import { techAvail } from '../../src/game/scenarios.js'
import { canQueue } from '../../src/game/research.js'
import { calc } from '../../src/game/calc.js'
import { makeOffer, accept, canAccept, deliver, canDeliver, tickOrders, ensureOrders } from '../../src/game/orders.js'
import { fixRandom } from './helpers.js'

afterEach(() => vi.restoreAllMocks())
const notes = () => { const out = []; return { out, note: t => out.push(t) } }

describe('zlecenia LUJ', () => {
  it('oferta pojawia się co jakiś czas i wygasa, jeśli jej nie przyjmiesz', () => {
    fixRandom(0.5)
    const s = newState(); s.m = 15
    const { note } = notes()
    expect(tickOrders(s, note)).toContain('order')
    expect(s.ord.offers).toHaveLength(1)
    s.m = 25
    tickOrders(s, note)
    expect(s.ord.offers).toHaveLength(0)
  })

  it('przyjęcie ustala termin, a dostawa daje nagrodę i reputację', () => {
    fixRandom(0.1) // dostawa żywności, nagroda: kredyty
    const s = newState(); s.food = 1000
    const x = makeOffer(s)
    expect(x.kind).toBe('food')
    expect(accept(s, x.id)).toBe(true)
    expect(s.ord.active[0].deadline).toBe(s.m + x.days)
    const cr = s.cr
    expect(deliver(s, x.id)).toMatch(/Zlecenie wykonane/)
    expect(s.food).toBe(1000 - x.amount)
    expect(s.cr).toBeGreaterThan(cr)
    expect(s.ord.rep).toBeGreaterThan(50)
  })

  it('nie da się dostarczyć bez towaru', () => {
    fixRandom(0.1)
    const s = newState(); s.food = 0
    const x = makeOffer(s); accept(s, x.id)
    expect(canDeliver(s, x.id)).toMatch(/Za mało/)
    expect(deliver(s, x.id)).toBe(null)
  })

  it('niewykonane zlecenie daje karę i obniża reputację', () => {
    fixRandom(0.1)
    const s = newState()
    const x = makeOffer(s); accept(s, x.id)
    s.m = x.deadline + 1
    const { out, note } = notes()
    expect(tickOrders(s, note)).toContain('orderFail')
    expect(s.ord.active).toHaveLength(0)
    expect(s.ord.rep).toBeLessThan(50)
    expect(out.join()).toContain('minął termin')
  })

  it('zlecenie badawcze wykonuje się samo po odkryciu technologii', () => {
    const s = newState(); ensureOrders(s)
    s.ord.active.push({ id: 9, kind: 'tech', tech: 'med', deadline: 99, reward: { cr: 300, pop: 0, techpts: 0, building: null }, penalty: { kind: 'none' } })
    s.tech.med = 1
    const cr = s.cr
    tickOrders(s, () => {})
    expect(s.cr).toBe(cr + 300)
    expect(s.ord.active).toHaveLength(0)
  })

  it('najwyżej 3 zlecenia naraz', () => {
    fixRandom(0.1)
    const s = newState()
    for (let i = 0; i < 3; i++) { const x = makeOffer(s); accept(s, x.id) }
    const x = makeOffer(s)
    expect(canAccept(s, x.id)).toMatch(/najwyżej 3/)
  })

  it('zlecenia na technologię dotyczą tylko technologii Imperium, każdej najwyżej raz w grze', () => {
    const s = newState('ticktock'), seen = []
    for (let i = 0; i < 400; i++) { const x = makeOffer(s); if (x.kind === 'tech') seen.push(x.tech) }
    expect(seen.length).toBe(IMP_TECH.length)
    expect(new Set(seen).size).toBe(seen.length)
    for (const k of seen) expect(TECH[k].imp, k).toBe(true)
  })

  it('bez kopalń (Parapet) LUJ nie proponuje wierteł Imperium', () => {
    const s = newState('sill'), seen = []
    for (let i = 0; i < 400; i++) { const x = makeOffer(s); if (x.kind === 'tech') seen.push(x.tech) }
    expect(seen).not.toContain('impDrill')
  })

  it('technologia Imperium pojawia się do badania dopiero po przyjęciu zlecenia', () => {
    const s = newState(); s.b.lab = 1
    expect(techAvail(s, 'impSoil')).toBe(false)
    expect(canQueue(s, 'impSoil')).toBe(false)
    ensureOrders(s)
    s.ord.offers.push({ id: 7, kind: 'tech', tech: 'impSoil', days: 50, expires: s.m + 5, reward: { cr: 100, pop: 0, techpts: 0, building: null }, penalty: { kind: 'none' } })
    expect(accept(s, 7)).toBe(true)
    expect(s.impTech).toEqual(['impSoil'])
    expect(techAvail(s, 'impSoil')).toBe(true)
    expect(canQueue(s, 'impSoil')).toBe(true)
  })

  it('odkryta technologia Imperium daje swoją premię', () => {
    const s = newState(); s.b.farm = 3
    const before = calc(s).foodProd
    s.impTech = ['impSoil']; s.tech.impSoil = 1
    expect(calc(s).foodProd).toBeGreaterThan(before)
  })

  it('stary zapis: oferty na technologię scenariuszową znikają, przyjęte zostają', () => {
    const o = JSON.parse(JSON.stringify(newState('ticktock')))
    o.ord = { rep: 50, next: 15, seq: 3, offers: [{ id: 1, kind: 'tech', tech: 'stretch' }, { id: 2, kind: 'tech', tech: 'med' }, { id: 3, kind: 'food' }], active: [{ id: 4, kind: 'tech', tech: 'chrono1' }] }
    const { s } = migrate(o)
    expect(s.ord.offers.map(x => x.id)).toEqual([2, 3])
    expect(s.ord.active).toHaveLength(1)
  })
})

describe('tunel czasoprzestrzenny do stolicy a zlecenia', () => {
  const base = () => { const s = newState(); s.pop = 100; return s }
  it('daje czwarte zlecenie naraz', () => {
    for (const [tunnel, max] of [[false, 3], [true, 4]]) {
      const s = base(); if (tunnel) s.tech.exchange = 1
      const o = ensureOrders(s)
      for (let i = 0; i < max + 1; i++) makeOffer(s)
      for (let i = 0; i < max; i++) expect(accept(s, o.offers[0].id)).toBe(true)
      expect(accept(s, o.offers[0].id)).toBe(false)
      expect(o.active).toHaveLength(max)
    }
  })
  it('oferty czekają dłużej, a terminy są dłuższe', () => {
    fixRandom(0.5)
    const a = base(), b = base(); b.tech.exchange = 1
    const x = makeOffer(a), y = makeOffer(b)
    expect(x.expires - a.m).toBe(5)
    expect(y.expires - b.m).toBe(8)
    expect(y.days).toBeGreaterThan(x.days)
  })
})

describe('ceny rynkowe', () => {
  it('zakup jest droższy od sprzedaży przy każdym połączeniu portu i giełdy', () => {
    for (const port of [0, 1]) for (const exchange of [false, true]) {
      const s = { pr: { food: 4, min: 6 }, b: { port }, tech: { exchange } }
      for (const k of ['food', 'min']) { const p = marketPrices(s, k); expect(p.buy).toBeGreaterThan(p.sell) }
    }
  })
})
