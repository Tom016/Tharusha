import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import {
  buildIcs,
  countdown,
  fileSlug,
  formatDate,
  formatRange,
  googleCalendarLink,
  mapsLinks,
  paintCss,
  paintFor,
  prefersAppleMaps,
  rsvpHref,
  STATUS_LABEL,
  THEMES,
  themeVars,
  tzCity,
  VIRAL,
  type Invite,
  type RsvpStatus,
} from './model'
import { downloadBlob } from '../util'

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

/** The themed backdrop: gradient with drifting glows, or the host's photo under a readability scrim. */
export function InviteBackdrop({ invite }: { invite: Pick<Invite, 'theme' | 'backdrop' | 'photo'> }) {
  const paint = paintFor(invite)
  return (
    <div className="inv-bg" aria-hidden="true">
      {paint ? (
        <>
          <div className="inv-bg-paint" style={{ background: paintCss(paint) }} />
          <div className="inv-orb a" style={{ background: paint.glows[0] }} />
          <div className="inv-orb b" style={{ background: paint.glows[1] }} />
        </>
      ) : (
        <>
          <div className="inv-bg-photo" style={{ backgroundImage: `url("${invite.photo}")` }} />
          <div className="inv-bg-scrim" />
        </>
      )}
      <div className="inv-grain" />
    </div>
  )
}

export const themeStyle = (invite: Pick<Invite, 'theme'>) => themeVars(THEMES[invite.theme]) as CSSProperties

const pad = (n: number) => String(n).padStart(2, '0')

function CountdownTiles({ invite }: { invite: Invite }) {
  const now = useNow(1000)
  const c = countdown(invite, now)
  if (c.state === 'live') return <p className="inv-live"><span className="inv-live-dot" aria-hidden="true" />Happening now</p>
  if (c.state === 'over') return <p className="inv-over">This event has ended. Thanks for coming.</p>
  const tiles: [number, string][] = [
    [c.d, c.d === 1 ? 'day' : 'days'],
    [c.h, 'hrs'],
    [c.m, 'min'],
    [c.s, 'sec'],
  ]
  return (
    <div className="inv-count" role="timer" aria-label={`Starts in ${c.d} days, ${c.h} hours and ${c.m} minutes`}>
      {tiles.map(([v, l]) => (
        <div key={l} className="inv-tile">
          <b aria-hidden="true">{l === 'days' || l === 'day' ? v : pad(v)}</b>
          <span aria-hidden="true">{l}</span>
        </div>
      ))}
    </div>
  )
}

function Rsvp({ invite }: { invite: Invite }) {
  const [name, setName] = useState('')
  const [status, setStatus] = useState<RsvpStatus>('going')
  const [plus, setPlus] = useState(0)
  const [note, setNote] = useState('')
  const [sent, setSent] = useState(false)
  const [touched, setTouched] = useState(false)
  const email = invite.contact.kind === 'email'

  if (!invite.contact.value) {
    return <p className="inv-rsvp-missing">This invite has no RSVP contact. Reply to the host directly.</p>
  }

  const send = () => {
    setTouched(true)
    if (!name.trim()) return
    const href = rsvpHref(invite, { name, status, plus: status === 'no' ? 0 : plus, note })
    if (email) window.location.href = href
    else window.open(href, '_blank', 'noopener')
    setSent(true)
  }

  if (sent) {
    return (
      <div className="inv-rsvp inv-sent" role="status">
        <p className="inv-sent-h">Almost done, {name.trim().split(' ')[0]}.</p>
        <p>
          Your RSVP (<b>{STATUS_LABEL[status]}</b>) is ready in {email ? 'your email app' : 'WhatsApp'}. Hit send there so{' '}
          {invite.host || 'the host'} gets it.
        </p>
        <button type="button" className="inv-link" onClick={() => setSent(false)}>Change my answer</button>
      </div>
    )
  }

  return (
    <form
      className="inv-rsvp"
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
    >
      <p className="inv-section-h">RSVP</p>
      <label className="inv-field">
        <span>Your name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="First and last name"
          maxLength={60}
          autoComplete="name"
          aria-invalid={touched && !name.trim()}
        />
      </label>
      {touched && !name.trim() && <p className="inv-err">Add your name so the host knows who is coming.</p>}
      <div className="inv-status" role="radiogroup" aria-label="Are you coming?">
        {(Object.keys(STATUS_LABEL) as RsvpStatus[]).map((s) => (
          <button key={s} type="button" role="radio" aria-checked={status === s} className={status === s ? 'on' : ''} onClick={() => setStatus(s)}>
            {STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      {status !== 'no' && (
        <div className="inv-plus">
          <span>Bringing guests</span>
          <div className="inv-stepper">
            <button type="button" onClick={() => setPlus((p) => Math.max(0, p - 1))} disabled={plus === 0} aria-label="One guest fewer">−</button>
            <output aria-live="polite">+{plus}</output>
            <button type="button" onClick={() => setPlus((p) => Math.min(9, p + 1))} disabled={plus === 9} aria-label="One more guest">+</button>
          </div>
        </div>
      )}
      <label className="inv-field">
        <span>Quick note <i>optional</i></span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={280} placeholder="Allergies, arriving late, song requests…" />
      </label>
      <button type="submit" className="inv-btn primary wide">
        Send RSVP {email ? 'by email' : 'on WhatsApp'}
      </button>
      <p className="inv-fine">Opens {email ? 'your email app' : 'WhatsApp'} with your reply ready to send to {invite.host || 'the host'}. Nothing is stored here.</p>
    </form>
  )
}

type Props = {
  invite: Invite
  /** 'preview' shows the card inside the host studio, without a working RSVP form. */
  mode: 'guest' | 'preview'
  /** The invite link, added to calendar entries. */
  url?: string
}

export default function InviteCard({ invite, mode, url }: Props) {
  const maps = useMemo(() => mapsLinks(invite), [invite])
  const apple = useMemo(prefersAppleMaps, [])
  const guestTz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, [])
  const otherTz = guestTz && guestTz !== invite.tz
  const city = tzCity(invite.tz)

  const ics = () => {
    downloadBlob(new Blob([buildIcs(invite, url)], { type: 'text/calendar;charset=utf-8' }), `${fileSlug(invite.title)}.ics`)
  }

  return (
    <article className={`inv-card ${THEMES[invite.theme].serif ? 'serif' : ''}`} aria-labelledby={`inv-title-${mode}`}>
      <p className="inv-eyebrow">You’re invited</p>
      <h1 id={`inv-title-${mode}`} className="inv-title">{invite.title}</h1>
      {invite.host && <p className="inv-host">Hosted by {invite.host}</p>}

      <div className="inv-when">
        <p className="inv-date">{formatDate(invite.start, invite.tz)}</p>
        <p className="inv-time">
          {formatRange(invite)}
          {otherTz && <span className="inv-tz"> {city} time</span>}
        </p>
        {otherTz && (
          <p className="inv-yourtime">
            Your time: {formatDate(invite.start, guestTz)}, {formatRange(invite, guestTz)}
          </p>
        )}
      </div>

      <CountdownTiles invite={invite} />

      {(invite.venue || invite.address || invite.dress) && (
        <div className="inv-where">
          {(invite.venue || invite.address) && (
            <div className="inv-venue">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" /></svg>
              <div>
                {invite.venue && <p className="inv-venue-name">{invite.venue}</p>}
                {invite.address && <p className="inv-venue-addr">{invite.address}</p>}
              </div>
            </div>
          )}
          {invite.dress && (
            <p className="inv-dress"><span>Dress code</span>{invite.dress}</p>
          )}
        </div>
      )}

      <div className="inv-actions">
        {maps && (
          <a className="inv-btn" href={apple ? maps.appleDirections : maps.googleDirections} target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 21 3l-8 18-2-8z" /></svg>
            Directions
          </a>
        )}
        <button type="button" className="inv-btn" onClick={ics}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M12 13v5M9.5 15.5h5" /></svg>
          Add to Calendar
        </button>
      </div>
      <p className="inv-alt">
        {maps && (
          <>
            <a href={maps.google} target="_blank" rel="noopener noreferrer">Google Maps</a> ·{' '}
            <a href={maps.apple} target="_blank" rel="noopener noreferrer">Apple Maps</a> ·{' '}
          </>
        )}
        <a href={googleCalendarLink(invite, url)} target="_blank" rel="noopener noreferrer">Google Calendar</a>
      </p>

      {mode === 'guest' ? (
        <Rsvp invite={invite} />
      ) : (
        <div className="inv-rsvp inv-rsvp-ghost" aria-hidden="true">
          <p className="inv-section-h">RSVP</p>
          <div className="inv-ghost-row" />
          <div className="inv-status"><button type="button" tabIndex={-1} className="on">Going</button><button type="button" tabIndex={-1}>Maybe</button><button type="button" tabIndex={-1}>Can’t Make It</button></div>
          <div className="inv-btn primary wide">Send RSVP {invite.contact.kind === 'email' ? 'by email' : 'on WhatsApp'}</div>
        </div>
      )}

      <footer className="inv-viral">
        <span>{VIRAL.lead}</span>
        <a href="./index.html#services">{VIRAL.cta}</a>
      </footer>
    </article>
  )
}
