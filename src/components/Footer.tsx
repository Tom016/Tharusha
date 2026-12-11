import { profile } from '../data/profile'
import { external } from '../lib/links'
import { scrollToId } from '../lib/motion'
import './Footer.css'

export default function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-inner">
        <p className="footer-big display">Tharusha<br /><span className="dim">Fernando.</span></p>
        <div className="footer-cols">
          <div>
            <p className="footer-h">Contact</p>
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
            <a href={`tel:+${profile.phoneE164}`}>{profile.phoneDisplay}</a>
            <span>{profile.location}</span>
          </div>
          <div>
            <p className="footer-h">Elsewhere</p>
            <a href={profile.links.instagram} {...external}>Instagram</a>
            <a href={profile.links.linkedin} {...external}>LinkedIn</a>
            <a href={profile.links.github} {...external}>GitHub</a>
            <a href={profile.links.facebook} {...external}>Facebook</a>
          </div>
          <div>
            <p className="footer-h">Site</p>
            <a href="./tools.html">Free Tools</a>
            <a href="./legal.html#privacy">Privacy</a>
            <a href="./legal.html#terms">Terms</a>
            <a href="./legal.html#refunds">Refunds</a>
          </div>
        </div>
      </div>
      <div className="wrap footer-base">
        <span>© {new Date().getFullYear()} {profile.name}</span>
        <button onClick={() => scrollToId('top')}>Back to top ↑</button>
      </div>
    </footer>
  )
}
