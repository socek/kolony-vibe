import { describe, it, expect, afterEach, vi } from 'vitest'
import { newState } from '../../src/game/state.js'
import { endTurn } from '../../src/game/turn.js'
import { calc } from '../../src/game/calc.js'
import { makeOffer, accept, deliver, ensureOrders } from '../../src/game/orders.js'
import { tickCoup, acceptCol, deliverCol, canDeliverCol, launchCoup, garrison, colMul, chanceOf, ratio, ownForce, JOIN } from '../../src/game/coup.js'
import { fixRandom } from './helpers.js'

afterEach(() => vi.restoreAllMocks())
const quiet = () => {}

// scenariusz Przewrót (src/game/coup.js)
describe('scenariusz Przewrót', () => {
  it('start: bez limitu czasu, czujność 10%, bez kolonii; obliczenia bez NaN', () => {
    const s = newState('coup')
    expect(s.cp).toMatchObject({ alert: 10, fails: 0, cols: [] })
    s.b.embassy = 1
    const c = calc(s)
    expect(Number.isFinite(c.foodProd)).toBe(true)
    expect(Number.isFinite(ownForce(s, c))).toBe(true)
    s.m = 400; endTurn(s)
    expect(s.over && /KADENCJ/.test(s.over.t)).toBeFalsy()
  })

  it('stacja dyplomatyczna odkrywa po 2 kolonie (najwyżej 8) i podnosi czujność', () => {
    const s = newState('coup')
    s.b.embassy = 1; tickCoup(s, quiet)
    expect(s.cp.cols).toHaveLength(2)
    expect(s.cp.alert).toBeCloseTo(10 - 0.1 + 5)
    s.b.embassy = 4; tickCoup(s, quiet)
    expect(s.cp.cols).toHaveLength(8)
    s.b.embassy = 6; tickCoup(s, quiet)
    expect(s.cp.cols).toHaveLength(8)
  })

  it('zlecenie kolonii: przyjęcie, dostawa, reputacja; wywrotowe podnosi czujność', () => {
    fixRandom(0.5)
    const s = newState('coup'); s.b.embassy = 1; tickCoup(s, quiet)
    const x = s.cp.cols[0]
    x.offer = { kind: 'food', amount: 50, sub: true, days: 20, expires: s.m + 7, rep: 12, cr: 60 }
    expect(acceptCol(s, x.id)).toBe(true)
    s.food = 500
    const rep = x.rep, alert = s.cp.alert, cr = s.cr
    expect(canDeliverCol(s, x.id)).toBe('')
    expect(deliverCol(s, x.id)).toBe(true)
    expect(x.rep).toBe(rep + 12)
    expect(s.cp.alert).toBe(alert + 8)
    expect(s.cr).toBe(cr + 60)
    expect(s.food).toBe(450)
  })

  it('niewykonane zlecenie kolonii obniża reputację', () => {
    const s = newState('coup'); s.b.embassy = 1; tickCoup(s, quiet)
    const x = s.cp.cols[0]; x.rep = 50
    x.active = { kind: 'food', amount: 50, sub: false, days: 20, deadline: s.m - 1, rep: 7, cr: 60 }
    tickCoup(s, quiet)
    expect(x.rep).toBeCloseTo(40)
    expect(x.active).toBe(null)
  })

  it('kolonia przyłącza się od 90% reputacji, a jej siła rośnie do ×1,5', () => {
    expect(colMul(JOIN - 1)).toBe(0)
    expect(colMul(90)).toBe(1)
    expect(colMul(100)).toBe(1.5)
  })

  it('zlecenie LUJ obniża czujność', () => {
    const s = newState('coup'); s.cp.alert = 40; s.food = 5000; s.min = 5000; s.pop = 300
    const o = ensureOrders(s)
    let x
    do { x = makeOffer(s) } while (x.kind === 'tech' || x.kind === 'energy')
    accept(s, x.id)
    expect(deliver(s, x.id)).toBeTruthy()
    expect(s.cp.alert).toBe(35)
    expect(o.rep).toBeGreaterThan(50)
  })

  it('garnizon rośnie z czasem, czujnością i nieudanymi przewrotami', () => {
    const s = newState('coup'), g0 = garrison(s)
    s.m += 100; expect(garrison(s)).toBeCloseTo(g0 + 40 * (1 + s.cp.alert / 100))
    s.cp.alert = 60; const g1 = garrison(s)
    s.cp.fails = 1; expect(garrison(s)).toBeCloseTo(g1 * 1.2)
  })

  it('przewrót: szansa liniowa od 0,8 do 1,4; za słabi nie mogą go ogłosić', () => {
    expect(chanceOf(0.8)).toBe(0); expect(chanceOf(1.1)).toBeCloseTo(0.5); expect(chanceOf(1.5)).toBe(1)
    const s = newState('coup')
    expect(launchCoup(s)).toBe(null)
  })

  it('udany przewrót wygrywa, nieudany osłabia wojsko i sojuszników', () => {
    const s = newState('coup'); s.b.embassy = 4; tickCoup(s, quiet)
    for (const x of s.cp.cols) x.rep = 100
    expect(ratio(s, calc(s))).toBeGreaterThan(1.4)
    fixRandom(0.5)
    expect(launchCoup(s)).toMatchObject({ win: true })
    expect(s.over.win).toBe(true)

    const t = newState('coup'); t.b.embassy = 4; tickCoup(t, quiet)
    for (const x of t.cp.cols) x.rep = 95
    t.cp.alert = 30; t.m = 600; t.b.gun = 4
    const r = ratio(t, calc(t))
    expect(r).toBeGreaterThan(0.8)
    fixRandom(0.999)
    expect(launchCoup(t)).toMatchObject({ win: false })
    expect(t.over).toBeFalsy()
    expect(t.b.gun).toBe(2)
    expect(t.cp.fails).toBe(1)
    expect(t.cp.alert).toBe(80)
    expect(t.cp.cols.every(x => x.rep <= 60)).toBe(true)
  })

  it('czujność 100%: Imperium uderza pierwsze – bez sił to przegrana', () => {
    fixRandom(0.5)
    const s = newState('coup'); s.cp.alert = 100.5
    tickCoup(s, quiet)
    expect(s.cp.alert).toBe(100)
    expect(s.over && s.over.win).toBe(false)
  })
})
