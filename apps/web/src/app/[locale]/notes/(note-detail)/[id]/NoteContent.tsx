'use client'

import dynamic from 'next/dynamic'

const NoteLexicalRenderer = dynamic(() =>
  import('./NoteLexicalRenderer').then((mod) => mod.NoteLexicalRenderer),
)
const NoteMarkdownRenderer = dynamic(() =>
  import('./NoteMarkdownRenderer').then((mod) => mod.NoteMarkdownRenderer),
)

export function NoteContent({ contentFormat }: { contentFormat?: string }) {
  if (contentFormat === 'lexical') {
    return <NoteLexicalRenderer />
  }
  return <NoteMarkdownRenderer />
}
