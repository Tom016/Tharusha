import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

export type Category = 'image' | 'documents' | 'tech' | 'events'

export type Filter = Category | 'all' | 'pro'

export const categories: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Image' },
  { id: 'documents', label: 'Documents' },
  { id: 'tech', label: 'Tech & PC' },
  { id: 'events', label: 'Events' },
  { id: 'pro', label: 'PRO' },
]

export type Tool = {
  id: string
  name: string
  blurb: string
  category: Category
  accent: 'cyan' | 'amber'
  tech: string
  icon: string
  /** Pro tools can be previewed freely; only their export is gated. */
  pro?: boolean
  /** Free tool with one extra Pro export (listed under the PRO filter too). */
  proExport?: boolean
  // Each workspace is its own chunk, so a library like pdf-lib only
  // downloads when someone opens the tool that needs it.
  Workspace: LazyExoticComponent<ComponentType>
}

export const tools: Tool[] = [
  {
    id: 'image-optimizer',
    name: 'Image Optimizer & WebP Converter',
    blurb: 'Resize, tune quality and convert JPG, PNG or WebP. See the bytes you save before you download.',
    category: 'image',
    accent: 'cyan',
    tech: 'HTML5 Canvas',
    icon: 'M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9.5a1 1 0 1 0 0-.01',
    Workspace: lazy(() => import('./workspaces/ImageOptimizer')),
  },
  {
    id: 'exif',
    name: 'Photo EXIF Viewer & Stripper',
    blurb: 'Inspect camera, lens and GPS metadata, then save a clean copy with every tag removed.',
    category: 'image',
    accent: 'cyan',
    tech: 'exifr · lossless strip',
    icon: 'M3 8h4l2-3h6l2 3h4v11H3zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7',
    Workspace: lazy(() => import('./workspaces/ExifTool')),
  },
  {
    id: 'pdf',
    name: 'PDF Merger & Splitter',
    blurb: 'Combine several PDFs into one, or pull out exact page ranges. Nothing is uploaded.',
    category: 'documents',
    accent: 'cyan',
    tech: 'pdf-lib',
    icon: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
    Workspace: lazy(() => import('./workspaces/PdfTool')),
  },
  {
    id: 'qr',
    name: 'Wi-Fi & URL QR Code Generator',
    blurb: 'Make crisp PNG or SVG QR codes for links, text, or instant Wi-Fi login for guests.',
    category: 'tech',
    accent: 'cyan',
    tech: 'qrcode',
    icon: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2M14 18h2v2M18 18h2v2',
    Workspace: lazy(() => import('./workspaces/QrTool')),
  },
  {
    id: 'dev-workbench',
    name: 'Dev & Sysadmin Quick Workbench',
    blurb: 'JSON pretty-print and validator, Base64 and URL encoding, a JWT inspector, SHA-256 hashes and UUID v4s in one card.',
    category: 'tech',
    accent: 'cyan',
    tech: 'Web Crypto API · 100% local',
    icon: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
    Workspace: lazy(() => import('./workspaces/DevWorkbench')),
  },
  {
    id: 'password-hash',
    name: 'Password & SHA-256 Hash Generator',
    blurb: 'Generate strong passwords and verify file checksums with your browser’s own crypto engine.',
    category: 'tech',
    accent: 'cyan',
    tech: 'Web Crypto API',
    icon: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2',
    Workspace: lazy(() => import('./workspaces/CryptoTool')),
  },
  {
    id: 'invite-maker',
    name: 'Event Invite Link & RSVP Card Maker',
    blurb: 'Design a glassy invitation, share it as one link, and collect RSVPs straight to your WhatsApp or inbox. Live countdown, maps and calendar built in.',
    category: 'events',
    accent: 'cyan',
    tech: 'lz-string link · no server · PRO print pack',
    icon: 'M4 7h16v12H4zM4 7l8 6 8-6M9 3h6M12 3v4',
    proExport: true,
    Workspace: lazy(() => import('./workspaces/InviteMaker')),
  },
  {
    id: 'drinks',
    name: 'Party Drink, Ice & Glassware Calculator',
    blurb: 'Guests, hours, vibe and season in; an exact shopping list of spirits, mixers, wine, ice, garnishes and glassware out.',
    category: 'events',
    accent: 'cyan',
    tech: 'Bartender’s rules of thumb',
    icon: 'M5 4h14l-6 8v6l3 2H8l3-2v-6zM8 8h8',
    Workspace: lazy(() => import('./workspaces/DrinkCalculator')),
  },
  {
    id: 'subnet',
    name: 'Subnet, CIDR & Local IP Planner',
    blurb: 'Masks, network and broadcast addresses, usable host ranges and a ready-made LAN plan for homelabs and small offices.',
    category: 'tech',
    accent: 'cyan',
    tech: 'IPv4 maths',
    icon: 'M12 3v4M12 17v4M5 12H3M21 12h-2M7 7h10v10H7zM10 10h4v4h-4z',
    Workspace: lazy(() => import('./workspaces/SubnetPlanner')),
  },
  {
    id: 'frame',
    name: 'Social Media Aspect Ratio & Frame Studio',
    blurb: 'Fit any photo to Instagram 4:5, 1:1 or 9:16 with blurred-photo or solid padding, then export in high resolution.',
    category: 'image',
    accent: 'cyan',
    tech: 'HTML5 Canvas',
    icon: 'M4 4h16v16H4zM8 7h8v10H8z',
    Workspace: lazy(() => import('./workspaces/FrameStudio')),
  },
  {
    id: 'safe-zone',
    name: 'Social Safe-Zone & Aspect Ratio Framer',
    blurb: 'See exactly how a photo crops on Instagram feed and Stories, TikTok and LinkedIn, with the app’s UI safe-zones overlaid.',
    category: 'image',
    accent: 'cyan',
    tech: 'Canvas · PNG free · PRO .zip pack',
    icon: 'M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4M8 8h8v8H8z',
    proExport: true,
    Workspace: lazy(() => import('./workspaces/SafeZoneFramer')),
  },
  {
    id: 'pc-power',
    name: 'PC Wattage & Bottleneck Estimator',
    blurb: 'Pick CPU, GPU, RAM, drives and cooling to get real system draw, the right PSU size and bottleneck warnings per resolution.',
    category: 'tech',
    accent: 'cyan',
    tech: 'Spec tables + transient headroom',
    icon: 'M13 2 4 14h7l-1 8 9-12h-7z',
    Workspace: lazy(() => import('./workspaces/PcPower')),
  },
  {
    id: 'invoice',
    name: 'Quick Freelance Quote & Invoice PDF Generator',
    blurb: 'Your details, the client, line items and tax in; a crisp, minimalist PDF invoice or quote out. Nothing uploaded.',
    category: 'documents',
    accent: 'cyan',
    tech: 'pdf-lib',
    icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',
    Workspace: lazy(() => import('./workspaces/InvoiceGenerator')),
  },
  {
    id: 'bar-costing',
    name: 'Cocktail & Event Bar Costing Calculator',
    blurb: 'Bottle prices, volumes and pours in; per-drink cost, menu prices, margins and a PDF/CSV shopping list out.',
    category: 'events',
    accent: 'amber',
    tech: 'PDF + CSV export',
    icon: 'M4 4h16M6 4l1.5 15a1.5 1.5 0 0 0 1.5 1.3h6a1.5 1.5 0 0 0 1.5-1.3L18 4M9 10h6M12 13v4',
    pro: true,
    Workspace: lazy(() => import('./workspaces/BarCosting')),
  },
  {
    id: 'network-audit',
    name: 'Home Network & Homelab Audit Report Builder',
    blurb: 'Document routers, VLANs and devices, score a security checklist, and export a client-ready PDF report.',
    category: 'tech',
    accent: 'amber',
    tech: 'PDF report',
    icon: 'M3 5h18v6H3zM3 13h18v6H3zM7 8h.01M7 16h.01M11 8h6M11 16h6',
    pro: true,
    Workspace: lazy(() => import('./workspaces/NetworkAudit')),
  },
  {
    id: 'watermark',
    name: 'Batch Event Photo Watermark & Web Optimizer',
    blurb: 'Drop a whole shoot, stamp a corner watermark, convert to WebP or JPG and download everything as one .zip.',
    category: 'image',
    accent: 'amber',
    tech: 'Canvas + jszip',
    icon: 'M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M14 8h4M16 6v4',
    pro: true,
    Workspace: lazy(() => import('./workspaces/BatchWatermark')),
  },
  {
    id: 'proofing',
    name: 'Client Photo Proofing & Selection Sheet',
    blurb: 'Turn a shoot into a single offline HTML gallery where clients star their favourites and copy the list, or a printable contact sheet.',
    category: 'image',
    accent: 'amber',
    tech: 'Self-contained HTML + PDF',
    icon: 'M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM17 14l1.2 2.5 2.8.4-2 2 .5 2.8-2.5-1.3-2.5 1.3.5-2.8-2-2 2.8-.4z',
    pro: true,
    Workspace: lazy(() => import('./workspaces/PhotoProofing')),
  },
  {
    id: 'bg-remover',
    name: 'HD Background Remover & Product Studio',
    blurb: 'AI cutouts in your browser. Preview on transparent, white or dark studio backdrops with a soft shadow, then export full-res PNG.',
    category: 'image',
    accent: 'amber',
    tech: 'On-device AI',
    icon: 'M12 3a9 9 0 1 0 0 18M12 3v18M12 3a9 9 0 0 1 0 18M16 8h.01M18 12h.01M16 16h.01',
    pro: true,
    Workspace: lazy(() => import('./workspaces/BackgroundRemover')),
  },
]

export const toolById = (id: string) => tools.find((t) => t.id === id)
