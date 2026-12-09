import { useEffect, useMemo, useState } from 'react'
import { services, serviceById, type ServiceId } from '../data/services'
import { profile } from '../data/profile'
import { onServiceSelected } from '../lib/events'
import { external } from '../lib/links'
import { ArrowUpRight, GitHub, Instagram, LinkedIn, Mail, Phone, WhatsApp, Facebook } from './Icons'
import './Booking.css'

const LIMITS = { name: 80, details: 1000 }

// Strip control characters and trim; the message only ever leaves the page as an
// encoded wa.me or mailto: URL, so there is no server to inject into.
const clean = (s: string, max: number) => s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
const cleanMultiline = (s: string, max: number) => s.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max)

export default function Booking() {
  const [selected, setSelected] = useState<ServiceId[]>([])
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [details, setDetails] = useState('')
  const [touched, setTouched] = useState(false)

  useEffect(() => onServiceSelected((id) => setSelected((cur) => (cur.includes(id) ? cur : [...cur, id]))), [])

  const toggle = (id: ServiceId) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))

  const errors = {
    service: selected.length === 0 ? 'Pick at least one service.' : '',
    name: clean(name, LIMITS.name).length < 2 ? 'Add your name so I know who I’m talking to.' : '',
  }
  const valid = !errors.service && !errors.name

  const message = useMemo(() => {
    const list = selected.map((id) => serviceById(id)?.name).filter(Boolean).join(', ')
    const lines = [
      `Hi Tharusha, I'm ${clean(name, LIMITS.name) || '…'}.`,
      `I'd like to book: ${list || '…'}.`,
    ]
    if (date) lines.push(`Date: ${new Date(date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}`)
    const d = cleanMultiline(details, LIMITS.details)
    if (d) lines.push('', d)
    return lines.join('\n')
  }, [selected, name, date, details])

  const waHref = `https://wa.me/${profile.phoneE164}?text=${encodeURIComponent(message)}`
  const subject = `Booking request: ${selected.map((id) => serviceById(id)?.short).join(', ') || 'Services'}`
  const mailHref = `mailto:${profile.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`

  const guard = (e: React.MouseEvent) => {
    if (!valid) {
      e.preventDefault()
      setTouched(true)
      const first = document.querySelector<HTMLElement>(errors.service ? '.chip' : '#bk-name')
      first?.focus()
    }
  }

  const today = new Date().toISOString().slice(0, 10)

  return (
    <section id="book" className="section booking-section" aria-labelledby="book-title">
      <div className="booking-glow" aria-hidden="true" />
      <div className="wrap booking-grid">
        <div className="booking-intro">
          <p className="eyebrow reveal">Book a service</p>
          <h2 id="book-title" className="display h2 reveal">Let's set it up.</h2>
          <p className="lead reveal">
            Pick what you need and add a couple of details. Your message opens ready to send in WhatsApp or your
            email app. I usually reply the same day.
          </p>

          <ul className="direct reveal">
            <li><a href={`tel:+${profile.phoneE164}`}><Phone /> {profile.phoneDisplay}</a></li>
            <li><a href={`mailto:${profile.email}`}><Mail /> {profile.email}</a></li>
            <li><a href={profile.links.linkedin} {...external}><LinkedIn /> LinkedIn <ArrowUpRight className="tiny" /></a></li>
            <li><a href={profile.links.instagram} {...external}><Instagram /> Instagram <ArrowUpRight className="tiny" /></a></li>
            <li><a href={profile.links.facebook} {...external}><Facebook /> Facebook <ArrowUpRight className="tiny" /></a></li>
            <li><a href={profile.links.github} {...external}><GitHub /> GitHub <ArrowUpRight className="tiny" /></a></li>
          </ul>
        </div>

        <form className="booking-form glass reveal" onSubmit={(e) => e.preventDefault()} noValidate>
          <fieldset className="field">
            <legend className="label">1 · What do you need?</legend>
            <div className="chips">
              {services.map((s) => (
                <label key={s.id} className={`chip ${s.accent} ${selected.includes(s.id) ? 'on' : ''}`}>
                  <input type="checkbox" checked={selected.includes(s.id)} onChange={() => toggle(s.id)} />
                  <span>{s.short}</span>
                </label>
              ))}
            </div>
            {touched && errors.service && <p className="err" role="alert">{errors.service}</p>}
          </fieldset>

          <div className="field-row">
            <div className="field">
              <label className="label" htmlFor="bk-name">2 · Your name</label>
              <input
                id="bk-name"
                className="input"
                type="text"
                autoComplete="name"
                maxLength={LIMITS.name}
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={touched && !!errors.name}
                aria-describedby={touched && errors.name ? 'bk-name-err' : undefined}
                placeholder="Your name"
              />
              {touched && errors.name && <p id="bk-name-err" className="err" role="alert">{errors.name}</p>}
            </div>
            <div className="field">
              <label className="label" htmlFor="bk-date">3 · Date <span className="opt">(optional)</span></label>
              <input id="bk-date" className="input" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="bk-details">4 · Details <span className="opt">(optional)</span></label>
            <textarea
              id="bk-details"
              className="input"
              rows={4}
              maxLength={LIMITS.details}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="For example: Wi-Fi drops upstairs in a 3-floor house, or a 30-guest birthday on a Saturday evening."
            />
            <p className="count">{details.length}/{LIMITS.details}</p>
          </div>

          <div className="send">
            <a className={`btn btn-wa ${valid ? '' : 'is-disabled'}`} href={waHref} {...external} onClick={guard} aria-disabled={!valid}>
              <WhatsApp /> Send on WhatsApp
            </a>
            <a className={`btn btn-ghost ${valid ? '' : 'is-disabled'}`} href={mailHref} onClick={guard} aria-disabled={!valid}>
              <Mail /> Send by email
            </a>
          </div>

          <details className="preview">
            <summary>Preview message</summary>
            <pre>{message}</pre>
          </details>
        </form>
      </div>
    </section>
  )
}
