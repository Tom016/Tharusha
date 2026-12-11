import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { SITE_URL } from './site.config.ts'

// Multi-page app: index.html is the portfolio, tools.html is the Free Tools page, legal.html holds the
// privacy notice, terms and refund policy. Each page gets its own bundle, so the tool libraries
// (pdf-lib, qrcode, exifr) never load on the home page.
// base: '/' serves every asset and page (/, /tools.html, /legal.html) from the root of a custom domain,
// which is how Cloudflare Pages hosts the site. The GitHub Pages workflow still builds with BASE_PATH=./
// because that copy lives in a /Tharusha/ subfolder.

const site = SITE_URL.replace(/\/+$/, '')
// Extensionless page URLs: Cloudflare Pages redirects /tools.html to /tools, and GitHub Pages serves both.
const pages = ['', 'tools', 'legal']

/** Fills %SITE_URL% in the HTML pages and writes robots.txt and sitemap.xml for the configured address. */
function siteUrl(): Plugin {
  return {
    name: 'site-url',
    transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE_URL%', site) },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n` })
      const urls = pages.map((p) => `  <url><loc>${site}/${p}</loc></url>`).join('\n')
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      })
    },
  }
}

export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react(), siteUrl()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        tools: resolve(import.meta.dirname, 'tools.html'),
        legal: resolve(import.meta.dirname, 'legal.html'),
        notFound: resolve(import.meta.dirname, '404.html'),
      },
    },
  },
})
