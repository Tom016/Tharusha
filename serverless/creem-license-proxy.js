/**
 * Creem license proxy: a Cloudflare Worker (free tier is plenty).
 *
 * Why: Creem's /v1/licenses/{activate,validate,deactivate} endpoints need your secret API key in the
 * `x-api-key` header. A static site can't hold a secret, so tools.html calls this Worker instead,
 * and the Worker adds the key server-side. Nothing in this folder is bundled into the site.
 *
 * Setup:
 *   npm create cloudflare@latest creem-license -- --type hello-world   (then replace src/index.js with this file)
 *   npx wrangler secret put CREEM_API_KEY          # from Creem dashboard → Developers → API keys
 *   npx wrangler deploy
 * Vars (wrangler.toml [vars]):
 *   CREEM_API_BASE  = "https://test-api.creem.io"  (test) or "https://api.creem.io" (live)
 *   ALLOWED_ORIGINS = "https://tom016.github.io,http://localhost:5173,http://localhost:4173"
 *   When the custom domain is live, add it here too, with and without www (for example
 *   "https://tharushafernando.com,https://www.tharushafernando.com,..."). Origins have no trailing slash.
 * Then set proConfig.licenseApiBase to the Worker URL.
 */
const PATHS = new Set(['/v1/licenses/activate', '/v1/licenses/validate', '/v1/licenses/deactivate'])
const FIELDS = { activate: ['key', 'instance_name'], validate: ['key', 'instance_id'], deactivate: ['key', 'instance_id'] }

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || ''
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
    const cors = {
      'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0] || 'null',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

    const url = new URL(request.url)
    if (request.method !== 'POST' || !PATHS.has(url.pathname)) return new Response('Not found', { status: 404, headers: cors })
    if (!allowed.includes(origin)) return new Response('Forbidden', { status: 403, headers: cors })

    let body
    try {
      body = await request.json()
    } catch {
      return new Response('Bad JSON', { status: 400, headers: cors })
    }
    // Forward only the fields Creem expects, as short strings.
    const action = url.pathname.split('/').pop()
    const clean = {}
    for (const f of FIELDS[action]) {
      if (typeof body[f] !== 'string' || body[f].length > 200) return new Response(`Missing ${f}`, { status: 400, headers: cors })
      clean[f] = body[f]
    }

    const res = await fetch(`${env.CREEM_API_BASE || 'https://test-api.creem.io'}${url.pathname}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': env.CREEM_API_KEY },
      body: JSON.stringify(clean),
    })
    // Pass through only what the browser needs.
    let out = {}
    try {
      const j = await res.json()
      const inst = Array.isArray(j.instance) ? j.instance : j.instance ? [j.instance] : []
      out = { product_id: j.product_id, status: j.status, instance: inst.map((i) => ({ id: i.id, status: i.status })) }
    } catch {
      /* empty body */
    }
    return new Response(JSON.stringify(out), { status: res.status, headers: { ...cors, 'Content-Type': 'application/json' } })
  },
}
