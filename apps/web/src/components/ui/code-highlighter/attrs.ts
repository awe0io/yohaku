const stripQuotedAttrs = (attrs: string) =>
  attrs.replaceAll(/\b\w+="[^"]*"/g, ' ')

const hasFlagToken = (attrs: string, flag: string) =>
  new RegExp(`(?:^|\\s)${flag}(?:\\s|$)`).test(stripQuotedAttrs(attrs))

export const parseFilenameFromAttrs = (attrs: string) => {
  // filename=""

  const match = attrs.match(/filename="([^"]+)"/)
  if (match) {
    return match[1]
  }
  return null
}

export const parseShouldCollapsedFromAttrs = (attrs: string) =>
  // collapsed
  hasFlagToken(attrs, 'collapsed') || !hasFlagToken(attrs, 'expand')
export const isRenderInShadowDOM = (attrs: string) =>
  hasFlagToken(attrs, 'shadow')

export const shouldInjectHostStyles = (attrs: string) =>
  hasFlagToken(attrs, 'with-styles')
