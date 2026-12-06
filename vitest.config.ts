import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

// Config própria para os testes: não carrega o plugin PWA nem o Tailwind do vite.config.ts.
export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
