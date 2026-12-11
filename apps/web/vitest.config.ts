import { resolve } from 'node:path'

import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '~': resolve(import.meta.dirname, 'src'),
      'next/navigation': 'next/navigation.js',
      'next/server': 'next/server.js',
      'next/headers': 'next/headers.js',
    },
  },
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.test.{ts,tsx}'],
    server: {
      deps: {
        inline: ['next-intl'],
      },
    },
  },
})
