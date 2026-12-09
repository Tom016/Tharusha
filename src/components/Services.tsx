import { useEffect, useRef, useState } from 'react'
import { services } from '../data/services'
import { gsap, ScrollTrigger, prefersReducedMotion, scrollToY } from '../lib/motion'
import { bookService } from '../lib/events'
import Glyph from './Glyph'
import { ArrowRight } from './Icons'
import './Services.css'

export default function Services() {
  const root = useRef<HTMLElement>(null)
  const pin = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  // Pinned storytelling on desktop; reduced-motion visitors get the stacked layout.
  const [noPin] = useState(() => prefersReducedMotion())
  const [pinned, setPinned] = useState(false)

  useEffect(() => {
    if (prefersReducedMotion()) return
    const mm = gsap.matchMedia()
    mm.add('(min-width: 961px)', () => {
      setPinned(true)
      const st = ScrollTrigger.create({
        trigger: pin.current,
        start: 'top top',
        end: () => `+=${window.innerHeight * (services.length - 0.4)}`,
        pin: true,
        scrub: true,
        onUpdate: (self) => {
          const i = Math.min(services.length - 1, Math.round(self.progress * (services.length - 1)))
          setActive(i)
          pin.current?.style.setProperty('--p', self.progress.toFixed(4))
        },
      })
      return () => {
        st.kill()
        setPinned(false)
      }
    })
    return () => mm.revert()
  }, [])

  const jump = (i: number) => {
    const st = ScrollTrigger.getAll().find((t) => t.pin === pin.current)
    if (!st) return setActive(i)
    const y = st.start + (st.end - st.start) * (i / (services.length - 1))
    scrollToY(y + 2)
  }

  return (
    <section id="services" ref={root} className={`services ${noPin ? 'no-pin' : ''} ${pinned ? 'is-pinned' : ''}`} aria-labelledby="services-title">
      <div className="services-pin" ref={pin}>
        <div className="wrap services-grid">
          <div className="services-left">
            <p className="eyebrow">What I do</p>
            <h2 id="services-title" className="display services-title">
              Five services.<br /><span className="dim">One standard.</span>
            </h2>
            <ol className="services-index" role="tablist" aria-label="Services">
              {services.map((s, i) => (
                <li key={s.id}>
                  <button
                    role="tab"
                    aria-selected={active === i}
                    className={`si ${active === i ? 'on' : ''} ${s.accent}`}
                    onClick={() => jump(i)}
                  >
                    <span className="si-num">{s.index}</span>
                    <span className="si-name">{s.name}</span>
                  </button>
                </li>
              ))}
            </ol>
            <div className="services-progress" aria-hidden="true"><span /></div>
          </div>

          <div className="services-stage">
            {services.map((s, i) => (
              <article
                key={s.id}
                className={`svc glass ${s.accent} ${active === i ? 'on' : ''} ${i < active ? 'past' : ''}`}
                aria-hidden={pinned && active !== i}
                role="tabpanel"
              >
                <div className="svc-visual"><Glyph kind={s.glyph} /></div>
                <div className="svc-body">
                  <p className="svc-kicker">{s.index} · {s.short}</p>
                  <h3 className="display svc-headline">{s.headline}</h3>
                  <p className="svc-pitch">{s.pitch}</p>
                  <ul className="svc-list">
                    {s.deliverables.map((d) => <li key={d}>{d}</li>)}
                  </ul>
                  <p className="svc-proof">{s.proof}</p>
                  <button className="btn btn-ghost svc-cta" tabIndex={pinned && active !== i ? -1 : 0} onClick={() => bookService(s.id)}>
                    Book {s.short} <ArrowRight />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
