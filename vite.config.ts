/// <reference types="vitest/config" />
import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  // Dev NOVA server: `PORT=8788 node --env-file=.env server/assist.mjs` (8787 is taken by caveman-proxy here).
  server: { proxy: { '/api': 'http://localhost:8788' } },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
})
