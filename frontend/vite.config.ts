import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('framer-motion')) return 'motion';
          if (id.includes('react-markdown') || id.includes('remark-gfm') || id.includes('unified') || id.includes('micromark')) {
            return 'markdown';
          }
          if (id.includes('lucide-react')) return 'icons';
        },
      },
    },
  },
})
