'use client'

import dynamic from 'next/dynamic'

const PostLexicalRenderer = dynamic(() =>
  import('./PostLexicalRenderer').then((mod) => mod.PostLexicalRenderer),
)
const PostMarkdownRenderer = dynamic(() =>
  import('./PostMarkdownRenderer').then((mod) => mod.PostMarkdownRenderer),
)

export function PostContent({ contentFormat }: { contentFormat?: string }) {
  if (contentFormat === 'lexical') {
    return <PostLexicalRenderer />
  }
  return <PostMarkdownRenderer />
}
