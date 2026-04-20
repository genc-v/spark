import { html } from '../src/index'
import { scheduleRender } from '../utils/var'
import type { State } from '../interfaces'
import type { Emit } from '../src/index'

const { nav, div, a, button, span } = html

function createHeader() {
  let menuOpen = false
  let rerenders = document.body.classList.contains('show-rerenders')

  window.addEventListener(
    'scroll',
    () => {
      const el = document.getElementById('app-nav') as HTMLElement | null
      if (el)
        el.style.boxShadow =
          window.scrollY > 20 ? '0 1px 0 0 var(--c-border), 0 4px 24px rgba(0,0,0,0.25)' : ''
    },
    { passive: true }
  )

  const toggleRerenders = () => {
    rerenders = !rerenders
    document.body.classList.toggle('show-rerenders', rerenders)
    scheduleRender()
  }

  return (state: State, _emit: Emit, _props: {}) => {
    const pathname = (state as any).route?.pathname ?? '/'

    const navLink = (href: string, label: string) => {
      const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
      return a(
        {
          href,
          class: `text-[13px] no-underline transition-colors ${
            active
              ? 'text-[var(--c-text)] font-medium'
              : 'text-[var(--c-dim)] hover:text-[var(--c-text)]'
          }`,
        },
        [label]
      )
    }

    const rerendersBtn = (fullWidth = false) =>
      button(
        {
          class: `flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-all border ${
            fullWidth ? 'w-full' : ''
          } ${
            rerenders
              ? 'bg-[var(--c-warn)]/10 border-[var(--c-warn)]/25 text-[var(--c-warn)]'
              : 'bg-[var(--c-bg2)] border-[var(--c-border)] text-[var(--c-dim)] hover:text-[var(--c-text)]'
          }`,
          on: { click: toggleRerenders },
        },
        [
          span(
            {
              class: `w-1.5 h-1.5 rounded-full shrink-0`,
              style: {
                backgroundColor: rerenders ? 'var(--c-warn)' : 'var(--c-dim)',
                boxShadow: rerenders ? '0 0 5px var(--c-warn)' : 'none',
              },
            },
            []
          ),
          rerenders ? 'Rerenders on' : 'Rerenders',
        ]
      )

    return html.fragment(
      nav(
        {
          id: 'app-nav',
          class: 'sticky top-0 z-20 bg-[var(--c-bg)] border-b border-[var(--c-border)]',
        },
        [
          div({ class: 'max-w-5xl mx-auto w-full px-6 h-11 flex items-center gap-6' }, [
            // Logo
            a(
              {
                href: '/',
                class:
                  'font-mono font-bold text-[13px] text-[var(--c-accent)] no-underline tracking-tight shrink-0',
              },
              ['spark']
            ),

            // Nav links — desktop
            div({ class: 'hidden sm:flex items-center gap-5 flex-1' }, [
              navLink('/', 'home'),
              navLink('/docs', 'docs'),
              navLink('/examples', 'examples'),
              navLink('/playground', 'playground'),
            ]),

            div({ class: 'flex-1 sm:hidden' }, []),

            // Rerender toggle — desktop
            div({ class: 'hidden sm:block' }, [rerendersBtn()]),

            // Mobile hamburger
            button(
              {
                class:
                  'sm:hidden p-1 text-[var(--c-dim)] hover:text-[var(--c-text)] bg-transparent border-0 cursor-pointer transition-colors leading-none text-base',
                on: {
                  click: () => {
                    menuOpen = !menuOpen
                    scheduleRender()
                  },
                },
              },
              [menuOpen ? '✕' : '☰']
            ),
          ]),
        ]
      ),

      // Mobile dropdown
      menuOpen
        ? div(
            {
              class:
                'sm:hidden bg-[var(--c-bg)] border-b border-[var(--c-border)] px-6 py-4 flex flex-col gap-3',
            },
            [
              navLink('/', 'home'),
              navLink('/docs', 'docs'),
              navLink('/examples', 'examples'),
              navLink('/playground', 'playground'),
              div({ class: 'h-px bg-[var(--c-border)]' }, []),
              rerendersBtn(true),
            ]
          )
        : null
    )
  }
}

export function Header() {
  return html.component('header', createHeader, {})
}
