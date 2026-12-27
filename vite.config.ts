import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    watch: {
      ignored: ['**/release/**'],
    },
    proxy: {
      '/api/opgg': {
        target: 'https://lol-api-champion.op.gg',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/opgg/, ''),
      },
    },
  },
})
