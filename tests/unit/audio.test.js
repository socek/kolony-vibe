import { describe, it, expect, vi } from 'vitest'

describe('dźwięk w tle', () => {
  it('ukrycie strony wstrzymuje kontekst dźwięku, powrót go wznawia', async () => {
    const ctx = { state: 'running', suspend: vi.fn(function () { this.state = 'suspended' }), resume: vi.fn(function () { this.state = 'running' }) }
    window.AudioContext = vi.fn(function () { return ctx })
    const { initAudio, onVisibility } = await import('../../src/game/audio.js')
    initAudio()
    onVisibility(true)
    expect(ctx.suspend).toHaveBeenCalled()
    expect(ctx.state).toBe('suspended')
    onVisibility(false)
    expect(ctx.resume).toHaveBeenCalled()
    expect(ctx.state).toBe('running')
  })

  it('efekty idą przez ogranicznik, a ten sam dźwięk w jednej chwili gra tylko raz', async () => {
    vi.resetModules()
    const param = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() })
    const node = () => ({ connect: vi.fn() })
    const osc = []
    const ctx = {
      state: 'running', currentTime: 5, destination: {},
      createOscillator: () => { const o = { ...node(), frequency: param(), start: vi.fn(), stop: vi.fn() }; osc.push(o); return o },
      createGain: () => ({ ...node(), gain: param() }),
      createDynamicsCompressor: vi.fn(() => ({ ...node(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }))
    }
    window.AudioContext = vi.fn(function () { return ctx })
    const { initAudio, beep } = await import('../../src/game/audio.js')
    initAudio()
    beep(520, 0.1); beep(520, 0.1); beep(520, 0.1); beep(990, 0.1)
    expect(osc).toHaveLength(2)
    expect(ctx.createDynamicsCompressor).toHaveBeenCalledTimes(1)
    expect(osc[0].start).toHaveBeenCalledWith(5)
  })
})
