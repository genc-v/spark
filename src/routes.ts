import type { PageView } from './router'
import { buildRoutes } from './router'

const pages = import.meta.glob<{ default: PageView<any> }>('./pages/**/*.ts', {
  eager: true,
})

export const routes = buildRoutes(pages)
