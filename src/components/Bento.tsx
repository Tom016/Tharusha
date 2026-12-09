import { stack, certs } from '../data/credentials'
import { profile } from '../data/profile'
import { external } from '../lib/links'
import { ArrowUpRight, Pin } from './Icons'
import './Bento.css'

function track(e: React.PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
}

export default function Bento() {
  return (
    <section id="about" className="section bento-section" aria-labelledby="about-title">
      <div className="wrap">
        <p className="eyebrow reveal">About</p>
        <h2 id="about-title" className="display h2 reveal">
          An engineer's habits,<br /><span className="dim">applied to everything.</span>
        </h2>
        <p className="lead reveal bento-lead">
          I'm finishing a BSc in Information Technology and running a homelab that mirrors a small company network.
          The habits I learned there, like planning, documenting and testing before handing anything over, carry into
          every shoot and every event I work.
        </p>

        <div className="bento">
          <article className="tile t-lab glass reveal" onPointerMove={track}>
            <p className="tile-kicker">Homelab · 2026 to present</p>
            <h3 className="tile-title">A corporate network, running at home.</h3>
            <ul className="lab-list">
              <li><span>Proxmox VE</span> Linux and Windows VMs on one hypervisor</li>
              <li><span>Active Directory</span> Users, Group Policy, DNS and DHCP</li>
              <li><span>Pi-hole</span> Network-wide ad and tracker blocking</li>
              <li><span>Reverse proxy</span> Secure access to internal services</li>
            </ul>
            <div className="lab-diagram" aria-hidden="true">
              {['WAN', 'FW', 'PROXY', 'AD', 'DNS', 'VM'].map((n, i) => (
                <span key={n} style={{ animationDelay: `${i * 0.25}s` }}>{n}</span>
              ))}
            </div>
          </article>

          <article className="tile t-stat glass reveal" data-delay="0.05" onPointerMove={track}>
            <p className="tile-kicker">Freelance web</p>
            <p className="stat">2022</p>
            <p className="tile-text">Building and shipping client sites since then, from wireframe to live domain.</p>
          </article>

          <article className="tile t-edu glass reveal" data-delay="0.1" onPointerMove={track}>
            <p className="tile-kicker">Education</p>
            <h3 className="tile-title sm">BSc Information Technology</h3>
            <p className="tile-text">University of New York in Prague · graduating 2026</p>
          </article>

          <article className="tile t-certs glass reveal" onPointerMove={track}>
            <p className="tile-kicker">Certifications</p>
            <ul className="cert-list">
              {certs.map((c) => (
                <li key={c.name}><strong>{c.name}</strong><span>{c.status}</span></li>
              ))}
            </ul>
          </article>

          <article className="tile t-net glass reveal" data-delay="0.05" onPointerMove={track}>
            <p className="tile-kicker">Network design project</p>
            <h3 className="tile-title sm">Segmented small-business network</h3>
            <p className="tile-text">Departments isolated with VLANs and traffic controlled with ACLs, designed in Cisco Packet Tracer.</p>
          </article>

          <article className="tile t-bar glass reveal amber" data-delay="0.1" onPointerMove={track}>
            <p className="tile-kicker">Hospitality</p>
            <h3 className="tile-title sm">Calm under pressure.</h3>
            <p className="tile-text">Professional bartending training means I'm used to busy rooms, clear communication and happy guests.</p>
          </article>

          <article className="tile t-stack glass reveal" onPointerMove={track}>
            <p className="tile-kicker">Toolkit</p>
            <div className="marquee" aria-label={stack.join(', ')}>
              <div className="marquee-track" aria-hidden="true">
                {[...stack, ...stack].map((s, i) => <span key={i}>{s}</span>)}
              </div>
            </div>
          </article>

          <a className="tile t-loc glass reveal" data-delay="0.05" onPointerMove={track} href={profile.links.linkedin} {...external}>
            <p className="tile-kicker"><Pin className="ico" /> Based in</p>
            <h3 className="tile-title sm">{profile.location}</h3>
            <p className="tile-text link-row">Full CV on LinkedIn <ArrowUpRight className="ico" /></p>
          </a>
        </div>
      </div>
    </section>
  )
}
