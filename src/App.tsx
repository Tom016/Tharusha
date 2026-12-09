import { useEffect } from 'react'
import Nav from './components/Nav'
import Hero from './components/Hero'
import Services from './components/Services'
import Bento from './components/Bento'
import Gallery from './components/Gallery'
import Booking from './components/Booking'
import Footer from './components/Footer'
import { initSmoothScroll, gsap, ScrollTrigger, prefersReducedMotion } from './lib/motion'

export default function App() {
  useEffect(() => {
    initSmoothScroll()
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.reveal').forEach((el) => {
        gsap.to(el, {
          opacity: 1,
          y: 0,
          duration: 1.1,
          ease: 'expo.out',
          delay: Number(el.dataset.delay ?? 0),
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        })
      })
    })
    const refresh = () => ScrollTrigger.refresh()
    window.addEventListener('load', refresh)
    return () => {
      ctx.revert()
      window.removeEventListener('load', refresh)
    }
  }, [])

  return (
    <>
      <a className="skip-link" href="#book">Skip to booking</a>
      <Nav />
      <main id="top">
        <Hero />
        <Services />
        <Bento />
        <Gallery />
        <Booking />
      </main>
      <Footer />
    </>
  )
}
