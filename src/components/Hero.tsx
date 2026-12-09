import { useEffect, useRef } from 'react'
import { gsap, ScrollTrigger, prefersReducedMotion } from '../lib/motion'
import { bookService } from '../lib/events'
import { scrollToId } from '../lib/motion'
import { createHeroField } from './heroField'
import { ArrowRight } from './Icons'
import { profile } from '../data/profile'
import './Hero.css'

// White → ice blue → amber, sampled per letter so each char can animate on its own.
const STOPS: [number, number, number][] = [[245, 245, 247], [154, 223, 255], [255, 181, 71]]
function gradientAt(t: number) {
  const seg = t < 0.5 ? 0 : 1
  const k = t < 0.5 ? t / 0.5 : (t - 0.5) / 0.5
  const a = STOPS[seg]
  const b = STOPS[seg + 1]
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`
}

function Letters({ text, gradient = false }: { text: string; gradient?: boolean }) {
  const total = text.replace(/ /g, '').length
  let n = 0
  return (
    <>
      {text.split(' ').map((word, wi, arr) => (
        <span className="word" key={wi}>
          {[...word].map((ch, ci) => {
            const style = gradient ? { color: gradientAt(n / Math.max(1, total - 1)) } : undefined
            n++
            return <span className="char" key={ci} style={style}>{ch}</span>
          })}
          {wi < arr.length - 1 ? ' ' : ''}
        </span>
      ))}
    </>
  )
}

export default function Hero() {
  const root = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const reduced = prefersReducedMotion()
    const field = createHeroField(canvas.current!, { reduced })
    field.start()

    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? field.start() : field.stop()))
    io.observe(root.current!)

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: root.current,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => field.setProgress(self.progress),
      })
      if (reduced) return

      const intro = gsap.timeline({ defaults: { ease: 'expo.out' } })
      intro
        .from('.hero .char', { yPercent: 110, rotate: 6, opacity: 0, duration: 1.2, stagger: 0.022 }, 0.15)
        .from('.hero-eyebrow, .hero-sub, .hero-ctas, .hero-meta', { y: 24, opacity: 0, duration: 1, stagger: 0.08 }, 0.6)
        .from('.hero-canvas', { opacity: 0, duration: 1.6, ease: 'power2.out' }, 0)

      const out = gsap.timeline({
        scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: true },
      })
      out
        .to('.hero-line-1', { xPercent: -8, opacity: 0.07, ease: 'none' }, 0)
        .to('.hero-line-2', { xPercent: 8, opacity: 0.07, ease: 'none' }, 0)
        .to('.hero-sub, .hero-ctas, .hero-eyebrow', { y: -40, opacity: 0, ease: 'none' }, 0)
        .to('.hero-state-net', { opacity: 0, ease: 'none' }, 0.2)
        .fromTo('.hero-state-lens', { opacity: 0 }, { opacity: 1, ease: 'none' }, 0.35)
        .fromTo('.hero-handoff', { opacity: 0, y: 30 }, { opacity: 1, y: 0, ease: 'none' }, 0.45)
    }, root)

    return () => {
      ctx.revert()
      io.disconnect()
      field.destroy()
    }
  }, [])

  return (
    <section className="hero" ref={root} aria-labelledby="hero-title">
      <div className="hero-sticky">
        <canvas className="hero-canvas" ref={canvas} aria-hidden="true" />
        <div className="hero-glow" aria-hidden="true" />
        <div className="wrap hero-content">
          <p className="eyebrow hero-eyebrow">{profile.location} · IT, photography &amp; private bartending</p>
          <h1 id="hero-title" className="display hero-title">
            <span className="hero-line hero-line-1"><Letters text="Tech, lens & bar." /></span>
            <span className="hero-line hero-line-2"><Letters text="Done properly." gradient /></span>
          </h1>
          <p className="hero-sub">
            I'm Tharusha Fernando, an IT specialist in Rome. I set up networks, build PCs and websites, photograph
            people and events, and run the bar at private parties. Every job gets the same engineer's attention to detail.
          </p>
          <div className="hero-ctas">
            <button className="btn btn-primary" onClick={() => bookService()}>
              Book a service <ArrowRight />
            </button>
            <button className="btn btn-ghost" onClick={() => scrollToId('work')}>See the work</button>
          </div>
        </div>
        <div className="hero-meta wrap" aria-hidden="true">
          <span className="hero-state hero-state-net">● NETWORK / 130 NODES</span>
          <span className="hero-state hero-state-lens">● APERTURE / f1.8</span>
          <span className="hero-scroll">Scroll</span>
        </div>
        <p className="hero-handoff display" aria-hidden="true">
          From packets <span className="dim">to</span> portraits.
        </p>
      </div>
    </section>
  )
}
