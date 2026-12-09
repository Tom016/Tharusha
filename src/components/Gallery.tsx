import { useCallback, useEffect, useRef, useState } from 'react'
import { photographyHighlights as shots } from '../data/photographyHighlights'
import { profile } from '../data/profile'
import { external } from '../lib/links'
import { ArrowUpRight, ChevronLeft, ChevronRight, Close, Expand, Instagram } from './Icons'
import './Gallery.css'

const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`

function tilt(e: React.PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return
  const r = e.currentTarget.getBoundingClientRect()
  const x = (e.clientX - r.left) / r.width - 0.5
  const y = (e.clientY - r.top) / r.height - 0.5
  e.currentTarget.style.setProperty('--rx', `${(-y * 6).toFixed(2)}deg`)
  e.currentTarget.style.setProperty('--ry', `${(x * 6).toFixed(2)}deg`)
  e.currentTarget.style.setProperty('--tx', `${(-x * 18).toFixed(1)}px`)
  e.currentTarget.style.setProperty('--ty', `${(-y * 18).toFixed(1)}px`)
}
function untilt(e: React.PointerEvent<HTMLElement>) {
  for (const k of ['--rx', '--ry', '--tx', '--ty']) e.currentTarget.style.removeProperty(k)
}

export default function Gallery() {
  const [open, setOpen] = useState<number | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const lastFocus = useRef<HTMLElement | null>(null)

  const show = (i: number) => {
    lastFocus.current = document.activeElement as HTMLElement
    setOpen(i)
  }
  const close = useCallback(() => setOpen(null), [])
  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + shots.length) % shots.length)), [])

  useEffect(() => {
    const dlg = dialog.current
    if (!dlg) return
    if (open !== null && !dlg.open) {
      dlg.showModal()
      document.documentElement.style.overflow = 'hidden'
    }
    if (open === null && dlg.open) {
      dlg.close()
    }
  }, [open])

  useEffect(() => {
    const dlg = dialog.current
    if (!dlg) return
    const onClose = () => {
      document.documentElement.style.overflow = ''
      setOpen(null)
      lastFocus.current?.focus()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
    }
    dlg.addEventListener('close', onClose)
    dlg.addEventListener('keydown', onKey)
    return () => {
      dlg.removeEventListener('close', onClose)
      dlg.removeEventListener('keydown', onKey)
    }
  }, [step])

  const cur = open !== null ? shots[open] : null

  return (
    <section id="work" className="section gallery-section" aria-labelledby="work-title">
      <div className="wrap">
        <div className="gallery-head">
          <div>
            <p className="eyebrow amber reveal">Photography highlights</p>
            <h2 id="work-title" className="display h2 reveal">
              Light, shaped<br /><span className="dim">on purpose.</span>
            </h2>
          </div>
          <p className="lead reveal">
            Portraits and events shot as <strong>Style Creation Photography</strong>. Each frame is planned around the
            light that's there, then finished by hand.
          </p>
        </div>

        <ul className="gallery">
          {shots.map((s, i) => (
            <li key={s.image} className={`shot reveal shot-${i + 1}`} data-delay={(i * 0.08).toString()}>
              <figure className="shot-card" onPointerMove={tilt} onPointerLeave={untilt}>
                <button className="shot-open" onClick={() => show(i)} aria-label={`View “${s.title}” full size`}>
                  <span className="shot-frame" style={{ aspectRatio: `${s.width} / ${s.height}` }}>
                    <img
                      src={asset(s.thumb)}
                      srcSet={`${asset(s.thumb)} 800w, ${asset(s.image)} 1600w`}
                      sizes="(max-width: 700px) 92vw, 33vw"
                      alt={`${s.title}: ${s.caption}`}
                      width={s.width}
                      height={s.height}
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                  <span className="shot-expand" aria-hidden="true"><Expand /></span>
                </button>
                <figcaption className="shot-cap">
                  <span className="shot-cat">{s.category}</span>
                  <strong>{s.title}</strong>
                  <span className="shot-text">{s.caption}</span>
                  <a className="shot-link" href={s.postUrl} {...external}>
                    View on Instagram <ArrowUpRight />
                  </a>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>

        <div className="follow glass reveal">
          <div>
            <p className="follow-kicker">More on Instagram</p>
            <p className="follow-handle">{profile.instagramHandle}</p>
          </div>
          <div className="follow-ctas">
            <a className="btn btn-primary" href={profile.links.instagram} {...external}>
              <Instagram /> Follow the work
            </a>
            <a className="btn btn-ghost" href={profile.links.facebook} {...external}>Facebook</a>
          </div>
        </div>
      </div>

      <dialog ref={dialog} className="lightbox" aria-label={cur ? cur.title : 'Photo viewer'} onClick={(e) => e.target === dialog.current && close()}>
        {cur && (
          <div className="lb-inner">
            <img src={asset(cur.image)} alt={`${cur.title}: ${cur.caption}`} width={cur.width} height={cur.height} />
            <div className="lb-bar">
              <div>
                <span className="shot-cat">{cur.category}</span>
                <strong className="lb-title">{cur.title}</strong>
              </div>
              <a className="btn btn-ghost lb-ig" href={cur.postUrl} {...external}>View on Instagram <ArrowUpRight /></a>
            </div>
            <button className="lb-btn lb-close" onClick={close} aria-label="Close"><Close /></button>
            {shots.length > 1 && (
              <>
                <button className="lb-btn lb-prev" onClick={() => step(-1)} aria-label="Previous photo"><ChevronLeft /></button>
                <button className="lb-btn lb-next" onClick={() => step(1)} aria-label="Next photo"><ChevronRight /></button>
              </>
            )}
          </div>
        )}
      </dialog>
    </section>
  )
}
