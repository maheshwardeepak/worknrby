import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('framer-motion') || id.includes('motion-dom') || id.includes('motion-utils')) {
              return 'motion'
            }
            if (id.includes('react-router') || id.includes('@remix-run/router')) {
              return 'router'
            }
            if (id.includes('react-dom') || id.includes('/react/')) {
              return 'react-vendor'
            }
          }
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
})
