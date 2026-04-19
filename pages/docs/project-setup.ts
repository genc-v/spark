import md from '../../assets/md/docs/project-setup.md?raw'
import { parseMarkdown } from '../../utils/markdown'
import type { State } from '../../interfaces'
import type { Emit } from '../../src/index'
import { DocsLayout } from '../../layouts'

export default (state: State, _emit: Emit) =>
  DocsLayout([parseMarkdown(md)], (state as any).route?.pathname ?? '/docs/project-setup')
