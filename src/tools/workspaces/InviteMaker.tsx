import { useEffect, useMemo, useRef, useState } from 'react'
import InviteCard, { InviteBackdrop, themeStyle } from '../invite/InviteCard'
import {
  BACKDROPS,
  browserTz,
  fileSlug,
  formatDate,
  formatRange,
  inviteLink,
  paintCss,
  THEME_IDS,
  THEMES,
  validEmail,
  validPhone,
  wallToEpoch,
  type BackdropId,
  type ContactKind,
  type Invite,
  type ThemeId,
} from '../invite/model'
import { ProExportButton } from '../pro/ProStatus'
import { downloadBlob, formatBytes } from '../util'
import '../invite/invite.css'

type Form = {
  title: string
  host: string
  date: string
  startTime: string
  endTime: string
  tz: string
  venue: string
  address: string
  dress: string
  theme: ThemeId
  backdrop: BackdropId
  photo: string
  contactKind: ContactKind
  contact: string
}

const DRAFT_KEY = 'th-invite-draft-v1'

function nextSaturday() {
  const d = new Date()
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const blank = (): Form => ({
  title: '',
  host: '',
  date: nextSaturday(),
  startTime: '21:00',
  endTime: '01:00',
  tz: browserTz(),
  venue: '',
  address: '',
  dress: '',
  theme: 'obsidian',
  backdrop: 'theme',
  photo: '',
  contactKind: 'whatsapp',
  contact: '',
})

function loadDraft(): Form {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (raw) return { ...blank(), ...JSON.parse(raw) }
  } catch {
    /* private mode or bad JSON: start fresh */
  }
  return blank()
}

/** Shrinks a photo until its base64 fits the link budget (about 9 KB of image). */
async function compressPhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  let best = ''
  try {
    for (const side of [520, 440, 360, 300, 240]) {
      const s = Math.min(1, side / Math.max(bmp.width, bmp.height))
      canvas.width = Math.round(bmp.width * s)
      canvas.height = Math.round(bmp.height * s)
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
      for (const q of [0.6, 0.48, 0.38, 0.3]) {
        let url = canvas.toDataURL('image/webp', q)
        if (!url.startsWith('data:image/webp')) url = canvas.toDataURL('image/jpeg', q)
        best = url
        if (url.length - url.indexOf(',') <= 12000) return url
      }
    }
  } finally {
    bmp.close()
  }
  return best
}

const zones = (() => {
  try {
    return (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? []
  } catch {
    return []
  }
})()

export default function InviteMaker() {
  const [f, setF] = useState<Form>(loadDraft)
  const [copied, setCopied] = useState(false)
  const [photoInfo, setPhotoInfo] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }))

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(f))
    } catch {
      /* storage full or blocked: the draft just isn't remembered */
    }
  }, [f])

  const start = wallToEpoch(f.date, f.startTime, f.tz)
  let end = f.endTime ? wallToEpoch(f.date, f.endTime, f.tz) : null
  // An end time earlier than the start means the party runs past midnight.
  if (start != null && end != null && end <= start) end += 864e5

  const contactOk = f.contactKind === 'email' ? validEmail(f.contact) : validPhone(f.contact)
  const missing = [
    !f.title.trim() && 'an event title',
    start == null && 'a date and start time',
    !contactOk && (f.contactKind === 'email' ? 'a valid RSVP email' : 'a WhatsApp number with country code'),
  ].filter(Boolean) as string[]

  const invite: Invite = useMemo(
    () => ({
      title: f.title.trim() || 'Your event title',
      host: f.host.trim(),
      start: start ?? Date.now() + 7 * 864e5,
      end,
      tz: f.tz,
      venue: f.venue.trim(),
      address: f.address.trim(),
      dress: f.dress.trim(),
      theme: f.theme,
      backdrop: f.backdrop === 'photo' && !f.photo ? 'theme' : f.backdrop,
      photo: f.backdrop === 'photo' ? f.photo : '',
      contact: { kind: f.contactKind, value: f.contact.trim() },
    }),
    [f, start, end],
  )
  const ready = missing.length === 0
  const link = useMemo(() => (ready ? inviteLink(invite) : ''), [ready, invite])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
    } catch {
      const el = document.getElementById('im-link') as HTMLInputElement | null
      el?.select()
      document.execCommand('copy')
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const waShare = () => {
    const text = [
      `You’re invited: ${invite.title}`,
      `${formatDate(invite.start, invite.tz)} · ${formatRange(invite)}`,
      invite.venue,
      '',
      `Details & RSVP: ${link}`,
    ]
      .filter((l, i) => l || i === 3)
      .join('\n')
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
  }

  const onPhoto = async (file: File | undefined) => {
    if (!file) return
    setPhotoBusy(true)
    try {
      const url = await compressPhoto(file)
      setF((p) => ({ ...p, photo: url, backdrop: 'photo' }))
      const bytes = Math.round(((url.length - url.indexOf(',') - 1) * 3) / 4)
      setPhotoInfo(`${formatBytes(file.size)} → ${formatBytes(bytes)} in the link`)
    } catch {
      setPhotoInfo('That file could not be read. Try a JPG or PNG.')
    } finally {
      setPhotoBusy(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const exportPro = async () => {
    const [{ renderPrintCard }, { offlineInviteHtml }, { default: JSZip }] = await Promise.all([
      import('../invite/printCard'),
      import('../invite/offlineHtml'),
      import('jszip'),
    ])
    // The QR uses the photo-free link so it stays small enough to scan from paper.
    const qrLink = inviteLink(invite, { withPhoto: false })
    const png = await renderPrintCard(invite, qrLink)
    const html = offlineInviteHtml(invite, link)
    const slug = fileSlug(invite.title)
    const zip = new JSZip()
    zip.file(`${slug}-invite-card-5x7.png`, png)
    zip.file(`${slug}-invite.html`, html)
    downloadBlob(await zip.generateAsync({ type: 'blob' }), `${slug}-invite-pack.zip`)
  }

  const linkLen = link.length

  return (
    <div className="ws-body im-grid">
      <div className="im-form">
        <div className="panel">
          <p className="panel-h">The event</p>
          <label className="ctrl">
            <span className="ctrl-label">Event title</span>
            <input className="input" value={f.title} maxLength={90} onChange={(e) => set('title', e.target.value)} placeholder="Giulia’s 30th on the Terrace" />
          </label>
          <label className="ctrl">
            <span className="ctrl-label">Host name</span>
            <input className="input" value={f.host} maxLength={60} onChange={(e) => set('host', e.target.value)} placeholder="Giulia & Marco" />
          </label>
          <div className="im-row">
            <label className="ctrl">
              <span className="ctrl-label">Date</span>
              <input className="input" type="date" value={f.date} onChange={(e) => set('date', e.target.value)} />
            </label>
            <label className="ctrl">
              <span className="ctrl-label">Starts</span>
              <input className="input" type="time" value={f.startTime} onChange={(e) => set('startTime', e.target.value)} />
            </label>
            <label className="ctrl">
              <span className="ctrl-label">Ends <span className="dim">optional</span></span>
              <input className="input" type="time" value={f.endTime} onChange={(e) => set('endTime', e.target.value)} />
            </label>
          </div>
          <label className="ctrl">
            <span className="ctrl-label">Time zone <span className="dim">guests abroad see their own time too</span></span>
            <select className="input" value={f.tz} onChange={(e) => set('tz', e.target.value)}>
              {(zones.includes(f.tz) ? zones : [f.tz, ...zones]).map((z) => (
                <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </label>
          {start != null && end != null && end - start > 864e5 / 2 && <p className="small amber-text">Ends {Math.round((end - start) / 36e5)} hours after it starts. Check the times.</p>}
        </div>

        <div className="panel">
          <p className="panel-h">Where & what to wear</p>
          <div className="im-row">
            <label className="ctrl">
              <span className="ctrl-label">Venue name</span>
              <input className="input" value={f.venue} maxLength={80} onChange={(e) => set('venue', e.target.value)} placeholder="Terrazza Monti" />
            </label>
            <label className="ctrl">
              <span className="ctrl-label">Dress code / vibe</span>
              <input className="input" value={f.dress} maxLength={40} onChange={(e) => set('dress', e.target.value)} placeholder="Summer white · Cocktail" list="im-dress" />
              <datalist id="im-dress">
                {['Black tie', 'Cocktail attire', 'Smart casual', 'All white', 'Summer linen', 'Come as you are', 'Disco glam'].map((d) => <option key={d} value={d} />)}
              </datalist>
            </label>
          </div>
          <label className="ctrl">
            <span className="ctrl-label">Address <span className="dim">makes the Google Maps & Apple Maps buttons</span></span>
            <input className="input" value={f.address} maxLength={160} onChange={(e) => set('address', e.target.value)} placeholder="Via dei Serpenti 12, 00184 Roma RM" />
          </label>
        </div>

        <div className="panel">
          <p className="panel-h">Look</p>
          <div className="im-themes" role="radiogroup" aria-label="Theme preset">
            {THEME_IDS.map((id) => {
              const t = THEMES[id]
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={f.theme === id}
                  className={`im-theme ${f.theme === id ? 'on' : ''} ${t.light ? 'light' : ''}`}
                  style={{ background: paintCss(t.paint) }}
                  onClick={() => set('theme', id)}
                >
                  <b>{t.name}</b>
                  <span>{t.blurb}</span>
                </button>
              )
            })}
          </div>
          <div className="ctrl">
            <span className="ctrl-label">Background</span>
            <div className="im-swatches" role="radiogroup" aria-label="Background">
              <button type="button" role="radio" aria-checked={f.backdrop === 'theme'} title="Theme gradient" className={`im-swatch ${f.backdrop === 'theme' ? 'on' : ''}`} style={{ background: paintCss(THEMES[f.theme].paint) }} onClick={() => set('backdrop', 'theme')}>
                <span className="sr-only">Theme gradient</span>
              </button>
              {(Object.keys(BACKDROPS) as (keyof typeof BACKDROPS)[]).map((id) => (
                <button key={id} type="button" role="radio" aria-checked={f.backdrop === id} title={BACKDROPS[id].name} className={`im-swatch ${f.backdrop === id ? 'on' : ''}`} style={{ background: paintCss(BACKDROPS[id].paint) }} onClick={() => set('backdrop', id)}>
                  <span className="sr-only">{BACKDROPS[id].name}</span>
                </button>
              ))}
              <button
                type="button"
                role="radio"
                aria-checked={f.backdrop === 'photo'}
                title="Your photo"
                className={`im-swatch photo ${f.backdrop === 'photo' ? 'on' : ''}`}
                style={f.photo ? { backgroundImage: `url("${f.photo}")`, backgroundSize: 'cover' } : undefined}
                onClick={() => (f.photo ? set('backdrop', 'photo') : fileInput.current?.click())}
              >
                {!f.photo && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v13H4zM4 15l4-4 4 4 3-3 5 5M15 9.5h.01" /></svg>}
                <span className="sr-only">Your photo</span>
              </button>
            </div>
          </div>
          <div className="im-photo">
            <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileInput.current?.click()} disabled={photoBusy}>
              {photoBusy ? 'Compressing…' : f.photo ? 'Replace photo' : 'Add background photo'}
            </button>
            {f.photo && (
              <button type="button" className="link-btn small" onClick={() => { setF((p) => ({ ...p, photo: '', backdrop: p.backdrop === 'photo' ? 'theme' : p.backdrop })); setPhotoInfo('') }}>
                Remove photo
              </button>
            )}
          </div>
          <p className="ws-note">
            {photoInfo || 'The photo is shrunk on your device and travels inside the link itself, so it stays soft-focus by design. Nothing is uploaded.'}
          </p>
        </div>

        <div className="panel">
          <p className="panel-h">Where RSVPs go</p>
          <div className="seg" role="radiogroup" aria-label="RSVP by">
            <button type="button" role="radio" aria-checked={f.contactKind === 'whatsapp'} className={f.contactKind === 'whatsapp' ? 'on' : ''} onClick={() => set('contactKind', 'whatsapp')}>WhatsApp</button>
            <button type="button" role="radio" aria-checked={f.contactKind === 'email'} className={f.contactKind === 'email' ? 'on' : ''} onClick={() => set('contactKind', 'email')}>Email</button>
          </div>
          <label className="ctrl">
            <span className="ctrl-label">{f.contactKind === 'email' ? 'Your email address' : 'Your WhatsApp number, with country code'}</span>
            <input
              className="input"
              value={f.contact}
              maxLength={80}
              inputMode={f.contactKind === 'email' ? 'email' : 'tel'}
              autoComplete={f.contactKind === 'email' ? 'email' : 'tel'}
              onChange={(e) => set('contact', e.target.value)}
              placeholder={f.contactKind === 'email' ? 'you@example.com' : '+39 333 123 4567'}
              aria-invalid={f.contact !== '' && !contactOk}
            />
          </label>
          <p className="ws-note">Guests’ replies open {f.contactKind === 'email' ? 'their email app' : 'WhatsApp'} addressed to you, pre-filled with their name, answer, +1s and note. No server, no sign-up.</p>
        </div>

        <div className="panel im-share">
          <p className="panel-h">Share</p>
          {!ready && <p className="im-missing">Add {missing.join(', ').replace(/, ([^,]*)$/, ' and $1')} to make the link.</p>}
          <div className="im-link">
            <input id="im-link" className="input" readOnly value={link} placeholder="Your invite link appears here" onFocus={(e) => e.target.select()} aria-label="Invite link" />
          </div>
          {ready && (
            <p className={`im-meter ${linkLen > 9000 ? 'warn' : ''}`}>
              {linkLen.toLocaleString('en')} characters
              {linkLen > 9000 ? ' · long because of the photo; a few SMS apps may cut it, WhatsApp and email are fine' : ' · compact enough for any chat app'}
            </p>
          )}
          <div className="ws-actions row">
            <button className="btn btn-primary btn-sm" onClick={copy} disabled={!ready}>{copied ? 'Copied ✓' : 'Copy Invite Link'}</button>
            <button className="btn btn-wa btn-sm" onClick={waShare} disabled={!ready}>Share via WhatsApp</button>
            <a className={`btn btn-ghost btn-sm ${ready ? '' : 'is-disabled'}`} href={ready ? link : undefined} target="_blank" rel="noopener" aria-disabled={!ready}>Preview as guest ↗</a>
          </div>
          <div className="split-panel" style={{ paddingTop: 14, borderTop: '1px solid var(--line)' }}>
            <p className="small dim">
              <b className="amber-text">PRO pack:</b> a 5 × 7 in printable card (PNG, 300 dpi) with a QR code that opens the invite, plus a single offline HTML
              invite with the countdown, calendar file and RSVP form built in.
            </p>
            <ProExportButton label="Printable QR invite card + offline HTML invite" onExport={exportPro} disabled={!ready}>
              Download Printable QR Invite Card (PNG) + Offline HTML Invite
            </ProExportButton>
          </div>
          <button type="button" className="link-btn small" onClick={() => { setF(blank()); setPhotoInfo('') }}>Start a new invite</button>
        </div>
      </div>

      <div className="im-preview-col">
        <p className="small dim" style={{ margin: '0 0 10px' }}>Live preview · what guests see</p>
        <div className={`inv-stage im-preview ${invite.theme === 'editorial' ? 'is-light' : ''}`} style={themeStyle(invite)}>
          <InviteBackdrop invite={invite} />
          <InviteCard invite={invite} mode="preview" url={link} />
        </div>
      </div>
    </div>
  )
}
