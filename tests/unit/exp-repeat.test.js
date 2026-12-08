import { describe, it, expect, afterEach, vi } from 'vitest'
import { newState } from '../../src/game/state.js'
import { sendExpedition, tickExpeditions, stopRepeat } from '../../src/game/expeditions.js'
import { fixRandom } from './helpers.js'

afterEach(() => vi.restoreAllMocks())
const quiet = () => {}
const ready = () => { const s = newState(); s.cr = 5000; s.food = 2000; s.pop = 200; s.b.house = 30; return s }
const finish = (s, msgs = []) => { const x = s.exp[0]; let n = 0; while (s.exp.includes(x) && n++ < 200) tickExpeditions(s, t => msgs.push(t)); return msgs }

// stałe wyprawy: po powrocie wyruszają znowu w tym samym składzie; przerwana wraca normalnie i już nie wyrusza
describe('stałe wyprawy', () => {
  it('stała wyprawa po powrocie wyrusza znowu w tym samym składzie', () => {
    fixRandom(0.99)
    const s = ready(); s.spec = { sci: 0, eng: 2, sol: 2 }
    expect(sendExpedition(s, 'near', 10, 'wreck', 1, 1, true)).toBe(true)
    const msgs = finish(s)
    expect(s.exp).toHaveLength(1)
    expect(s.exp[0]).toMatchObject({ r: 'near', team: 10, goal: 'wreck', sol: 1, eng: 1, rep: true })
    expect(msgs.some(m => /wyrusza ponownie/.test(m))).toBe(true)
  })

  it('zwykła wyprawa nie wyrusza ponownie', () => {
    fixRandom(0.99)
    const s = ready()
    sendExpedition(s, 'near', 5)
    finish(s)
    expect(s.exp).toHaveLength(0)
  })

  it('przerwana stała wyprawa wraca w terminie i już nie wyrusza', () => {
    fixRandom(0.99)
    const s = ready()
    sendExpedition(s, 'near', 5, 'dep', 0, 0, true)
    const left = s.exp[0].left
    expect(stopRepeat(s, 0)).toBe(true)
    expect(s.exp[0].left).toBe(left)
    finish(s)
    expect(s.exp).toHaveLength(0)
  })

  it('gdy nie da się wyruszyć ponownie (brak kredytów), stała wyprawa się kończy z wpisem w raporcie', () => {
    fixRandom(0.99)
    const s = ready()
    sendExpedition(s, 'near', 5, 'dep', 0, 0, true)
    s.cr = 0
    const msgs = finish(s)
    expect(s.exp).toHaveLength(0)
    expect(msgs.some(m => /nie mogła wyruszyć/.test(m))).toBe(true)
  })
})
