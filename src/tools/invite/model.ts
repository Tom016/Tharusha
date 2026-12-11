import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'

/*
 * Event invite data model, link codec and helpers shared by the host studio, the guest view,
 * the printable card and the offline HTML file.
 *
 * Link format: tools.html#invite=<lz-string JSON>[.<photo bytes as base64url>]
 * The photo is appended raw because lz-string inflates already-compressed image bytes by ~30%.
 * Everything in a link is untrusted input, so decodeInvite() validates and clamps every field.
 */

export const THEME_IDS = ['obsidian', 'midnight', 'golden', 'editorial'] as const
export type ThemeId = (typeof THEME_IDS)[number]
export const BACKDROP_IDS = ['theme', 'aurora', 'ember', 'lagoon', 'noir', 'photo'] as const
export type BackdropId = (typeof BACKDROP_IDS)[number]
export type ContactKind = 'whatsapp' | 'email'
export type RsvpStatus = 'going' | 'maybe' | 'no'

export type Invite = {
  title: string
  host: string
  /** Start and end as epoch milliseconds. */
  start: number
  end: number | null
  /** IANA zone the times were entered in, e.g. Europe/Rome. */
  tz: string
  venue: string
  address: string
  dress: string
  theme: ThemeId
  backdrop: BackdropId
  /** data: URL of the compressed background photo (backdrop 'photo' only). */
  photo: string
  contact: { kind: ContactKind; value: string }
}

/** A gradient that both CSS and canvas can draw: base colour, a diagonal wash and two soft glows. */
export type Paint = { base: string; stops: [string, string, string]; glows: [string, string] }

export type Theme = {
  id: ThemeId
  name: string
  blurb: string
  paint: Paint
  card: string
  cardLine: string
  text: string
  muted: string
  accent: string
  onAccent: string
  field: string
  /** Overlay laid on a photo backdrop so text stays readable. */
  scrim: string
  serif: boolean
  light: boolean
}

export const THEMES: Record<ThemeId, Theme> = {
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Glass',
    blurb: 'Black glass, cool cyan light',
    paint: { base: '#060609', stops: ['#0b0d14', '#07070b', '#101421'], glows: ['rgba(79,209,255,0.38)', 'rgba(140,110,255,0.30)'] },
    card: 'rgba(255,255,255,0.07)',
    cardLine: 'rgba(255,255,255,0.14)',
    text: '#f5f5f7',
    muted: 'rgba(245,245,247,0.64)',
    accent: '#4fd1ff',
    onAccent: '#03131b',
    field: 'rgba(0,0,0,0.32)',
    scrim: 'linear-gradient(180deg, rgba(4,4,8,0.55), rgba(4,4,8,0.82))',
    serif: false,
    light: false,
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Cocktail',
    blurb: 'Velvet navy, neon cherry',
    paint: { base: '#0a0820', stops: ['#150b35', '#090a24', '#2a0d33'], glows: ['rgba(255,79,154,0.42)', 'rgba(64,224,208,0.26)'] },
    card: 'rgba(255,255,255,0.08)',
    cardLine: 'rgba(255,200,230,0.18)',
    text: '#fff5fb',
    muted: 'rgba(255,240,250,0.66)',
    accent: '#ff6fb5',
    onAccent: '#2a0517',
    field: 'rgba(10,4,30,0.4)',
    scrim: 'linear-gradient(180deg, rgba(14,6,40,0.5), rgba(10,6,30,0.85))',
    serif: false,
    light: false,
  },
  golden: {
    id: 'golden',
    name: 'Golden Sunset',
    blurb: 'Amber hour on a Roman terrace',
    paint: { base: '#2b1206', stops: ['#3a1407', '#b4501d', '#f2b45f'], glows: ['rgba(255,214,120,0.55)', 'rgba(255,96,64,0.40)'] },
    card: 'rgba(40,14,4,0.30)',
    cardLine: 'rgba(255,230,190,0.26)',
    text: '#fff8ef',
    muted: 'rgba(255,244,228,0.76)',
    accent: '#ffd27a',
    onAccent: '#2b1406',
    field: 'rgba(40,14,4,0.34)',
    scrim: 'linear-gradient(180deg, rgba(60,20,4,0.35), rgba(40,12,2,0.78))',
    serif: false,
    light: false,
  },
  editorial: {
    id: 'editorial',
    name: 'Minimalist Editorial',
    blurb: 'Warm paper, black ink, serif type',
    paint: { base: '#efe9de', stops: ['#f6f2ea', '#ece5d8', '#e2d8c6'], glows: ['rgba(255,255,255,0.85)', 'rgba(205,186,150,0.45)'] },
    card: 'rgba(255,255,255,0.58)',
    cardLine: 'rgba(20,20,20,0.12)',
    text: '#151413',
    muted: 'rgba(21,20,19,0.62)',
    accent: '#151413',
    onAccent: '#f6f2ea',
    field: 'rgba(255,255,255,0.7)',
    scrim: 'linear-gradient(180deg, rgba(246,242,234,0.55), rgba(246,242,234,0.86))',
    serif: true,
    light: true,
  },
}

export const BACKDROPS: Record<Exclude<BackdropId, 'theme' | 'photo'>, { name: string; paint: Paint }> = {
  aurora: { name: 'Aurora', paint: { base: '#04121a', stops: ['#062a2e', '#071320', '#1a0f38'], glows: ['rgba(64,255,190,0.40)', 'rgba(120,100,255,0.40)'] } },
  ember: { name: 'Ember', paint: { base: '#1a0604', stops: ['#2e0906', '#5a1408', '#1a0604'], glows: ['rgba(255,90,40,0.50)', 'rgba(255,190,70,0.32)'] } },
  lagoon: { name: 'Lagoon', paint: { base: '#031622', stops: ['#03253a', '#06405a', '#021420'], glows: ['rgba(40,200,255,0.42)', 'rgba(30,255,200,0.26)'] } },
  noir: { name: 'Noir', paint: { base: '#0b0b0b', stops: ['#161616', '#0b0b0b', '#202020'], glows: ['rgba(255,255,255,0.14)', 'rgba(255,255,255,0.06)'] } },
}

/** The paint for an invite's backdrop (null when it shows a photo). */
export function paintFor(inv: Pick<Invite, 'theme' | 'backdrop' | 'photo'>): Paint | null {
  if (inv.backdrop === 'photo' && inv.photo) return null
  if (inv.backdrop === 'theme' || inv.backdrop === 'photo') return THEMES[inv.theme].paint
  return BACKDROPS[inv.backdrop].paint
}

export function paintCss(p: Paint) {
  return [
    `radial-gradient(60% 50% at 18% 12%, ${p.glows[0]}, transparent 70%)`,
    `radial-gradient(55% 50% at 86% 88%, ${p.glows[1]}, transparent 70%)`,
    `linear-gradient(160deg, ${p.stops[0]} 0%, ${p.stops[1]} 55%, ${p.stops[2]} 100%)`,
    p.base,
  ].join(', ')
}

/** CSS custom properties for a theme; used inline by React and in the offline HTML. */
export function themeVars(t: Theme): Record<string, string> {
  return {
    '--inv-card': t.card,
    '--inv-line': t.cardLine,
    '--inv-text': t.text,
    '--inv-muted': t.muted,
    '--inv-accent': t.accent,
    '--inv-on-accent': t.onAccent,
    '--inv-field': t.field,
    '--inv-scrim': t.scrim,
    '--inv-title-font': t.serif ? "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif" : "var(--font-display, 'Inter Tight', system-ui, sans-serif)",
  }
}

/* ------------------------------------------------------------------ link codec */

const CAP = { title: 90, host: 60, venue: 80, address: 160, dress: 40, contact: 80 }
/** Largest photo we accept from a link (base64url chars, about 30 KB of image). */
const MAX_PHOTO_CHARS = 40000

const PHOTO_MIME = { w: 'image/webp', j: 'image/jpeg' } as const

type Wire = {
  v: 1
  t: string
  h?: string
  s: number
  e?: number
  z: string
  n?: string
  a?: string
  d?: string
  m: ThemeId
  b: BackdropId
  k: 'w' | 'e'
  c: string
  p?: 'w' | 'j'
}

const toB64Url = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64Url = (s: string) => {
  const b = s.replace(/-/g, '+').replace(/_/g, '/')
  return b + '='.repeat((4 - (b.length % 4)) % 4)
}

export function encodeInvite(inv: Invite, { withPhoto = true } = {}): string {
  const photo = withPhoto && inv.backdrop === 'photo' ? splitPhoto(inv.photo) : null
  const w: Wire = {
    v: 1,
    t: inv.title,
    s: Math.round(inv.start / 60000),
    z: inv.tz,
    m: inv.theme,
    // A link without its photo falls back to the theme gradient.
    b: inv.backdrop === 'photo' && !photo ? 'theme' : inv.backdrop,
    k: inv.contact.kind === 'email' ? 'e' : 'w',
    c: inv.contact.value,
  }
  if (inv.host) w.h = inv.host
  if (inv.end) w.e = Math.round(inv.end / 60000)
  if (inv.venue) w.n = inv.venue
  if (inv.address) w.a = inv.address
  if (inv.dress) w.d = inv.dress
  if (photo) w.p = photo.kind
  const body = compressToEncodedURIComponent(JSON.stringify(w))
  return photo ? `${body}.${photo.data}` : body
}

function splitPhoto(dataUrl: string): { kind: 'w' | 'j'; data: string } | null {
  const m = /^data:image\/(webp|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl)
  if (!m) return null
  return { kind: m[1] === 'webp' ? 'w' : 'j', data: toB64Url(m[2]) }
}

export function inviteLink(inv: Invite, opts?: { withPhoto?: boolean }) {
  return `${window.location.origin}${window.location.pathname}#invite=${encodeInvite(inv, opts)}`
}

const str = (v: unknown, cap: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, cap) : ''

export const validTz = (tz: unknown): tz is string => {
  if (typeof tz !== 'string' || tz.length > 64) return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

export const phoneDigits = (s: string) => s.replace(/^\s*(\+|00)/, '').replace(/\D/g, '')
export const validPhone = (s: string) => /^\d{7,15}$/.test(phoneDigits(s))
export const validEmail = (s: string) => /^[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[a-z]{2,}$/i.test(s.trim())

/** Reads the invite from a location hash. Returns null for anything malformed. */
export function decodeInvite(hash: string): Invite | null {
  try {
    let raw = hash.replace(/^#?invite=/, '')
    if (raw.includes('%')) raw = decodeURIComponent(raw)
    const dot = raw.indexOf('.')
    const body = dot === -1 ? raw : raw.slice(0, dot)
    const photoPart = dot === -1 ? '' : raw.slice(dot + 1)
    const json = decompressFromEncodedURIComponent(body)
    if (!json) return null
    const w = JSON.parse(json) as Partial<Wire>
    if (!w || typeof w !== 'object' || w.v !== 1) return null

    const title = str(w.t, CAP.title)
    const start = Number(w.s) * 60000
    if (!title || !Number.isFinite(start) || start <= 0) return null
    let end = w.e != null ? Number(w.e) * 60000 : null
    if (end != null && (!Number.isFinite(end) || end <= start || end - start > 7 * 864e5)) end = null

    const kind: ContactKind = w.k === 'e' ? 'email' : 'whatsapp'
    const value = str(w.c, CAP.contact)
    const contactOk = kind === 'email' ? validEmail(value) : validPhone(value)

    let photo = ''
    if (w.p && (w.p === 'w' || w.p === 'j') && photoPart && photoPart.length <= MAX_PHOTO_CHARS && /^[A-Za-z0-9_-]+$/.test(photoPart)) {
      photo = `data:${PHOTO_MIME[w.p]};base64,${fromB64Url(photoPart)}`
    }
    const theme = (THEME_IDS as readonly string[]).includes(w.m as string) ? (w.m as ThemeId) : 'obsidian'
    let backdrop = (BACKDROP_IDS as readonly string[]).includes(w.b as string) ? (w.b as BackdropId) : 'theme'
    if (backdrop === 'photo' && !photo) backdrop = 'theme'

    return {
      title,
      host: str(w.h, CAP.host),
      start,
      end,
      tz: validTz(w.z) ? w.z : 'Europe/Rome',
      venue: str(w.n, CAP.venue),
      address: str(w.a, CAP.address),
      dress: str(w.d, CAP.dress),
      theme,
      backdrop,
      photo,
      contact: { kind, value: contactOk ? value : '' },
    }
  } catch {
    return null
  }
}

export const isInviteHash = (hash: string) => hash.startsWith('#invite=')

/* ------------------------------------------------------------------ time */

/** Offset of `tz` from UTC at instant `t`, in ms. */
function tzOffset(t: number, tz: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(t))
  const g = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second')) - Math.floor(t / 1000) * 1000
}

/** Wall-clock date ('YYYY-MM-DD') and time ('HH:MM') in `tz` to an instant. */
export function wallToEpoch(date: string, time: string, tz: string): number | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  const t = /^(\d{2}):(\d{2})$/.exec(time)
  if (!d || !t) return null
  const guess = Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2])
  let ts = guess - tzOffset(guess, tz)
  ts = guess - tzOffset(ts, tz)
  return ts
}

export const browserTz = () => {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  return validTz(tz) ? tz : 'Europe/Rome'
}

export const tzCity = (tz: string) => (tz.split('/').pop() || tz).replace(/_/g, ' ')

export function formatDate(t: number, tz: string) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(t)
}

export function formatTime(t: number, tz: string) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t)
}

export function formatRange(inv: Pick<Invite, 'start' | 'end' | 'tz'>, tz = inv.tz) {
  const s = formatTime(inv.start, tz)
  if (!inv.end) return s
  const crossesDay = formatDate(inv.start, tz) !== formatDate(inv.end, tz)
  return `${s} – ${formatTime(inv.end, tz)}${crossesDay ? ' (+1)' : ''}`
}

export function shortDate(t: number, tz: string) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' }).format(t)
}

export type Countdown = { state: 'upcoming' | 'live' | 'over'; d: number; h: number; m: number; s: number }

export function countdown(inv: Pick<Invite, 'start' | 'end'>, now: number): Countdown {
  const end = inv.end ?? inv.start + 4 * 3600e3
  if (now >= end) return { state: 'over', d: 0, h: 0, m: 0, s: 0 }
  if (now >= inv.start) return { state: 'live', d: 0, h: 0, m: 0, s: 0 }
  let r = Math.floor((inv.start - now) / 1000)
  const d = Math.floor(r / 86400)
  r -= d * 86400
  const h = Math.floor(r / 3600)
  r -= h * 3600
  const m = Math.floor(r / 60)
  return { state: 'upcoming', d, h, m, s: r - m * 60 }
}

/* ------------------------------------------------------------------ links */

const place = (inv: Pick<Invite, 'venue' | 'address'>) => [inv.venue, inv.address].filter(Boolean).join(', ')

export function mapsLinks(inv: Pick<Invite, 'venue' | 'address'>) {
  const q = place(inv)
  if (!q) return null
  const e = encodeURIComponent(q)
  return {
    google: `https://www.google.com/maps/search/?api=1&query=${e}`,
    googleDirections: `https://www.google.com/maps/dir/?api=1&destination=${e}`,
    apple: `https://maps.apple.com/?q=${encodeURIComponent(inv.venue || inv.address)}${inv.address ? `&address=${encodeURIComponent(inv.address)}` : ''}`,
    appleDirections: `https://maps.apple.com/?daddr=${e}`,
  }
}

export const prefersAppleMaps = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)

const utcStamp = (t: number) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

export function googleCalendarLink(inv: Invite, url?: string) {
  const end = inv.end ?? inv.start + 4 * 3600e3
  const p = new URLSearchParams({ action: 'TEMPLATE', text: inv.title, dates: `${utcStamp(inv.start)}/${utcStamp(end)}`, ctz: inv.tz })
  const loc = place(inv)
  if (loc) p.set('location', loc)
  p.set('details', detailsText(inv, url))
  return `https://calendar.google.com/calendar/render?${p.toString()}`
}

function detailsText(inv: Invite, url?: string) {
  return [
    inv.host && `Hosted by ${inv.host}`,
    inv.dress && `Dress code: ${inv.dress}`,
    url && url.length < 1800 ? `Invite & RSVP: ${url}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

const icsEscape = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1')

/** Folds a content line to 75 octets as RFC 5545 asks. */
function fold(line: string) {
  const bytes = new TextEncoder().encode(line)
  if (bytes.length <= 75) return line
  const out: string[] = []
  let cur = ''
  let n = 0
  for (const ch of line) {
    const len = new TextEncoder().encode(ch).length
    if (n + len > (out.length ? 74 : 75)) {
      out.push(cur)
      cur = ''
      n = 0
    }
    cur += ch
    n += len
  }
  out.push(cur)
  return out.join('\r\n ')
}

export function buildIcs(inv: Invite, url?: string) {
  const end = inv.end ?? inv.start + 4 * 3600e3
  const uid = `${utcStamp(inv.start)}-${inv.title.replace(/[^a-z0-9]+/gi, '-').slice(0, 30).toLowerCase()}@tharusha-invite`
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tharusha Fernando//Free Event Invite Maker//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${utcStamp(Date.now())}`,
    `DTSTART:${utcStamp(inv.start)}`,
    `DTEND:${utcStamp(end)}`,
    `SUMMARY:${icsEscape(inv.title)}`,
  ]
  const loc = place(inv)
  if (loc) lines.push(`LOCATION:${icsEscape(loc)}`)
  const desc = detailsText(inv, url)
  if (desc) lines.push(`DESCRIPTION:${icsEscape(desc)}`)
  if (url && url.length < 1800) lines.push(`URL:${url}`)
  lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(inv.title)}`, 'TRIGGER:-PT2H', 'END:VALARM')
  lines.push('END:VEVENT', 'END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}

export const fileSlug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'invite'

/* ------------------------------------------------------------------ RSVP */

export const STATUS_LABEL: Record<RsvpStatus, string> = { going: 'Going', maybe: 'Maybe', no: 'Can’t Make It' }
const STATUS_LINE: Record<RsvpStatus, string> = { going: '✅ Going', maybe: '🤔 Maybe', no: '❌ Can’t make it' }

export type Rsvp = { name: string; status: RsvpStatus; plus: number; note: string }

export function rsvpMessage(inv: Invite, r: Rsvp) {
  const lines = [`RSVP · ${inv.title}`, `${shortDate(inv.start, inv.tz)} · ${formatTime(inv.start, inv.tz)}`, '', STATUS_LINE[r.status], `Name: ${r.name.trim()}`]
  if (r.status !== 'no') lines.push(r.plus > 0 ? `Guests: me +${r.plus} (${r.plus + 1} total)` : 'Guests: just me')
  if (r.note.trim()) lines.push(`Note: ${r.note.trim()}`)
  return lines.join('\n')
}

/** The wa.me or mailto: URL that opens the host's chat or mail draft. */
export function rsvpHref(inv: Invite, r: Rsvp) {
  const text = rsvpMessage(inv, r)
  if (inv.contact.kind === 'email') {
    const subject = `RSVP: ${STATUS_LABEL[r.status]} · ${inv.title}`
    return `mailto:${inv.contact.value.trim()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`
  }
  return `https://wa.me/${phoneDigits(inv.contact.value)}?text=${encodeURIComponent(text)}`
}

export const VIRAL = {
  lead: 'Created with Tharusha’s Free Event Invite Maker',
  cta: 'Hosting a party in Rome? Book a Private Bartender or Photographer →',
}
