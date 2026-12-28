import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react-dom') || id.includes('/react/') || id.includes('\\react\\')) {
              return 'vendor-react'
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons'
            }
          }
          if (id.includes('/src/data/champions') || id.includes('\\src\\data\\champions')) {
            return 'data-champions'
          }
          return undefined
        },
      },
    },
  },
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
