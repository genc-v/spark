import { html } from '../src/index'
import type { State } from '../interfaces'
import type { Emit } from '../src/index'
import { Header } from '../components/header'
import { scheduleRender, createVar } from '../utils/var'

const { div, section, h1, h2, p, a, span } = html

// ── Responsive State ───────────────────────────────────────────────────────

const isMobile = createVar(typeof window !== 'undefined' ? window.innerWidth < 768 : false)

if (typeof window !== 'undefined') {
  window.addEventListener(
    'resize',
    () => {
      isMobile.value = window.innerWidth < 768
    },
    { passive: true }
  )
}

// ── Background Mutation Matrix ────────────────────────────────────────────

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+🚀🌟👾🔥💎✨⚡️🎉'

function MatrixBackground() {
  const N = 10500
  const items = Array.from({ length: N }, (_, i) => ({
    id: i,
    active: false,
    hue: 240,
    lightness: 60,
    char: '',
    radius: '0%',
  }))

  let timer: any

  const tick = () => {
    if (!document.getElementById('bg-matrix')) return

    items.forEach((item) => {
      if (item.active) {
        // High chance to turn off
        if (Math.random() > 0.8) {
          item.active = false
          item.char = ''
          item.radius = '0%'
        }
        // Or in the middle of showing, mutate it to stress test further
        else if (Math.random() > 0.6) {
          item.hue = (item.hue + Math.random() * 100) % 360
          item.lightness = 40 + Math.random() * 40
          item.char = CHARS[Math.floor(Math.random() * CHARS.length)]
          item.radius = Math.random() > 0.5 ? '50%' : '25%'
        }
      }
    })

    // Randomly activate items
    for (let i = 0; i < 80; i++) {
      const idx = Math.floor(Math.random() * N)
      items[idx].active = true
      items[idx].hue = Math.random() * 360
      items[idx].lightness = 50 + Math.random() * 30
      items[idx].char = CHARS[Math.floor(Math.random() * CHARS.length)]
      items[idx].radius = ['0%', '25%', '50%'][Math.floor(Math.random() * 3)]
    }

    scheduleRender()
  }

  return (_state: any, _emit: any) => {
    if (isMobile.value) {
      if (timer) {
        clearInterval(timer)
        timer = null
      }
      return div({ id: 'bg-matrix', style: { display: 'none' } }, [])
    }

    if (!timer && typeof window !== 'undefined') {
      timer = setInterval(tick, 100)
    }

    return div(
      {
        id: 'bg-matrix',
        style: {
          position: 'fixed',
          top: '0',
          left: '0',
          width: '100%',
          height: '100%',
          zIndex: '0',
          pointerEvents: 'none',
          display: 'flex',
          flexWrap: 'wrap',
          alignContent: 'flex-start',
          opacity: '0.25',
        },
      },
      items.map((item) =>
        div(
          {
            key: String(item.id),
            style: {
              width: '0.9vw',
              height: '0.9vw',
              backgroundColor: item.active
                ? `hsl(${item.hue}, 80%, ${item.lightness}%)`
                : 'transparent',
              border: '1px solid var(--c-border)',
              opacity: item.active ? '1' : '0.05',
              borderRadius: item.radius,
              transition: 'background-color 0.2s, opacity 0.5s, border-radius 0.2s',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              fontSize: '0.5vw',
              color: '#ffffff',
              fontWeight: 'bold',
              userSelect: 'none',
            },
          },
          [item.char]
        )
      )
    )
  }
}

// ── Page ───────────────────────────────────────────────────────────────────

function heroBadge(text: string) {
  return div(
    {
      class:
        'inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--c-accent)]/25 bg-[var(--c-accent)]/8 text-[11px] font-semibold text-[var(--c-accent)] tracking-wide',
    },
    [
      span(
        {
          class: 'w-1.5 h-1.5 rounded-full bg-[var(--c-accent)]',
          style: { boxShadow: '0 0 6px var(--c-accent)' },
        },
        []
      ),
      text,
    ]
  )
}

function featureCard(icon: string, title: string, desc: string) {
  return div(
    {
      class:
        'rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] p-5 flex flex-col gap-2',
    },
    [
      div({ class: 'flex items-center gap-2.5 mb-0.5' }, [
        span({ class: 'text-[18px] leading-none' }, [icon]),
        span({ class: 'text-[13px] font-semibold text-[var(--c-text)]' }, [title]),
      ]),
      p({ class: 'text-[12.5px] text-[var(--c-dim)] leading-5 m-0' }, [desc]),
    ]
  )
}

function stat(value: string, label: string) {
  return div({ class: 'flex flex-col items-center gap-1 px-6' }, [
    span(
      {
        class: 'text-[28px] font-black font-mono text-[var(--c-accent)] tabular-nums leading-none',
      },
      [value]
    ),
    span({ class: 'text-[11px] text-[var(--c-dim)] font-medium tracking-wide' }, [label]),
  ])
}

export default (_state: State, _emit: Emit) => {
  return div({ class: 'min-h-screen flex flex-col' }, [
    Header(),

    // ── Background VDOM Swarm ────────────────────────────────────────────
    html.component('bg-matrix', MatrixBackground, {}),

    // ── Hero ─────────────────────────────────────────────────────────────
    section(
      {
        class: 'relative z-10 flex flex-col items-center justify-center text-center px-6',
        style: { minHeight: 'calc(100vh - 44px)' },
      },
      [
        div({ class: 'flex flex-col items-center gap-6 max-w-2xl' }, [
          heroBadge('TypeScript · Zero dependencies · ~500 lines'),

          h1(
            {
              class: 'font-mono font-black tracking-tight leading-none m-0',
              style: {
                fontSize: 'clamp(64px, 12vw, 108px)',
                background: 'linear-gradient(135deg, var(--c-accent) 0%, var(--c-accent2) 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              },
            },
            ['spark']
          ),

          p(
            {
              class:
                'text-[15px] text-[var(--c-dim)] font-medium tracking-widest uppercase m-0 letter-spacing-wider',
            },
            ['Tiny Fast Virtual DOM']
          ),

          p(
            {
              class: 'text-[15px] text-[var(--c-text)] opacity-70 leading-7 m-0 max-w-lg',
            },
            [
              'A hand-rolled virtual DOM framework — full reconciliation, file-based routing, and closure components — in a single file you can read in an afternoon.',
            ]
          ),

          div({ class: 'flex flex-wrap items-center justify-center gap-3 mt-2' }, [
            a(
              {
                href: '/docs',
                class:
                  'px-5 py-2.5 rounded-xl bg-[var(--c-accent)] text-white text-[13px] font-semibold no-underline hover:opacity-90 transition-opacity',
              },
              ['Read the docs →']
            ),
            a(
              {
                href: '/examples',
                class:
                  'px-5 py-2.5 rounded-xl bg-[var(--c-bg2)] border border-[var(--c-border)] text-[var(--c-text)] text-[13px] font-semibold no-underline hover:border-[var(--c-accent)]/40 transition-colors',
              },
              ['See examples']
            ),
          ]),

          isMobile.value
            ? div(
                {
                  class:
                    'mt-6 flex items-center justify-center gap-2 text-[11px] font-mono text-[var(--c-dim)] bg-[var(--c-bg2)]/50 backdrop-blur-sm px-3 py-1.5 rounded-md border border-[var(--c-border)]/50',
                },
                [
                  span(
                    {
                      class: 'w-2 h-2 rounded-full bg-[var(--c-warn)] animate-pulse',
                    },
                    []
                  ),
                  'Heavy background animation disabled on mobile devices to save battery.',
                ]
              )
            : div(
                {
                  class:
                    'mt-6 flex items-center justify-center gap-2 text-[11px] font-mono text-[var(--c-dim)] bg-[var(--c-bg2)]/50 backdrop-blur-sm px-3 py-1.5 rounded-md border border-[var(--c-border)]/50',
                },
                [
                  span(
                    {
                      class: 'w-2 h-2 rounded-full bg-[var(--c-ok)] animate-pulse',
                    },
                    []
                  ),
                  'Background rendering live via 10,500 Virtual DOM nodes @ 60fps — no video playback.',
                ]
              ),
        ]),

        // fade into features
        div(
          {
            class: 'absolute bottom-0 left-0 right-0 h-40 pointer-events-none',
            style: {
              background: 'linear-gradient(to bottom, transparent, var(--c-bg))',
            },
          },
          []
        ),
      ]
    ),

    // ── Features ─────────────────────────────────────────────────────────
    section({ class: 'relative z-10 bg-[var(--c-bg)] px-6 pb-20' }, [
      div({ class: 'max-w-5xl mx-auto' }, [
        // Stats bar
        div(
          {
            class:
              'flex flex-wrap justify-center gap-0 mb-16 rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] divide-x divide-[var(--c-border)] overflow-hidden',
          },
          [
            div(
              {
                class: 'flex-1 flex items-center justify-center py-6 min-w-[120px]',
              },
              [stat('~500', 'lines of code')]
            ),
            div(
              {
                class: 'flex-1 flex items-center justify-center py-6 min-w-[120px]',
              },
              [stat('0', 'dependencies')]
            ),
            div(
              {
                class: 'flex-1 flex items-center justify-center py-6 min-w-[120px]',
              },
              [stat('O(n)', 'reconciliation')]
            ),
            div(
              {
                class: 'flex-1 flex items-center justify-center py-6 min-w-[120px]',
              },
              [stat('60fps', 'animation cap')]
            ),
          ]
        ),

        // Feature grid
        h2(
          {
            class: 'text-[11px] font-bold uppercase tracking-widest text-[var(--c-dim)] mb-5',
          },
          ["What's inside"]
        ),
        div({ class: 'grid grid-cols-1 sm:grid-cols-2 gap-3 mb-16' }, [
          featureCard(
            '⬡',
            'Virtual DOM',
            'Four node types — Text, Element, Fragment, Component — with a full mount/patch/destroy lifecycle. Every VNode carries an el reference back to its real DOM node.'
          ),
          featureCard(
            '⇄',
            'Efficient diffing',
            'arraysDiffSequence computes minimum ADD/REMOVE/MOVE ops. Shuffle 5,000 keyed items and zero elements are destroyed — only insertBefore calls.'
          ),
          featureCard(
            '◎',
            'No hooks, no rules',
            'Components are factory functions that return render functions. State is a plain closure variable. Call it anywhere, read it anywhere — no dependency arrays, no stale closures.'
          ),
          featureCard(
            '⌁',
            'File-based routing',
            'Drop a file in pages/. import.meta.glob + toRoutePath turns filenames into routes automatically. Dynamic segments via [param].ts naming.'
          ),
          featureCard(
            '∿',
            'RAF batching',
            'scheduleRender() queues a requestAnimationFrame. Call it 1,000 times synchronously — one render fires. Continuous animation at 60fps with zero double-renders.'
          ),
          featureCard(
            '◈',
            'Reactive variables',
            'createVar() wraps a value. Setting .value triggers scheduleRender automatically. Wire it once in main.ts via connectVars — works anywhere in the app.'
          ),
        ]),

        // CTA
        div(
          {
            class:
              'rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] px-8 py-10 text-center',
          },
          [
            p({ class: 'text-[13px] text-[var(--c-dim)] mb-1 m-0 font-mono' }, ['// start here']),
            h2({ class: 'text-[22px] font-bold tracking-tight mb-3 mt-2' }, [
              'Understand every line',
            ]),
            p(
              {
                class: 'text-[14px] text-[var(--c-dim)] leading-7 mb-6 max-w-lg mx-auto',
              },
              [
                'The docs walk through each file in the framework source — from the virtual DOM constructors to the reconciliation algorithm to the router. No magic, just code.',
              ]
            ),
            div({ class: 'flex flex-wrap justify-center gap-3' }, [
              a(
                {
                  href: '/docs',
                  class:
                    'px-5 py-2.5 rounded-xl bg-[var(--c-accent)] text-white text-[13px] font-semibold no-underline hover:opacity-90 transition-opacity',
                },
                ['Browse the docs →']
              ),
              a(
                {
                  href: '/examples',
                  class:
                    'px-5 py-2.5 rounded-xl bg-[var(--c-bg2)] border border-[var(--c-border)] text-[var(--c-text)] text-[13px] font-semibold no-underline hover:border-[var(--c-accent)]/40 transition-colors',
                },
                ['Live examples']
              ),
            ]),
          ]
        ),
      ]),
    ]),
  ])
}
