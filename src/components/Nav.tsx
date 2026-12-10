import { useEffect, useState } from 'react'
import { scrollToId } from '../lib/motion'
import { bookService } from '../lib/events'
import './Nav.css'

const items = [
  { id: 'services', label: 'Services' },
  { id: 'about', label: 'About' },
  { id: 'work', label: 'Photography' },
  { id: 'book', label: 'Contact' },
]

export default function Nav() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault()
    setOpen(false)
    scrollToId(id)
  }

  return (
    <header className={`nav ${scrolled ? 'is-scrolled' : ''} ${open ? 'is-open' : ''}`}>
      <div className="nav-inner glass">
        <a href="#top" className="nav-logo" onClick={go('top')} aria-label="Tharusha Fernando, back to top">
          <span className="nav-mark">TH</span>
          <span className="nav-name">Tharusha Fernando</span>
        </a>
        <nav aria-label="Primary">
          <ul className="nav-links">
            {items.map((it) => (
              <li key={it.id}>
                <a href={`#${it.id}`} onClick={go(it.id)}>{it.label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <a href="./tools.html" className="nav-tools">
          Free Tools
        </a>
        <button className="btn btn-primary nav-cta" onClick={() => bookService()}>Book a service</button>
        <button
          className="nav-burger"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <span /><span />
        </button>
      </div>
      <div className="nav-sheet glass" hidden={!open}>
        {items.map((it) => (
          <a key={it.id} href={`#${it.id}`} onClick={go(it.id)}>{it.label}</a>
        ))}
        <a href="./tools.html" className="nav-sheet-tools">Free Tools <span aria-hidden="true">→</span></a>
      </div>
    </header>
  )
}
