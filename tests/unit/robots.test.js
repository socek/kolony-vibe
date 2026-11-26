import { describe, it, expect, afterEach, vi } from 'vitest'
import { newState } from '../../src/game/state.js'
import { calc } from '../../src/game/calc.js'
import { endTurn } from '../../src/game/turn.js'
import { HANGAR_CAP, ROB_PER_SLOT, robOut } from '../../src/game/constants.js'
import { ROBOTS, robOrder, robPick, setRobTarget, shiftRob, moveRob, tickRobots, robRoom, facTabState, robStall } from '../../src/game/robots.js'
import { slotsInfo } from '../../src/game/scenarios.js'
import { repLines } from '../../src/game/report.js'
import { fixRandom } from './helpers.js'

afterEach(() => vi.restoreAllMocks())
const fac = (sc) => { const s = newState(sc); s.tech.robotics = 1; s.tech.autonomy = 1; s.b.factory = 1; s.min = 500; s.pop = 200; s.b.house = 6; return s }
const reps = () => { const r = []; return { r, add: (k, v = {}) => { const o = r.find(e => e.k === k); if (!o) r.push({ k, v: { ...v }, d: 1 }); else for (const f in v) o.v[f] = f[0] === '_' ? v[f] : (o.v[f] || 0) + v[f] } } }

describe('fabryki robotów', () => {
  it('produkują pierwszy z listy typ poniżej celu, zużywając punkty i minerały', () => {
    const s = fac()
    setRobTarget(s, 'drone', 1); setRobTarget(s, 'agro', 2)
    expect(robPick(s)).toBe('agro')
    const { r, add } = reps(), c = { facPts: 3 }
    tickRobots(s, c, add)
    expect(s.rob.agro).toBe(1)
    expect(s.min).toBe(500 - ROBOTS.agro.mi)
    expect(r[0]).toMatchObject({ k: 'robBuilt', v: { a: 1, agro: 1 } })
    expect(shiftRob(s, 'drone', -10)).toBe(false) // poza listą
    moveRob(s, 'drone', robOrder(s)[0])
    expect(robOrder(s)[0]).toBe('drone')
    expect(robPick(s)).toBe('drone')
  })
  it('bez celów nic nie produkują, a postęp się nie zbiera', () => {
    const s = fac(), { add } = reps()
    tickRobots(s, { facPts: 5 }, add)
    expect(s.rob).toBeUndefined()
    expect(s.robProg).toBe(0)
  })
  it('bez minerałów czekają i piszą o tym w raporcie', () => {
    const s = fac(); s.min = 5; setRobTarget(s, 'agro', 1)
    const { r, add } = reps()
    tickRobots(s, { facPts: 3 }, add)
    expect(s.rob).toBeUndefined()
    expect(r[0].k).toBe('robNoMin')
    expect(robStall(s, { facPts: 1 })).toBe('min')
  })
  it('obsadzona i zasilona fabryka daje punkty produkcji', () => {
    const s = fac()
    expect(calc(s).facPts).toBeGreaterThan(0.5)
    s.lim = { factory: 0 }
    expect(calc(s).facPts).toBe(0)
  })
  it('roboty autonomiczne nie są dostępne bez technologii', () => {
    const s = fac(); s.tech.autonomy = undefined
    setRobTarget(s, 'drone', 3)
    expect(robPick(s)).toBe(null)
  })
  it('na stacji bez kopalń nie ma robotów górniczych', () => {
    expect(robOrder(fac('sill'))).not.toContain('miner')
    expect(robOrder(fac('sill'))).not.toContain('minerBot')
  })
})

describe('hangary i miejsce', () => {
  it('roboty w hangarze nie niszczeją, poza nim – powoli tak', () => {
    fixRandom(0.5)
    const s = fac(); s.b.hangar = 1; s.rob = { agro: HANGAR_CAP }
    const { r, add } = reps()
    for (let i = 0; i < 200; i++) tickRobots(s, { facPts: 0 }, add)
    expect(s.rob.agro).toBe(HANGAR_CAP)
    s.rob.agro = HANGAR_CAP + 20
    for (let i = 0; i < 20; i++) tickRobots(s, { facPts: 0 }, add)
    expect(s.rob.agro).toBeLessThan(HANGAR_CAP + 20)
    expect(r.find(e => e.k === 'robRot')).toBeTruthy()
  })
  it('przy ograniczonym miejscu roboty poza hangarem zajmują miejsca na budynki', () => {
    const s = fac('splash'), used = slotsInfo(s).used
    s.rob = { agro: ROB_PER_SLOT + 1 }
    expect(robOut(s)).toBe(ROB_PER_SLOT + 1)
    expect(slotsInfo(s).used).toBe(used + 2)
    s.b.hangar = 1 // sam hangar zajmuje jedno miejsce, ale zabiera roboty spod gołego nieba
    expect(slotsInfo(s).used).toBe(used + 1)
  })
  it('gdy brak miejsca, fabryki nie zrobią kolejnego robota', () => {
    const s = fac('sill'); s.b.module = 3 // nowa gra na Parapecie jest już ciasna – dodajemy moduły
    const sl = slotsInfo(s)
    expect(sl.max).toBeGreaterThan(sl.used)
    s.rob = { agro: (sl.max - sl.used) * ROB_PER_SLOT }
    expect(robRoom(s)).toBe(false)
    setRobTarget(s, 'agro', 1000)
    expect(robStall(s, { facPts: 1 })).toBe('room')
    s.b.hangar = 1
    expect(robRoom(s)).toBe(true)
  })
})

describe('działanie robotów', () => {
  it('robot autonomiczny zajmuje stanowisko na farmie zamiast kolonisty', () => {
    const s = fac(), a = calc(s)
    s.rob = { agroBot: 5 }
    const b = calc(s)
    expect(b.robA.farm).toBe(5)
    expect(b.ordA.farm + (b.specA.farm || 0)).toBeCloseTo(a.ordA.farm + (a.specA.farm || 0) - 5)
  })
  it('robot z operatorem podnosi wydajność kolonisty na farmie', () => {
    const s = fac(), a = calc(s).foodProd
    s.rob = { agro: 100 }
    expect(calc(s).foodProd).toBeGreaterThan(a * 1.5)
  })
  it('robot z operatorem nie działa bez kolonisty', () => {
    const s = fac(); s.lim = { farm: 0 }; s.rob = { agro: 10 }
    expect(calc(s).opA.farm || 0).toBe(0)
  })
  it('mech wymaga żołnierza, dron broni sam', () => {
    const s = fac(); s.spec.sol = 0; s.rob = { mech: 4 }
    expect(calc(s).robDef).toBe(0)
    s.spec.sol = 2
    expect(calc(s).mechs).toBe(2)
    s.rob = { drone: 4 }
    expect(calc(s).robDef).toBeGreaterThan(0)
  })
  it('roboty w użyciu pobierają prąd', () => {
    const s = fac(), a = calc(s).enInfra
    s.rob = { agroBot: 5 }
    expect(calc(s).enInfra).toBeGreaterThan(a)
  })
})

describe('przycisk FABRYKA', () => {
  it('nieaktywny bez fabryki, żółty bez celów, zielony gdy cele osiągnięte, czerwony gdy stoi', () => {
    const s = fac(), c = calc(s)
    expect(facTabState({ ...s, b: { ...s.b, factory: 0 } }, c)).toBe('nofac')
    expect(facTabState(s, c)).toBe('idle')
    setRobTarget(s, 'agro', 1)
    expect(facTabState(s, c)).toBe(null)
    s.min = 0
    expect(facTabState(s, c)).toBe('stall')
    s.rob = { agro: 1 }
    expect(facTabState(s, c)).toBe('done')
  })
  it('tura produkuje roboty i wpisuje je do raportu', () => {
    fixRandom(0.99)
    const s = fac(); setRobTarget(s, 'agro', 1); s.robProg = 2.9
    endTurn(s)
    expect(s.rob.agro).toBe(1)
    expect(repLines(s).map(l => l.text).join(' ')).toContain('Fabryki zbudowały 1 robota (1 × egzoszkielet rolniczy)')
  })
})

describe('zakładka ROBOTY – co roboty dodają', () => {
  it('żywność od robotów na farmach to część produkcji, a bez robotów – zero', () => {
    const s = fac()
    expect(calc(s).robFx.farm.op + calc(s).robFx.farm.auto).toBe(0)
    s.rob = { agro: 5, agroBot: 3 }
    const c = calc(s)
    expect(c.robFx.farm.op).toBeGreaterThan(0)
    expect(c.robFx.farm.auto).toBeGreaterThan(0)
    expect(c.robFx.farm.op + c.robFx.farm.auto).toBeLessThan(c.foodProd)
  })
  it('obrona robotów: mechy z żołnierzami i drony', () => {
    const s = fac(); s.spec.sol = 1; s.rob = { mech: 3, drone: 2 }
    const c = calc(s)
    expect(c.robFx.def.op).toBeCloseTo(0.3)
    expect(c.robFx.def.auto).toBeCloseTo(0.3)
  })
})
