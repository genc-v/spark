import { html } from '../../src/index'
import type { State } from '../../interfaces'
import type { Emit } from '../../src/index'
import { PageLayout } from '../../layouts'
import { demoCard, fwCard, infoBox } from '../../components/example-helpers'
import { scheduleRender } from '../../utils/var'

const { div, h1, h2, p, span, button } = html

const W = 720
const H = 400

const COLORS = [
  '#7c3aed',
  '#2563eb',
  '#059669',
  '#d97706',
  '#e11d48',
  '#0284c7',
  '#ea580c',
  '#db2777',
]

interface Orb {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  r: number
  color: string
}

function makeOrbs(n: number): Orb[] {
  return Array.from({ length: n }, (_, i) => {
    const r = 8 + Math.random() * 12
    return {
      id: i,
      x: r + Math.random() * (W - 2 * r),
      y: r + Math.random() * (H - 2 * r),
      vx: (Math.random() - 0.5) * 4,
      vy: (Math.random() - 0.5) * 4,
      r,
      color: COLORS[i % COLORS.length],
    }
  })
}

function createAnimation() {
  let orbs = makeOrbs(80)
  let running = false
  let rafId = 0
  let frames = 0
  let fpsStart = performance.now()
  let fps = 0

  const tick = () => {
    for (const o of orbs) {
      o.x += o.vx
      o.y += o.vy
      if (o.x - o.r < 0) {
        o.x = o.r
        o.vx = Math.abs(o.vx)
      }
      if (o.x + o.r > W) {
        o.x = W - o.r
        o.vx = -Math.abs(o.vx)
      }
      if (o.y - o.r < 0) {
        o.y = o.r
        o.vy = Math.abs(o.vy)
      }
      if (o.y + o.r > H) {
        o.y = H - o.r
        o.vy = -Math.abs(o.vy)
      }
    }
    frames++
    const now = performance.now()
    if (now - fpsStart >= 500) {
      fps = Math.round(frames / ((now - fpsStart) / 1000))
      frames = 0
      fpsStart = now
    }
    scheduleRender()
    if (running) rafId = requestAnimationFrame(tick)
  }

  const start = () => {
    if (running) return
    running = true
    frames = 0
    fpsStart = performance.now()
    rafId = requestAnimationFrame(tick)
    scheduleRender()
  }

  const stop = () => {
    running = false
    cancelAnimationFrame(rafId)
    scheduleRender()
  }

  const setCount = (n: number) => {
    const wasRunning = running
    stop()
    orbs = makeOrbs(n)
    if (wasRunning) start()
    else scheduleRender()
  }

  return () =>
    div({}, [
      div({ class: 'flex flex-wrap gap-2 mb-4' }, [
        ctrlBtn('▶ Start', start, running ? 'disabled' : 'ok'),
        ctrlBtn('■ Stop', stop, !running ? 'disabled' : 'warn'),
        div({ class: 'w-px bg-[var(--c-border)] mx-1 self-stretch' }, []),
        ctrlBtn('40', () => setCount(40), 'default'),
        ctrlBtn('80', () => setCount(80), 'default'),
        ctrlBtn('160', () => setCount(160), 'default'),
        ctrlBtn('320', () => setCount(320), 'default'),
        ctrlBtn('500', () => setCount(500), 'default'),
        div({ class: 'flex-1' }),
        div(
          {
            class:
              'flex items-center gap-4 px-3 py-1.5 rounded-lg bg-[var(--c-bg2)] border border-[var(--c-border)] text-[11px] font-mono',
          },
          [
            span({ class: 'text-[var(--c-dim)]' }, [`${orbs.length} orbs`]),
            span({ class: running ? 'text-[var(--c-ok)]' : 'text-[var(--c-dim)]' }, [
              running ? `${fps} fps` : 'stopped',
            ]),
          ]
        ),
      ]),

      div(
        {
          class: 'rounded-xl border border-[var(--c-border)] overflow-hidden',
          style: {
            width: `${W}px`,
            maxWidth: '100%',
            height: `${H}px`,
            position: 'relative',
            background: '#07070f',
          },
        },
        [
          ...orbs.map((o) =>
            div(
              {
                key: o.id,
                style: {
                  position: 'absolute',
                  left: `${Math.round(o.x - o.r)}px`,
                  top: `${Math.round(o.y - o.r)}px`,
                  width: `${o.r * 2}px`,
                  height: `${o.r * 2}px`,
                  borderRadius: '50%',
                  backgroundColor: o.color,
                  opacity: '0.85',
                  boxShadow: `0 0 ${o.r}px ${o.color}55`,
                  willChange: 'transform',
                },
              },
              []
            )
          ),
        ]
      ),
    ])
}

function ctrlBtn(label: string, handler: () => void, variant: string) {
  const styles: Record<string, string> = {
    ok: 'bg-[var(--c-ok)]/10 border border-[var(--c-ok)]/20 text-[var(--c-ok)] hover:bg-[var(--c-ok)]/20 cursor-pointer',
    warn: 'bg-[var(--c-err)]/10 border border-[var(--c-err)]/20 text-[var(--c-err)] hover:bg-[var(--c-err)]/20 cursor-pointer',
    default:
      'bg-[var(--c-bg2)] border border-[var(--c-border)] text-[var(--c-text)] hover:bg-[var(--c-bg3)] cursor-pointer',
    disabled:
      'bg-[var(--c-bg2)] border border-[var(--c-border)] text-[var(--c-dim)] opacity-40 cursor-not-allowed',
  }
  return button(
    {
      class: `px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${styles[variant] ?? styles.default}`,
      on: { click: handler },
    },
    [label]
  )
}

export default (_state: State, _emit: Emit) =>
  PageLayout([
    div({ class: 'mb-8' }, [
      h1({ class: 'text-[28px] font-bold tracking-tight mb-2' }, ['Live Animation']),
      p({ class: 'text-[var(--c-dim)] text-[15px] leading-7 max-w-xl' }, [
        "Up to 500 orbs updated every frame via a RAF loop. Every tick calls scheduleRender() — the framework patches each orb's style.left and style.top in place, zero DOM remounts.",
      ]),
    ]),

    demoCard('bouncing orbs — 60fps via requestAnimationFrame', [
      html.component('animation-demo', createAnimation, {}),
    ]),

    div({ class: 'grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8' }, [
      infoBox(
        'RAF batching',
        'scheduleRender() calls requestAnimationFrame(renderApp). Since the animation loop itself runs inside RAF, the batching collapses naturally — exactly 1 render per frame.'
      ),
      infoBox(
        'Style-only patches',
        'Each orb is a keyed div. Between frames, only left and top change. patchStyles emits 2 property writes per orb — no class, attribute, or children diff needed.'
      ),
      infoBox(
        'No remounts',
        "Keyed matching ensures each orb's DOM node persists for its lifetime. Changing count spawns new orbs with new keys rather than reusing old positions."
      ),
    ]),

    h2({ class: 'text-[16px] font-semibold mb-2' }, ['Why this example']),
    p({ class: 'text-[14px] text-[var(--c-dim)] leading-7 mb-6 max-w-2xl' }, [
      'Animation exposes two problems unique to continuous rendering: stale closures and scheduling. In frameworks built around immutable state, animation state (mutable x, y, vx, vy) feels unnatural and requires workarounds. And if you call setState 60 times per second, does the framework render 60 times or collapse them? This example shows that mutable closures and RAF batching make continuous rendering straightforward.',
    ]),

    h2({ class: 'text-[16px] font-semibold mb-3' }, ['How other frameworks handle this']),
    div({ class: 'grid grid-cols-1 sm:grid-cols-2 gap-3' }, [
      fwCard(
        'React',
        '#61dafb',
        `const orbsRef = useRef(makeOrbs(80));\nconst [, tick] = useReducer(n => n + 1, 0);\n\nuseEffect(() => {\n  let id: number;\n  const loop = () => {\n    updatePositions(orbsRef.current); // mutate ref\n    tick();  // force re-render\n    id = requestAnimationFrame(loop);\n  };\n  id = requestAnimationFrame(loop);\n  return () => cancelAnimationFrame(id);\n}, []);`,
        "React's state is immutable, but animation state needs to be mutable. The solution: useRef for mutable animation data (no re-render on change), dummy useReducer tick() to force a re-render, and useEffect with cleanup for the RAF loop. Three separate React concepts to solve one problem. The cleanup function (returning cancelAnimationFrame) is the lifecycle hook that auto-stops the loop on unmount."
      ),
      fwCard(
        'Vue',
        '#42b883',
        `const orbs = shallowReactive(makeOrbs(80));\nlet id: number;\n\nonMounted(() => {\n  const loop = () => {\n    updatePositions(orbs); // mutates reactive\n    id = requestAnimationFrame(loop);\n  };\n  id = requestAnimationFrame(loop);\n});\nonUnmounted(() => cancelAnimationFrame(id));`,
        "Vue's reactive() intercepts mutations, so mutating orbs[i].x triggers an update automatically — no explicit tick() needed. shallowReactive avoids deep proxy overhead (the framework only tracks top-level array mutations, not nested x/y changes). onMounted/onUnmounted provide proper lifecycle management for the RAF loop."
      ),
      fwCard(
        'Solid.js',
        '#2c4f7c',
        `const [orbs, setOrbs] = createStore(makeOrbs(80));\n\nonMount(() => {\n  const loop = () => {\n    setOrbs(produce(o => updatePositions(o)));\n    requestAnimationFrame(loop);\n  };\n  requestAnimationFrame(loop);\n});`,
        "Solid's createStore with produce() allows mutable-style updates that translate to fine-grained DOM patches — only the specific style attributes that changed get written. Fine-grained signals mean Solid doesn't diff a VDOM tree at all; it subscribes DOM nodes directly to signals. onMount replaces useEffect for side effects."
      ),
      fwCard(
        'This framework',
        'var(--c-accent)',
        `let orbs = makeOrbs(80); // plain array\n\nconst tick = () => {\n  for (const o of orbs) {\n    o.x += o.vx; // mutate directly\n    o.y += o.vy;\n    bounce(o);\n  }\n  scheduleRender();\n  if (running) requestAnimationFrame(tick);\n};`,
        'orbs is a plain mutable array in the closure. No useRef, no reactive(), no store. Mutating o.x is just a property write. scheduleRender() queues one renderApp via RAF — calling it inside a RAF callback means it fires next frame, giving exactly 60 renders/sec. No lifecycle hooks for cleanup; a Stop button sets running = false and the loop halts naturally.'
      ),
    ]),
  ])
