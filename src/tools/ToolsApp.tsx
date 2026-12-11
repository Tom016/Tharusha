import { Suspense, useEffect, useRef, useState } from 'react'
import { categories, toolById, tools, type Filter } from './registry'
import { ProProvider } from './pro/ProContext'
import ProStatus from './pro/ProStatus'
import ToolIcon from './ToolIcon'

const readHash = () => {
  const id = window.location.hash.slice(1)
  return toolById(id) ? id : null
}

export default function ToolsApp() {
  const [filter, setFilter] = useState<Filter>('all')
  const [active, setActive] = useState<string | null>(readHash)
  const [scrolled, setScrolled] = useState(false)
  const workspace = useRef<HTMLElement>(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    const onHash = () => setActive(readHash())
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('hashchange', onHash)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('hashchange', onHash)
    }
  }, [])

  // Opening a tool from a deep link scrolls it into view on first load.
  useEffect(() => {
    if (readHash()) setTimeout(() => workspace.current?.scrollIntoView({ block: 'start' }), 60)
  }, [])

  const open = (id: string) => {
    setActive(id)
    history.replaceState(null, '', `#${id}`)
    requestAnimationFrame(() => {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      workspace.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
      workspace.current?.focus({ preventScroll: true })
    })
  }

  const close = () => {
    setActive(null)
    history.replaceState(null, '', window.location.pathname + window.location.search)
  }

  const visible = tools.filter((t) => filter === 'all' || (filter === 'pro' ? t.pro || t.proExport : t.category === filter))
  const current = active ? toolById(active) : undefined

  return (
    <ProProvider>
      <a className="skip-link" href="#tools">Skip to tools</a>
      <header className={`nav tools-nav ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="nav-inner glass">
          <a href="./index.html" className="tools-back">
            <span aria-hidden="true">←</span> <span className="tools-back-long">Back to Portfolio</span>
            <span className="tools-back-short">Portfolio</span>
          </a>
          <a href="./tools.html" className="nav-logo tools-logo" onClick={(e) => { e.preventDefault(); close(); window.scrollTo({ top: 0 }) }}>
            <span className="nav-mark">TH</span>
            <span className="nav-name">Free Tools</span>
          </a>
          <span className="nav-right">
            <span className="private-badge" title="Every tool runs on your device. Files are never uploaded.">
              <span className="private-dot" aria-hidden="true" />
              <span className="badge-long">100% Browser-Based · Private</span>
              <span className="badge-short">Private</span>
            </span>
            <ProStatus />
          </span>
        </div>
      </header>

      <main id="tools">
        <section className="tools-hero wrap">
          <p className="eyebrow">Free Tools</p>
          <h1 className="display tools-title">
            Small tools, <span className="grad-text">zero uploads.</span>
          </h1>
          <p className="lead">
            Utilities I reach for every week, rebuilt to run entirely in your browser. Your photos, PDFs and passwords
            never leave your device, and nothing is tracked. <span className="amber-text">PRO</span> tools are free to try; only
            their final export needs a pass.
          </p>
        </section>

        <div className="filter-bar-wrap">
          <div className="wrap">
            <div className="filter-bar glass" role="toolbar" aria-label="Filter tools by category">
              {categories.map((c) => (
                <button
                  key={c.id}
                  className={`filter-chip ${c.id === 'pro' ? 'is-pro' : ''} ${filter === c.id ? 'on' : ''}`}
                  aria-pressed={filter === c.id}
                  onClick={() => setFilter(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <section className="wrap tool-grid" aria-label="Tools">
          {visible.map((t) => (
            <button
              key={t.id}
              className={`tool-card glass ${t.accent} ${active === t.id ? 'is-active' : ''}`}
              onClick={() => open(t.id)}
              aria-controls="workspace"
              aria-current={active === t.id ? 'true' : undefined}
            >
              <span className="tool-card-top">
                <ToolIcon d={t.icon} />
                {t.pro ? (
                  <span className="pro-badge">PRO</span>
                ) : (
                  <span className="badges">
                    <span className="free-badge">FREE</span>
                    {t.proExport && <span className="pro-badge sm">+PRO</span>}
                  </span>
                )}
              </span>
              <span className="tool-name">{t.name}</span>
              <span className="tool-blurb">{t.blurb}</span>
              <span className="tool-tech">{t.pro ? `${t.tech} · free preview` : t.tech}</span>
            </button>
          ))}
        </section>

        <section
          id="workspace"
          ref={workspace}
          tabIndex={-1}
          className={`wrap workspace-section ${current ? '' : 'is-empty'}`}
          aria-live="polite"
        >
          {current ? (
            <div className={`workspace glass ${current.accent}`}>
              <div className="workspace-head">
                <div className="workspace-title">
                  <ToolIcon d={current.icon} />
                  <div>
                    <h2 className="display">
                      {current.name} {current.pro && <span className="pro-badge">PRO</span>}
                    </h2>
                    <p>{current.blurb}</p>
                  </div>
                </div>
                <button className="ws-close" onClick={close} aria-label="Close tool">
                  ✕
                </button>
              </div>
              <Suspense fallback={<p className="ws-loading">Loading tool…</p>}>
                <current.Workspace />
              </Suspense>
            </div>
          ) : (
            <p className="workspace-placeholder">Pick a tool above to open its workspace.</p>
          )}
        </section>
      </main>

      <footer className="tools-footer wrap">
        <p>
          Built by <a href="./index.html">Tharusha Fernando</a> in Rome. Need something bigger, like a network, a PC
          build, a website or a bartender for your event? <a href="./index.html#contact">Get in touch</a>.
        </p>
        <p className="tools-footer-dim">
          © {new Date().getFullYear()} · No cookies, no analytics, no uploads. ·{' '}
          <a href="./legal.html#privacy">Privacy</a> · <a href="./legal.html#terms">Terms</a> ·{' '}
          <a href="./legal.html#refunds">Refunds</a>
        </p>
      </footer>
    </ProProvider>
  )
}
