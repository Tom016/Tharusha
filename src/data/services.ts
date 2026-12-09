export type ServiceId = 'network' | 'pc' | 'web' | 'photo' | 'bar'

export interface Service {
  id: ServiceId
  index: string
  name: string
  short: string
  headline: string
  pitch: string
  deliverables: string[]
  proof: string
  accent: 'cyan' | 'amber'
  glyph: string
}

export const services: Service[] = [
  {
    id: 'network',
    index: '01',
    name: 'Home Networking & IT',
    short: 'Networking',
    headline: 'Wi-Fi that reaches every room. A network you can trust.',
    pitch:
      'I design home and small-office networks the way I run my own lab: segmented, documented and secure. Dead zones, slow streams and mystery devices get fixed at the root, not patched.',
    deliverables: [
      'Mesh Wi-Fi survey, placement and tuning',
      'Router and firewall setup with VLANs for guests and smart devices',
      'Network-wide ad and tracker blocking (Pi-hole), VPN access, homelab and NAS configuration',
    ],
    proof: 'Runs a Proxmox homelab with Active Directory, DNS/DHCP, Pi-hole and a reverse proxy.',
    accent: 'cyan',
    glyph: 'mesh',
  },
  {
    id: 'pc',
    index: '02',
    name: 'Custom PC Builds & Hardware',
    short: 'PC Builds',
    headline: 'Built to your workload. Stress-tested before it reaches you.',
    pitch:
      'Gaming rig, editing workstation or quiet home server: I pick every part for what you actually do, build it cleanly, and burn it in until the thermals and stability numbers are right.',
    deliverables: [
      'Component selection to your budget and workload',
      'Clean assembly, cable management and thermal tuning',
      'Stress testing, diagnostics, repairs and upgrades',
    ],
    proof: 'Built and stress-tested a high-availability home server end to end.',
    accent: 'cyan',
    glyph: 'chip',
  },
  {
    id: 'web',
    index: '03',
    name: 'Web Development',
    short: 'Web',
    headline: 'Fast, responsive sites that look the part.',
    pitch:
      'Freelancing since 2022, I take a site from first wireframe to live domain: design, build, hosting and DNS. You get something quick, accessible and easy to keep updated.',
    deliverables: [
      'Portfolio, business and event websites',
      'Responsive builds tested across browsers and devices',
      'Hosting, custom domain and DNS setup',
    ],
    proof: 'Freelance web developer since 2022, from wireframe to deployment.',
    accent: 'cyan',
    glyph: 'code',
  },
  {
    id: 'photo',
    index: '04',
    name: 'Photography',
    short: 'Photography',
    headline: 'Portraits and events, lit with intent.',
    pitch:
      'As Style Creation Photography I shoot portraits, events and commercial work with deliberate lighting, from blue-hour city frames to warm night portraits, and finish every image by hand.',
    deliverables: [
      'Portrait and lifestyle sessions',
      'Event and party coverage',
      'Commercial and product shoots with full post-processing',
    ],
    proof: 'Shooting as Style Creation Photography.',
    accent: 'amber',
    glyph: 'aperture',
  },
  {
    id: 'bar',
    index: '05',
    name: 'Private Bartending',
    short: 'Bartending',
    headline: 'A proper bar at your party. Without the bar tab.',
    pitch:
      'Certified by FCP Barmen Academy, I bring craft cocktails, a clean bar setup and calm hospitality to birthdays, dinners and private events, so you get to enjoy your own party.',
    deliverables: [
      'Cocktail menu built around your event and guests',
      'Bar setup, service and breakdown',
      'Signature drinks and alcohol-free options',
    ],
    proof: 'Professional Bartending Certificate, FCP Barmen Academy (2022).',
    accent: 'amber',
    glyph: 'glass',
  },
]

export const serviceById = (id: string) => services.find((s) => s.id === id)
