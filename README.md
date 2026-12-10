# Tharusha Fernando · Portfolio & booking site

A portfolio site for networking, PC builds, web development, photography and private bartending in Rome.
Built with Vite, React, TypeScript, GSAP ScrollTrigger and Lenis. It builds to plain static files with
relative paths, so the same build works on localhost, GitHub Pages and a custom domain.

It is a Vite multi-page app with two entry points (see `vite.config.ts`):

- `index.html`: the portfolio (`src/main.tsx`).
- `tools.html`: the Free Tools page (`src/tools/main.tsx`), linked from the navbar.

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

Six utilities that run entirely in the browser. No files are uploaded, and nothing needs special server
headers, so they work on GitHub Pages as-is. Each tool is its own lazy-loaded chunk in
`src/tools/workspaces/`, so a library only downloads when someone opens the tool that uses it.

| Tool | Built with |
| --- | --- |
| Image Optimizer & WebP Converter | HTML5 Canvas |
| Photo EXIF Viewer & Stripper | exifr to read; lossless byte-level strip (`stripMetadata.ts`) |
| PDF Merger & Splitter | pdf-lib |
| Wi-Fi & URL QR Code Generator | qrcode |
| Password & SHA-256 Hash Generator | Web Crypto API |
| Event Drink & Ice Calculator | plain TypeScript; the CTA links to `index.html?service=bar#contact` |

To add a tool, create a component in `src/tools/workspaces/` and add an entry to `src/tools/registry.ts`.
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

## Connect a custom domain

1. Create a file `public/CNAME` containing only your domain, for example `tharushafernando.com`, then commit and push.
2. At your domain registrar, add DNS records:
   - Apex domain (`tharushafernando.com`): four `A` records pointing to `185.199.108.153`, `185.199.109.153`,
     `185.199.110.153` and `185.199.111.153`.
   - `www` subdomain: a `CNAME` record pointing to `tom016.github.io`.
3. In **Settings → Pages**, enter the domain under **Custom domain** and tick **Enforce HTTPS** once the
   certificate is ready (this can take up to an hour).

No code changes are needed, because every asset path is relative.

## Notes

- All animation uses transforms and opacity, pauses the hero canvas when it is off screen, and switches to a
  static layout for visitors who set "reduce motion" on their device.
- Every external link opens in a new tab with `rel="noopener noreferrer"`.
- Booking inputs are length-limited, stripped of control characters and URL-encoded before they leave the page.
