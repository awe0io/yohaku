import 'server-only'

import PKG from '../../package.json'
import { attachFetchHeader } from './request'

export { runWithLang } from './fetch/fetch.server'

/**
 * Attach build-time User-Agent header to outgoing API fetches without calling
 * `headers()`, so static/ISR routes stay cacheable.
 */
export const attachServerFetch = async () => {
  attachFetchHeader(
    'User-Agent',
    `NextJS/v${PKG.dependencies.next} ${PKG.name}/${PKG.version}`,
  )
}
