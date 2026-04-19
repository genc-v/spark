import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createApp } from '../app'
import { h, hString } from '../h'

let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0)
    return 0
  })
})

describe('createApp — mount / unmount', () => {
  it('renders the initial view', () => {
    const app = createApp({
      state: { text: 'hello' },
      view: (s) => h('p', {}, [s.text]),
    })
    app.mount(container)
    expect(container.querySelector('p')?.textContent).toBe('hello')
  })

  it('unmount removes the DOM', () => {
    const app = createApp({
      state: {},
      view: () => h('div'),
    })
    app.mount(container)
    expect(container.querySelector('div')).not.toBeNull()
    app.unmount()
    expect(container.querySelector('div')).toBeNull()
  })
})

describe('createApp — emit and reducers', () => {
  it('calls the reducer and re-renders on emit', () => {
    const app = createApp({
      state: { count: 0 },
      view: (s) => h('span', {}, [String(s.count)]),
      reducers: {
        inc: (s: { count: number }) => ({ ...s, count: s.count + 1 }),
      },
    })
    app.mount(container)
    app.emit('inc')
    expect(container.querySelector('span')?.textContent).toBe('1')
  })

  it('passes payload to the reducer', () => {
    const app = createApp({
      state: { count: 0 },
      view: (s) => hString(String(s.count)),
      reducers: {
        add: (s: { count: number }, n: number) => ({ ...s, count: s.count + n }),
      },
    })
    app.mount(container)
    app.emit('add', 5)
    expect(container.textContent).toBe('5')
  })

  it('scheduleRender triggers a re-render', () => {
    const viewFn = vi.fn(() => h('div'))
    const app = createApp({ state: {}, view: viewFn })
    app.mount(container)
    const callsBefore = viewFn.mock.calls.length
    app.scheduleRender()
    expect(viewFn.mock.calls.length).toBeGreaterThan(callsBefore)
  })

  it('multiple emits before render only render once', () => {
    let renderCount = 0
    // Track renders by counting requestAnimationFrame calls
    let rafCb: FrameRequestCallback | null = null
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafCb = cb
      return 0
    })

    const app = createApp({
      state: { n: 0 },
      view: (s) => {
        renderCount++
        return hString(String(s.n))
      },
      reducers: {
        inc: (s: { n: number }) => ({ ...s, n: s.n + 1 }),
      },
    })
    app.mount(container)
    renderCount = 0

    app.emit('inc')
    app.emit('inc')
    // only one rAF should have been scheduled
    expect(rafCb).not.toBeNull()
    rafCb!(0)
    expect(renderCount).toBe(1)
  })
})
