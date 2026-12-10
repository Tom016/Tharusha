import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

export type Category = 'image' | 'documents' | 'sharing' | 'security' | 'events'

export const categories: { id: Category | 'all'; label: string }[] = [
  { id: 'all', label: 'All tools' },
  { id: 'image', label: 'Image' },
  { id: 'documents', label: 'Documents' },
  { id: 'sharing', label: 'Sharing' },
  { id: 'security', label: 'Security' },
  { id: 'events', label: 'Events' },
]

export type Tool = {
  id: string
  name: string
  blurb: string
  category: Category
  accent: 'cyan' | 'amber'
  tech: string
  icon: string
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
    accent: 'amber',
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
    category: 'sharing',
    accent: 'amber',
    tech: 'qrcode',
    icon: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2M14 18h2v2M18 18h2v2',
    Workspace: lazy(() => import('./workspaces/QrTool')),
  },
  {
    id: 'password-hash',
    name: 'Password & SHA-256 Hash Generator',
    blurb: 'Generate strong passwords and verify file checksums with your browser’s own crypto engine.',
    category: 'security',
    accent: 'cyan',
    tech: 'Web Crypto API',
    icon: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2',
    Workspace: lazy(() => import('./workspaces/CryptoTool')),
  },
  {
    id: 'drinks',
    name: 'Event Drink & Ice Calculator',
    blurb: 'Plan a private party: how many drinks, bottles and kilos of ice for your guests and hours.',
    category: 'events',
    accent: 'amber',
    tech: 'Bartender’s rules of thumb',
    icon: 'M5 4h14l-6 8v6l3 2H8l3-2v-6zM8 8h8',
    Workspace: lazy(() => import('./workspaces/DrinkCalculator')),
  },
]

export const toolById = (id: string) => tools.find((t) => t.id === id)
