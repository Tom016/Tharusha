import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' keeps every asset path relative, so the same build works on
// localhost, a GitHub Pages project URL and a custom domain.
export default defineConfig({
  base: './',
  plugins: [react()],
})
