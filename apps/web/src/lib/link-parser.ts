import { getWebUrl } from '~/atoms'

import { isClientSide } from './env'

export const getTweetId = (url: URL) =>
  url.pathname.replace(/\/+$/, '').split('/').pop()!

const isDomain = (hostname: string, domain: string) =>
  hostname === domain || hostname.endsWith(`.${domain}`)

const GITHUB_HOST = 'github.com'
const ARXIV_HOST = 'arxiv.org'
export const isXiaoHongShuUrl = (url: URL) =>
  isDomain(url.hostname, 'xiaohongshu.com')
export const isYoutubeUrl = (url: URL) =>
  url.hostname === 'www.youtube.com' && url.pathname.startsWith('/watch')

export const isGistUrl = (url: URL) => url.hostname === 'gist.github.com'
export const isGithubFilePreviewUrl = (url: URL) => {
  // https://github.com/Innei/sprightly/blob/14234594f44956e6f56f1f92952ce82db37ef4df/src/socket/handler.ts
  const [_, , , type] = url.pathname.split('/')
  return url.hostname === GITHUB_HOST && type === 'blob'
}

export const isTweetUrl = (url: URL) =>
  isTwitterUrl(url) && /^\/[^/]+\/status\/\d+\/?$/.test(url.pathname)
export const isGithubUrl = (url: URL) => url.hostname === GITHUB_HOST

export const isTwitterUrl = (url: URL) =>
  url.hostname === 'twitter.com' || url.hostname === 'x.com'

export const isTelegramUrl = (url: URL) => url.hostname === 't.me'

export const isCodesandboxUrl = (url: URL) =>
  // https://codesandbox.io/s/framer-motion-layoutroot-prop-forked-p39g96
  url.hostname === 'codesandbox.io' && url.pathname.split('/').length === 3

export const isBilibiliUrl = (url: URL) =>
  isDomain(url.hostname, 'bilibili.com')

export const isBilibiliVideoUrl = (url: URL) =>
  isBilibiliUrl(url) && url.pathname.startsWith('/video/BV')
export const isSelfThinkingUrl = (url: URL) => {
  if (!isClientSide) return false

  const webUrl = getWebUrl()
  const webHost = webUrl ? new URL(webUrl).hostname : ''

  return (
    (url.hostname === location.hostname || webHost === url.hostname) &&
    // /thinking/66166aa7f7410b48581cb36f
    url.pathname.startsWith('/thinking/')
  )
}

export const isZhihuUrl = (url: URL) => url.hostname === 'www.zhihu.com'
export const isWikipediaUrl = (url: URL) =>
  isDomain(url.hostname, 'wikipedia.org')

export const isTMDBUrl = (url: URL) => isDomain(url.hostname, 'themoviedb.org')
export const isFigmaUrl = (url: URL) => isDomain(url.hostname, 'figma.com')

export const isNpmUrl = (url: URL) => isDomain(url.hostname, 'npmjs.com')

export const isMozillaUrl = (url: URL) => isDomain(url.hostname, 'mozilla.org')
export const parseGithubGistUrl = (url: URL) => {
  const [_, owner, id] = url.pathname.split('/')
  return {
    owner,
    id,
  }
}

export const parseGithubTypedUrl = (url: URL) => {
  // https://github.com/Innei/sprightly/blob/14234594f44956e6f56f1f92952ce82db37ef4df/src/socket/handler.ts
  // https://github.com/mx-space/core/commit/e1b4d881cf18e1cb66294d2620eada35937d9a12
  const split = url.pathname.split('/')
  const [_, owner, repo, type, id] = split

  const afterTypeString = split.slice(4).join('/')
  return {
    owner,
    repo,
    type,
    id,
    afterTypeString,
  }
}
export const parseBilibiliVideoUrl = (url: URL) => {
  // https://www.bilibili.com/video/BV1tj42197hU
  const [_, type, id] = url.pathname.split('/')
  return {
    type,
    id,
  }
}
