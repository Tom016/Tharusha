import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Multi-page app: index.html is the portfolio, tools.html is the Free Tools page.
// Each page gets its own bundle, so the tool libraries (pdf-lib, qrcode, exifr)
// never load on the home page.
// base: './' keeps every asset path relative, so the same build works on
// localhost, a GitHub Pages project URL and a custom domain.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        tools: resolve(import.meta.dirname, 'tools.html'),
      },
    },
  },
})
