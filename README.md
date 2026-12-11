# Tharusha Fernando · Portfolio & booking site

A portfolio site for networking, PC builds, web development, photography and private bartending in Rome.
Built with Vite, React, TypeScript, GSAP ScrollTrigger and Lenis. It builds to plain static files with
relative paths, so the same build works on localhost, GitHub Pages and a custom domain.

It is a Vite multi-page app with two entry points (see `vite.config.ts`):

- `index.html`: the portfolio (`src/main.tsx`).
- `tools.html`: the Free Tools page (`src/tools/main.tsx`), linked from the navbar.
- `legal.html`: privacy notice, terms of use and refund policy (`src/legal/`), linked from both footers and the
  PRO checkout. Review it whenever you change hosting, prices or what the site collects.
- `404.html`: shown by GitHub Pages for any missing page.

The site's public address lives in **`site.config.ts`** (one line). It fills the share-preview tags (`og:image`,
`og:url`, canonical) in the HTML and generates `robots.txt` and `sitemap.xml` at build time. Share images are
`public/og/home.jpg` and `public/og/tools.jpg` (1200 × 630, under 300 KB so WhatsApp shows them).
Fonts are bundled from `@fontsource` packages (`src/styles/fonts.css`), so no request goes to Google Fonts.

Both pages share the design tokens in `src/styles/tokens.css`. Tool libraries (pdf-lib, qrcode, exifr) are only
imported from `src/tools/`, so they never load on the home page.

## Run it locally

You need Node.js 20 or newer.

```bash
npm install
npm run dev        # opens http://localhost:5173 with live reload
```

To test the production build:

```bash
npm run build      # outputs to dist/
npm run preview    # serves dist/ at http://localhost:4173
```

## Edit the content

| What | File |
| --- | --- |
| Phone, email, social links | `src/data/profile.ts` |
| The five services (copy, deliverables, order) | `src/data/services.ts` |
| Photography highlights | `src/data/photographyHighlights.ts` |
| Toolkit and certifications | `src/data/credentials.ts` |
| About section text | `src/components/Bento.tsx` |

### Add a photo highlight

1. Export the photo as WebP, about 1600px on the long side, plus a smaller copy at about 800px.
   Save both in `public/images/highlights/` (for example `shot-4.webp` and `shot-4-sm.webp`).
2. Add an entry to `src/data/photographyHighlights.ts` with the two paths, the original pixel width and height,
   a title, a caption, a category and the Instagram post link.

Keep paths without a leading slash (`images/...`, not `/images/...`) so they keep working on GitHub Pages.

## Free Tools page

Free and PRO utilities that run entirely in the browser. No files are uploaded, and nothing needs special server
headers, so they work on any static host (Cloudflare Pages, GitHub Pages) as-is. Each tool is its own lazy-loaded chunk in
`src/tools/workspaces/`, so a library only downloads when someone opens the tool that uses it.

| Tool | Built with |
| --- | --- |
| Image Optimizer & WebP Converter | HTML5 Canvas |
| Photo EXIF Viewer & Stripper | exifr to read; lossless byte-level strip (`stripMetadata.ts`) |
| PDF Merger & Splitter | pdf-lib |
| Wi-Fi & URL QR Code Generator | qrcode |
| Password & SHA-256 Hash Generator | Web Crypto API |
| Dev & Sysadmin Quick Workbench | JSON, Base64/URL, JWT decode, SHA-256 + UUID v4 via Web Crypto API |
| Party Drink, Ice & Glassware Calculator | plain TypeScript (vibe + season rules); CTA links to `index.html#services` |
| Event Invite Link & RSVP Card Maker | lz-string link (`#invite=`), `.ics` builder, WhatsApp/mailto RSVP; printable QR card PNG + offline HTML is a PRO export |
| Subnet, CIDR & Local IP Planner | plain TypeScript (`subnet.ts`) |
| Social Media Aspect Ratio & Frame Studio | HTML5 Canvas |
| Social Safe-Zone & Aspect Ratio Framer | Canvas; single PNG free, all-format .zip is a PRO export (jszip) |
| PC Wattage & Bottleneck Estimator | plain TypeScript; CTA links to `index.html#services` |
| Quick Freelance Quote & Invoice PDF Generator | pdf-lib |
| **PRO** Cocktail & Event Bar Costing Calculator | pdf-lib (PDF) + CSV |
| **PRO** Home Network & Homelab Audit Report Builder | pdf-lib (PDF) |
| **PRO** Batch Event Photo Watermark & Web Optimizer | Canvas + jszip |
| **PRO** Client Photo Proofing & Selection Sheet | self-contained HTML gallery + pdf-lib contact sheet |
| **PRO** HD Background Remover & Product Studio | transformers.js (Apache-2.0) + BiRefNet-lite (MIT) |

The background remover downloads its AI model (`onnx-community/BiRefNet_lite-ONNX`, fp32, about 224 MB) from
Hugging Face the first time someone uses it; the browser caches it afterwards. To avoid GPU/memory crashes on
high-res photos it runs on the CPU only (ONNX WebAssembly, `numThreads = 2`; threads only apply when the page is
cross-origin isolated, so on GitHub Pages it runs on one thread). The model only ever sees a copy downscaled to
1280 px; the mask is upscaled with a slight feather for the HD export (max 4096 px). Uploads over 15 MB are
compressed in the browser first (JPG/PNG/WebP only). The model is loaded once per page and its tensors, canvases
and blob URLs are released after each run. Photos never leave the device. The ONNX runtime `.wasm` (~27 MB) is
emitted into `dist/assets` but is only fetched when the remover runs.

### Event invites (`tools.html#invite=…`)

The invite maker (`src/tools/workspaces/InviteMaker.tsx`) packs the event into the link itself, so there is no
database and nothing to host: `tools.html#invite=<lz-string JSON>[.<photo as base64url>]`. The optional background
photo is shrunk to about 9 KB on the host's device and appended raw, because lz-string would inflate image bytes.
When `tools.html` opens with `#invite=` in the hash, `src/tools/main.tsx` renders the full-screen guest view
(`src/tools/invite/GuestApp.tsx`) instead of the tool grid. Everything read from a link is validated and clamped
in `decodeInvite()` (`src/tools/invite/model.ts`). RSVPs open WhatsApp (`wa.me`) or a `mailto:` draft addressed to
the host; nothing is stored. The PRO pack's QR code uses the photo-free link so it stays scannable on paper.

To add a tool, create a component in `src/tools/workspaces/` and add an entry to `src/tools/registry.ts`
(`pro: true` marks it PRO; wrap its download in `<ProExportButton>`).

### PRO unlocks (Creem license keys)

PRO tools are free to use and preview; only the final export opens the **Unlock Pro Export** modal. Two
Creem products are supported, and the tier is detected from the key's product id:

- **One-Time Pass** (€5): one Pro export, then the pass is marked `consumed` and spent.
- **Lifetime Pro** (€24): unlimited exports, remembered in `localStorage`, silently re-validated every 24 hours.

Settings live in `src/data/proConfig.ts`; the logic is in `src/utils/licenseManager.ts`.

**Test mode** (`testMode: true`, the default) needs no account or network:
`CREEM-TEST-ONCE-2026` unlocks a single export, `CREEM-TEST-PRO-2026` unlocks everything and survives reloads.
Use the navbar pill → *Deactivate on this device* to reset.

**Going live**

1. In Creem, create the two products with license keys enabled. Copy their product ids and checkout links into
   `proConfig.ts`.
2. Creem's license API requires your **secret** API key, which must never be in this static site. Deploy
   `serverless/creem-license-proxy.js` as a Cloudflare Worker (instructions at the top of the file) and set
   `licenseApiBase` to its URL.
3. Set `testMode: false`, commit and push.
4. In Creem, set the One-Time product's activation limit to **1**. The site already uses
   `oneTimeSpendMode: 'keep-activation'`, so a spent One-Time key can't be activated again elsewhere.

Note: on a static site the gate runs in the visitor's browser, so a determined user could bypass it. It keeps
honest buyers honest; it isn't DRM. For a pass that can't be reused on a second browser, set the One-Time
product's activation limit to 1 in Creem and `oneTimeSpendMode: 'keep-activation'` (Creem's deactivate frees
the slot, which would allow the same key to be activated again).
Link straight to a tool with its id, for example `tools.html#qr`.

## Booking flow

Visitors pick one or more services, add their name, an optional date and details, then send a pre-filled
message by WhatsApp (`wa.me`) or email (`mailto:`). Nothing is sent to a server. To add a form service later
(Web3Forms or Formspree), add a third button in `src/components/Booking.tsx` that posts the same `message`.

Other pages can link to the booking section with a service preselected: `index.html?service=bar#contact`
(service ids are in `src/data/services.ts`).

## Publish on GitHub Pages

1. Create an empty repository on GitHub, for example `Tharusha` under `Tom016`.
2. Push this folder:

   ```bash
   git remote add origin https://github.com/Tom016/Tharusha.git
   git push -u origin main
   ```

3. On GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**. The workflow in
   `.github/workflows/deploy.yml` builds and publishes the site on every push to `main`.
4. The site appears at `https://tom016.github.io/Tharusha/`.

## Deploy on Cloudflare Pages (custom domain)

The build uses `base: '/'`, so every asset and page resolves from the root of the domain: `/`, `/tools`
(Cloudflare redirects `/tools.html` there), `/legal`, and `404.html` for missing paths.

1. Set `SITE_URL` in `site.config.ts` to the new address (for example `https://tharushafernando.com`, no trailing
   slash). Commit and push. This fills `og:url`, `og:image`, canonical links, `robots.txt` and `sitemap.xml`.
2. In the Cloudflare dashboard: **Workers & Pages → Create → Pages → Connect to Git**, pick `Tom016/Tharusha`, then:
   - Framework preset: **Vite** (or None)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Production branch: `main`
   Node 22 is picked up from `.node-version`.
3. In the new Pages project, open **Custom domains → Set up a custom domain** and add the apex domain and `www`.
   If the domain's DNS is on Cloudflare the records are created for you; otherwise add the `CNAME` it shows.
4. Add the domain (with and without `www`) to `ALLOWED_ORIGINS` in the Creem license Worker, or PRO key checks
   will be refused.
5. Paste the homepage and `/tools` into a link previewer (for example the LinkedIn Post Inspector) to refresh
   cached previews.

`public/_headers` sets long-lived caching for the hashed files in `/assets/` and a few safe security headers on
Cloudflare. GitHub Pages ignores it.

The GitHub Pages workflow keeps deploying to `https://tom016.github.io/Tharusha/` until you turn it off: it builds
with `BASE_PATH=./` because that copy lives in a subfolder. Once the domain is live, either disable the workflow or
leave it as a mirror.

## Notes

- All animation uses transforms and opacity, pauses the hero canvas when it is off screen, and switches to a
  static layout for visitors who set "reduce motion" on their device.
- Every external link opens in a new tab with `rel="noopener noreferrer"`.
- Booking inputs are length-limited, stripped of control characters and URL-encoded before they leave the page.
