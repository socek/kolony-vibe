import { describe, it, expect } from 'vitest'
import { fitAmount } from '../../src/game/tradeFit.js'

describe('handel do limitu', () => {
  const can = max => d => Math.abs(d) > max ? 'x' : null
  it('cała ilość, gdy się da', () => expect(fitAmount(can(100), 50, 1)).toEqual({ a: 50, part: false, why: null, cut: null }))
  it('tyle, ile się da, gdy całej ilości nie można', () => expect(fitAmount(can(37), 50, -1)).toMatchObject({ a: 37, part: true, why: null, cut: 'x' }))
  it('zablokowane dopiero, gdy nie da się nawet 1 t', () => expect(fitAmount(can(0), 50, 1)).toMatchObject({ a: 0, part: false, why: 'x' }))
  it('granica 1 t i qty − 1', () => {
    expect(fitAmount(can(1), 500, 1).a).toBe(1)
    expect(fitAmount(can(499), 500, 1).a).toBe(499)
  })
})
