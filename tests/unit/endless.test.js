import { describe, it, expect, afterEach, vi } from 'vitest'
import { newState } from '../../src/game/state.js'
import { endTurn } from '../../src/game/turn.js'
import { calc } from '../../src/game/calc.js'
import { rankName, rankReq, rankProgress, canPay, payTribute, tickEndless, makeTribute, endScore, eventChance, badBias, TRIB_EVERY, TRIB_LOSE, RAID_EVERY } from '../../src/game/endless.js'
import { fixRandom } from './helpers.js'

afterEach(() => vi.restoreAllMocks())
const quiet = () => {}

// gra bez końca (Piaskownica): rangi, daniny, najazdy, eskalacja, wynik
describe('gra bez końca', () => {
  it('Piaskownica startuje z rangą, daniną i najazdem; zwykły scenariusz – bez tego', () => {
    const s = newState('sandbox')
    expect(s.end.rank).toBe(0)
    expect(s.end.trib).toMatchObject({ i: 0, k: 'food', due: s.m + TRIB_EVERY })
    expect(s.end.raidAt).toBe(s.m + RAID_EVERY)
    expect(newState().end).toBeUndefined()
  })

  it('rangi: nazwy bez końca, warunki rosną', () => {
    expect(rankName(0)).toBe('Placówka')
    expect(rankName(5)).toBe('Stolica sektora')
    expect(rankName(7)).toBe('Stolica sektora III')
    expect(rankReq(3).pop).toBeGreaterThan(rankReq(2).pop)
    expect(rankReq(3).bld).toBeGreaterThan(rankReq(2).bld)
  })

  it('awans po spełnieniu warunków daje kredyty i stałą premię', () => {
    const s = newState('sandbox'), r = rankReq(1)
    s.pop = r.pop; s.mor = r.mor; s.b.house += r.bld
    expect(rankProgress(s).every(x => x.ok)).toBe(true)
    const cr = s.cr, farm = calc(s).foodProd
    const st = tickEndless(s, quiet)
    expect(st).toContain('rank')
    expect(s.end.rank).toBe(1)
    expect(s.cr).toBe(cr + 400)
    expect(calc(s).foodProd).toBeGreaterThan(farm)
  })

  it('daniny: nie da się płacić z góry; oddana zeruje licznik i rośnie; nieoddana – kara, trzy z rzędu kończą grę', () => {
    fixRandom(0.5)
    const s = newState('sandbox'); s.food = 5000
    expect(canPay(s)).toBe(true)
    expect(payTribute(s)).toBe(true)
    expect(s.end.paid).toBe(1)
    expect(s.end.trib.i).toBe(1)
    expect(canPay(s)).toBe(false) // następna dopiero w swoim okresie
    expect(makeTribute(4, 0).a).toBeGreaterThan(makeTribute(1, 0).a)
    s.end.trib = { ...makeTribute(1, s.m), k: 'min', a: 1e9 }
    const mor = s.mor
    tickEndless(s, quiet)
    expect(s.end.miss).toBe(1)
    expect(s.mor).toBe(mor - 8)
    s.end.miss = TRIB_LOSE - 1; s.end.trib = { ...s.end.trib, a: 1e9, due: s.m }; s.food = 1e5
    endTurn(s)
    expect(s.over && s.over.win).toBe(false)
  })

  it('najazd: obrona zmniejsza straty, kolejne są silniejsze', () => {
    const s = newState('sandbox'), t = newState('sandbox')
    t.b.gun = 6
    for (const x of [s, t]) { x.end.raidAt = x.m; x.cr = 1000 }
    tickEndless(s, quiet); tickEndless(t, quiet)
    expect(1000 - t.cr).toBeLessThan(1000 - s.cr)
    expect(s.end.raids).toBe(1)
    expect(s.end.raidAt).toBe(s.m + RAID_EVERY)
  })

  it('eskalacja: z każdym rokiem więcej zdarzeń i więcej złych', () => {
    const s = newState('sandbox')
    expect(eventChance(s)).toBeCloseTo(0.1); expect(badBias(s)).toBe(0)
    s.m = 365 * 2 + 1
    expect(eventChance(s)).toBeGreaterThan(0.1); expect(badBias(s)).toBeGreaterThan(0)
  })

  it('wynik rośnie z rangą i oddanymi daninami', () => {
    const s = newState('sandbox'), a = endScore(s)
    s.end.rank = 2; s.end.paid = 3
    expect(endScore(s)).toBe(a + 2000 + 600)
  })

  it('stary zapis Piaskownicy bez danych gry bez końca – uzupełniane pierwszego dnia', () => {
    fixRandom(0.5)
    const s = newState('sandbox'); delete s.end
    endTurn(s)
    expect(s.end.rank).toBe(0)
  })
})
