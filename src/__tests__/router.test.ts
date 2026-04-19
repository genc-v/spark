import { describe, it, expect } from 'vitest'
import { toRoutePath, buildRoutes } from '../router'
import { h } from '../h'

describe('toRoutePath', () => {
  it('converts index page to /', () => {
    expect(toRoutePath('./pages/index.ts')).toBe('/')
  })

  it('converts a simple page', () => {
    expect(toRoutePath('./pages/about.ts')).toBe('/about')
  })

  it('converts nested pages', () => {
    expect(toRoutePath('./pages/blog/post.ts')).toBe('/blog/post')
  })

  it('converts dynamic segments', () => {
    expect(toRoutePath('./pages/blog/[id].ts')).toBe('/blog/:id')
  })

  it('converts nested index to parent path', () => {
    expect(toRoutePath('./pages/blog/index.ts')).toBe('/blog')
  })

  it('converts multiple dynamic segments', () => {
    expect(toRoutePath('./pages/[category]/[slug].ts')).toBe('/:category/:slug')
  })
})

describe('buildRoutes', () => {
  const view = () => h('div')
  const modules = {
    './pages/index.ts': { default: view },
    './pages/about.ts': { default: view },
    './pages/blog/[id].ts': { default: view },
  }

  it('builds the correct number of routes', () => {
    const routes = buildRoutes(modules)
    expect(routes).toHaveLength(3)
  })

  it('static routes come before dynamic routes', () => {
    const routes = buildRoutes(modules)
    const dynamicIdx = routes.findIndex((r) => r.path.includes(':'))
    const staticIdx = routes.findIndex((r) => !r.path.includes(':'))
    expect(staticIdx).toBeLessThan(dynamicIdx)
  })

  it('compiles a static pattern that matches exactly', () => {
    const routes = buildRoutes({ './pages/about.ts': { default: view } })
    expect(routes[0].pattern.test('/about')).toBe(true)
    expect(routes[0].pattern.test('/about/extra')).toBe(false)
  })

  it('compiles a dynamic pattern and extracts param names', () => {
    const routes = buildRoutes({ './pages/blog/[id].ts': { default: view } })
    expect(routes[0].paramNames).toEqual(['id'])
    expect(routes[0].pattern.test('/blog/123')).toBe(true)
  })

  it('assigns the correct view function', () => {
    const myView = () => h('div')
    const routes = buildRoutes({ './pages/index.ts': { default: myView } })
    expect(routes[0].view).toBe(myView)
  })
})
