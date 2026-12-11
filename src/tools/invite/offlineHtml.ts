import css from './invite.css?raw'
import { SITE_URL } from '../../../site.config'
import {
  buildIcs,
  fileSlug,
  formatDate,
  formatRange,
  formatTime,
  googleCalendarLink,
  mapsLinks,
  paintCss,
  paintFor,
  phoneDigits,
  shortDate,
  THEMES,
  themeVars,
  tzCity,
  VIRAL,
  type Invite,
} from './model'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/**
 * A single self-contained HTML invitation: same look as the guest view, with a live countdown,
 * maps and calendar buttons and the WhatsApp / email RSVP form. No external requests except the
 * links the guest taps.
 */
export function offlineInviteHtml(inv: Invite, link: string) {
  const t = THEMES[inv.theme]
  const vars = Object.entries({
    ...themeVars(t),
    '--font-display': "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter Tight', 'Segoe UI', sans-serif",
    '--font-body': "-apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif",
    '--font-mono': "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    '--ease': 'cubic-bezier(0.22, 1, 0.36, 1)',
  })
    .map(([k, v]) => `${k}:${v}`)
    .join(';')
  const paint = paintFor(inv)
  const maps = mapsLinks(inv)
  const site = SITE_URL.replace(/\/+$/, '')
  const email = inv.contact.kind === 'email'
  const ics = buildIcs(inv, link)

  const data = JSON.stringify({
    start: inv.start,
    end: inv.end ?? inv.start + 4 * 3600e3,
    head: [`RSVP · ${inv.title}`, `${shortDate(inv.start, inv.tz)} · ${formatTime(inv.start, inv.tz)}`],
    title: inv.title,
    email,
    to: email ? inv.contact.value.trim() : phoneDigits(inv.contact.value),
    host: inv.host || 'the host',
    ics,
    icsName: `${fileSlug(inv.title)}.ics`,
  })
    .replace(/</g, '\\u003c')
    .replace(/[\u2028\u2029]/g, '')

  const bg = paint
    ? `<div class="inv-bg-paint" style="background:${esc(paintCss(paint))}"></div><div class="inv-orb a" style="background:${esc(paint.glows[0])}"></div><div class="inv-orb b" style="background:${esc(paint.glows[1])}"></div>`
    : `<div class="inv-bg-photo" style="background-image:url('${inv.photo}')"></div><div class="inv-bg-scrim"></div>`

  const where =
    inv.venue || inv.address || inv.dress
      ? `<div class="inv-where">${
          inv.venue || inv.address
            ? `<div class="inv-venue"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/></svg><div>${
                inv.venue ? `<p class="inv-venue-name">${esc(inv.venue)}</p>` : ''
              }${inv.address ? `<p class="inv-venue-addr">${esc(inv.address)}</p>` : ''}</div></div>`
            : ''
        }${inv.dress ? `<p class="inv-dress"><span>Dress code</span>${esc(inv.dress)}</p>` : ''}</div>`
      : ''

  const rsvp = inv.contact.value
    ? `<form class="inv-rsvp" id="rsvp" novalidate>
  <p class="inv-section-h">RSVP</p>
  <label class="inv-field"><span>Your name</span><input id="name" maxlength="60" autocomplete="name" placeholder="First and last name"></label>
  <p class="inv-err" id="err" hidden>Add your name so the host knows who is coming.</p>
  <div class="inv-status" role="radiogroup" aria-label="Are you coming?">
    <button type="button" role="radio" aria-checked="true" class="on" data-s="going">Going</button>
    <button type="button" role="radio" aria-checked="false" data-s="maybe">Maybe</button>
    <button type="button" role="radio" aria-checked="false" data-s="no">Can’t Make It</button>
  </div>
  <div class="inv-plus" id="plusrow"><span>Bringing guests</span><div class="inv-stepper"><button type="button" id="minus" aria-label="One guest fewer" disabled>−</button><output id="plus" aria-live="polite">+0</output><button type="button" id="more" aria-label="One more guest">+</button></div></div>
  <label class="inv-field"><span>Quick note <i>optional</i></span><textarea id="note" rows="2" maxlength="280" placeholder="Allergies, arriving late, song requests…"></textarea></label>
  <button type="submit" class="inv-btn primary wide">Send RSVP ${email ? 'by email' : 'on WhatsApp'}</button>
  <p class="inv-fine">Opens ${email ? 'your email app' : 'WhatsApp'} with your reply ready to send to ${esc(inv.host || 'the host')}.</p>
</form>`
    : `<p class="inv-rsvp-missing">Reply to the host directly.</p>`

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="theme-color" content="${t.light ? '#efe9de' : '#08080b'}">
<title>${esc(inv.title)} · You’re invited</title>
<style>
*{box-sizing:border-box}html,body{margin:0;background:${t.light ? '#efe9de' : '#060609'}}
body{font:15px/1.5 var(--font-body);-webkit-font-smoothing:antialiased}
:root{${vars}}
${css}
</style>
</head>
<body>
<main class="inv-stage is-full${t.light ? ' is-light' : ''}">
<div class="inv-bg" aria-hidden="true">${bg}<div class="inv-grain"></div></div>
<article class="inv-card${t.serif ? ' serif' : ''}">
  <p class="inv-eyebrow">You’re invited</p>
  <h1 class="inv-title">${esc(inv.title)}</h1>
  ${inv.host ? `<p class="inv-host">Hosted by ${esc(inv.host)}</p>` : ''}
  <div class="inv-when"><p class="inv-date">${esc(formatDate(inv.start, inv.tz))}</p><p class="inv-time">${esc(formatRange(inv))}<span class="inv-tz"> ${esc(tzCity(inv.tz))} time</span></p></div>
  <div id="count"></div>
  ${where}
  <div class="inv-actions">
    ${maps ? `<a class="inv-btn" id="dir" href="${esc(maps.googleDirections)}" data-apple="${esc(maps.appleDirections)}" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 21 3l-8 18-2-8z"/></svg>Directions</a>` : ''}
    <button type="button" class="inv-btn" id="ics"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M12 13v5M9.5 15.5h5"/></svg>Add to Calendar</button>
  </div>
  <p class="inv-alt">${maps ? `<a href="${esc(maps.google)}" target="_blank" rel="noopener noreferrer">Google Maps</a> · <a href="${esc(maps.apple)}" target="_blank" rel="noopener noreferrer">Apple Maps</a> · ` : ''}<a href="${esc(googleCalendarLink(inv, link))}" target="_blank" rel="noopener noreferrer">Google Calendar</a></p>
  ${rsvp}
  <footer class="inv-viral"><span>${esc(VIRAL.lead)}</span><a href="${esc(site)}/index.html#services" target="_blank" rel="noopener">${esc(VIRAL.cta)}</a></footer>
</article>
</main>
<script>
(function(){
var D=${data};
var $=function(id){return document.getElementById(id)};
var pad=function(n){return String(n).padStart(2,'0')};
function tick(){
  var now=Date.now(),el=$('count');
  if(now>=D.end){el.className='';el.innerHTML='<p class="inv-over">This event has ended. Thanks for coming.</p>';return}
  if(now>=D.start){el.className='';el.innerHTML='<p class="inv-live"><span class="inv-live-dot"></span>Happening now</p>';return}
  var r=Math.floor((D.start-now)/1000),d=Math.floor(r/86400);r-=d*86400;var h=Math.floor(r/3600);r-=h*3600;var m=Math.floor(r/60),s=r-m*60;
  el.className='inv-count';el.setAttribute('role','timer');
  el.innerHTML=[[d,d===1?'day':'days'],[pad(h),'hrs'],[pad(m),'min'],[pad(s),'sec']].map(function(x){return '<div class="inv-tile"><b>'+x[0]+'</b><span>'+x[1]+'</span></div>'}).join('');
}
tick();setInterval(tick,1000);
var dir=$('dir');if(dir&&/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent))dir.href=dir.getAttribute('data-apple');
$('ics').onclick=function(){var b=new Blob([D.ics],{type:'text/calendar;charset=utf-8'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=D.icsName;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},4000)};
var f=$('rsvp');if(!f)return;
var status='going',plus=0,L={going:'Going',maybe:'Maybe',no:'Can\\u2019t Make It'},E={going:'\\u2705 Going',maybe:'\\ud83e\\udd14 Maybe',no:'\\u274c Can\\u2019t make it'};
var btns=f.querySelectorAll('[data-s]');
Array.prototype.forEach.call(btns,function(b){b.onclick=function(){status=b.getAttribute('data-s');Array.prototype.forEach.call(btns,function(x){var on=x===b;x.className=on?'on':'';x.setAttribute('aria-checked',on)});$('plusrow').hidden=status==='no'}});
function setPlus(n){plus=Math.max(0,Math.min(9,n));$('plus').textContent='+'+plus;$('minus').disabled=plus===0;$('more').disabled=plus===9}
$('minus').onclick=function(){setPlus(plus-1)};$('more').onclick=function(){setPlus(plus+1)};
f.onsubmit=function(e){
  e.preventDefault();var name=$('name').value.trim(),note=$('note').value.trim();
  $('err').hidden=!!name;$('name').setAttribute('aria-invalid',!name);if(!name)return;
  var lines=D.head.concat(['',E[status],'Name: '+name]);
  if(status!=='no')lines.push(plus>0?'Guests: me +'+plus+' ('+(plus+1)+' total)':'Guests: just me');
  if(note)lines.push('Note: '+note);
  var text=lines.join('\\n');
  if(D.email)location.href='mailto:'+D.to+'?subject='+encodeURIComponent('RSVP: '+L[status]+' \\u00b7 '+D.title)+'&body='+encodeURIComponent(text);
  else window.open('https://wa.me/'+D.to+'?text='+encodeURIComponent(text),'_blank','noopener');
};
})();
</script>
</body>
</html>
`
}
