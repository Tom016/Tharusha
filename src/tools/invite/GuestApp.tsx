import { useEffect, useMemo } from 'react'
import InviteCard, { InviteBackdrop, themeStyle } from './InviteCard'
import { decodeInvite } from './model'
import './invite.css'

/** Full-screen guest view, shown instead of the tool grid when tools.html opens with #invite=… */
export default function GuestApp() {
  const invite = useMemo(() => decodeInvite(window.location.hash), [])
  const url = window.location.href

  useEffect(() => {
    document.title = invite ? `${invite.title} · You’re invited` : 'Invite not found'
    document.documentElement.classList.add('inv-guest-root')
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta && invite) meta.setAttribute('content', invite.theme === 'editorial' ? '#efe9de' : '#08080b')
  }, [invite])

  if (!invite) {
    return (
      <main className="inv-stage is-full" style={themeStyle({ theme: 'obsidian' })}>
        <InviteBackdrop invite={{ theme: 'obsidian', backdrop: 'theme', photo: '' }} />
        <article className="inv-card inv-broken">
          <p className="inv-eyebrow">Invite</p>
          <h1 className="inv-title">This invite link looks incomplete.</h1>
          <p className="inv-host">Some apps cut long links short. Ask the host to send it again, or copy the whole link into your browser.</p>
          <div className="inv-actions">
            <a className="inv-btn primary" href="./tools.html#invite-maker">Make your own invite</a>
          </div>
        </article>
      </main>
    )
  }

  return (
    <main className={`inv-stage is-full ${invite.theme === 'editorial' ? 'is-light' : ''}`} style={themeStyle(invite)}>
      <InviteBackdrop invite={invite} />
      <a className="inv-make" href="./tools.html#invite-maker">Make your own invite</a>
      <InviteCard invite={invite} mode="guest" url={url} />
    </main>
  )
}
