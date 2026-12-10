import { useEffect } from 'react'
import Nav from './components/Nav'
import Hero from './components/Hero'
import Services from './components/Services'
import Bento from './components/Bento'
import Gallery from './components/Gallery'
import Booking from './components/Booking'
import Footer from './components/Footer'
import { initSmoothScroll, gsap, ScrollTrigger, prefersReducedMotion, scrollToId } from './lib/motion'
import { bookService } from './lib/events'
import { serviceById, type ServiceId } from './data/services'

export default function App() {
  useEffect(() => {
    initSmoothScroll()
    // Deep links from other pages (e.g. tools.html): index.html?service=bar#contact
    // scrolls to the booking section with that service preselected.
    const hash = window.location.hash.slice(1)
    let deepLink: number | undefined
    if (hash === 'contact' || hash === 'book') {
      const id = new URLSearchParams(window.location.search).get('service')
      deepLink = window.setTimeout(() => bookService(id && serviceById(id) ? (id as ServiceId) : undefined), 350)
    } else if (hash && /^[\w-]+$/.test(hash)) {
      // e.g. index.html#services from tools.html: wait for layout, then scroll.
      deepLink = window.setTimeout(() => scrollToId(hash), 350)
    }
    if (prefersReducedMotion()) return () => window.clearTimeout(deepLink)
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
      window.clearTimeout(deepLink)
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
