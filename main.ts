import { createRouter, buildRoutes } from './src/router'
import type { PageView } from './src/router'
import { initialState, reducers } from './state'
import { NotFound } from './layouts'
import { connectVars } from './utils/var'

const pages = import.meta.glob<{ default: PageView<any> }>('./pages/**/*.ts', { eager: true })
const routes = buildRoutes(pages)

const router = createRouter({
  state: { ...initialState },
  reducers,
  routes,
  notFound: NotFound,
})

connectVars(router.scheduleRender)
router.mount(document.getElementById('app')!)
