export type ProofPhoto = { name: string; src: string; w: number; h: number }
export type ProofMeta = { title: string; photographer: string; client: string; message: string; maxPicks: number; id: string }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** A single, offline HTML file: images inlined as data URLs, no external requests. */
export function proofingHtml(meta: ProofMeta, photos: ProofPhoto[]) {
  const data = JSON.stringify({ meta, photos }).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, '')
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(meta.title)} · Proofing</title>
<style>
:root{--bg:#0a0a0c;--panel:#14161a;--line:rgba(255,255,255,.09);--text:#f5f5f7;--muted:#a1a1aa;--amber:#ffb547}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Inter","Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
header{position:sticky;top:0;z-index:5;background:rgba(10,10,12,.88);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border-bottom:1px solid var(--line);padding:14px clamp(16px,4vw,40px);display:flex;flex-wrap:wrap;gap:10px 20px;align-items:center}
h1{font-size:20px;margin:0;letter-spacing:-.02em}.sub{color:var(--muted);font-size:13px;margin:0}
.count{margin-left:auto;font-variant-numeric:tabular-nums;color:var(--amber);font-weight:600}
button{font:inherit;color:inherit;cursor:pointer}
.btn{border:1px solid var(--line);background:rgba(255,255,255,.05);padding:8px 14px;border-radius:999px;font-size:13.5px}
.btn:hover{border-color:rgba(255,255,255,.3)}.btn.on{background:var(--amber);color:#1a1100;border-color:var(--amber)}
.intro{padding:18px clamp(16px,4vw,40px) 0;color:var(--muted);max-width:780px}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;padding:18px clamp(16px,4vw,40px) 60px}
.card{position:relative;background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:hidden;transition:border-color .2s}
.card.sel{border-color:var(--amber);box-shadow:0 0 0 1px var(--amber)}
.card img{display:block;width:100%;aspect-ratio:1;object-fit:cover;cursor:zoom-in;background:#1b1d22}
.meta{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px}
.name{font:12px ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.star{border:0;background:none;font-size:22px;line-height:1;color:#555;padding:2px 4px}.sel .star{color:var(--amber)}
.hide{display:none!important}
#lb{position:fixed;inset:0;background:rgba(0,0,0,.94);display:none;align-items:center;justify-content:center;z-index:10}
#lb.open{display:flex}#lb img{max-width:92vw;max-height:84vh;border-radius:8px}
#lb .bar{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);display:flex;gap:10px;align-items:center;background:rgba(20,22,26,.9);padding:8px 12px;border-radius:999px;border:1px solid var(--line)}
#lb .x{position:fixed;top:16px;right:16px}
.toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:var(--amber);color:#1a1100;padding:10px 16px;border-radius:999px;font-weight:600;opacity:0;transition:opacity .3s;pointer-events:none}
.toast.show{opacity:1}
footer{color:#6b6b75;font-size:12px;text-align:center;padding:0 0 30px}
</style>
</head>
<body>
<header>
  <div><h1>${esc(meta.title)}</h1><p class="sub">${esc([meta.client && 'For ' + meta.client, meta.photographer && 'by ' + meta.photographer, photos.length + ' photos'].filter(Boolean).join(' · '))}</p></div>
  <span class="count" id="count"></span>
  <button class="btn" id="only">Show selected</button>
  <button class="btn" id="copy">Copy selection</button>
  <button class="btn" id="dl">Download list</button>
  <button class="btn" id="clear">Clear</button>
</header>
${meta.message ? `<p class="intro">${esc(meta.message)}</p>` : ''}
<p class="intro">Tap ☆ to pick your favourites (they're saved in this browser), then press <b>Copy selection</b> and paste the list in a message.</p>
<main id="grid"></main>
<div id="lb" role="dialog" aria-modal="true"><button class="btn x" id="lbx">Close ✕</button><img id="lbi" alt=""><div class="bar"><button class="btn" id="prev">←</button><span class="name" id="lbn"></span><button class="btn" id="lbs">☆ Pick</button><button class="btn" id="next">→</button></div></div>
<div class="toast" id="toast"></div>
<footer>Proofing gallery · images are low-resolution previews.</footer>
<script id="data" type="application/json">${data}</script>
<script>
(function(){
var D=JSON.parse(document.getElementById('data').textContent),P=D.photos,M=D.meta,KEY='proof-'+M.id;
var sel=new Set();try{JSON.parse(localStorage.getItem(KEY)||'[]').forEach(function(n){sel.add(n)})}catch(e){}
var grid=document.getElementById('grid'),only=false,cur=0;
function save(){try{localStorage.setItem(KEY,JSON.stringify(Array.from(sel)))}catch(e){}}
function toast(t){var el=document.getElementById('toast');el.textContent=t;el.classList.add('show');setTimeout(function(){el.classList.remove('show')},1800)}
function toggle(n){if(sel.has(n))sel.delete(n);else{if(M.maxPicks>0&&sel.size>=M.maxPicks){toast('You can pick up to '+M.maxPicks+' photos');return}sel.add(n)}save();render()}
P.forEach(function(p,i){var c=document.createElement('div');c.className='card';c.dataset.name=p.name;
var img=document.createElement('img');img.src=p.src;img.alt=p.name;img.loading='lazy';img.onclick=function(){open(i)};
var m=document.createElement('div');m.className='meta';var nm=document.createElement('span');nm.className='name';nm.textContent=p.name;nm.title=p.name;
var b=document.createElement('button');b.className='star';b.setAttribute('aria-label','Pick '+p.name);b.onclick=function(){toggle(p.name)};
m.appendChild(nm);m.appendChild(b);c.appendChild(img);c.appendChild(m);grid.appendChild(c)});
function render(){Array.prototype.forEach.call(grid.children,function(c){var s=sel.has(c.dataset.name);c.classList.toggle('sel',s);c.querySelector('.star').textContent=s?'★':'☆';c.querySelector('.star').setAttribute('aria-pressed',s);c.classList.toggle('hide',only&&!s)});
document.getElementById('count').textContent=sel.size+(M.maxPicks>0?' / '+M.maxPicks:'')+' selected';
document.getElementById('only').classList.toggle('on',only);if(lb.classList.contains('open'))lbUpdate()}
function list(){return P.filter(function(p){return sel.has(p.name)}).map(function(p){return p.name})}
function text(){return (M.title+(M.client?' - '+M.client:'')+'\\nSelected ('+sel.size+'):\\n'+list().join('\\n'))}
document.getElementById('only').onclick=function(){only=!only;render()};
document.getElementById('clear').onclick=function(){if(sel.size&&confirm('Clear all picks?')){sel.clear();save();render()}};
document.getElementById('copy').onclick=function(){if(!sel.size){toast('Pick some photos first');return}var t=text();(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){toast('Selection copied')},function(){prompt('Copy your selection:',list().join(', '))})};
document.getElementById('dl').onclick=function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text()],{type:'text/plain'}));a.download='selection.txt';a.click()};
var lb=document.getElementById('lb');
function open(i){cur=i;lb.classList.add('open');lbUpdate()}
function lbUpdate(){var p=P[cur];document.getElementById('lbi').src=p.src;document.getElementById('lbn').textContent=p.name;document.getElementById('lbs').textContent=sel.has(p.name)?'★ Picked':'☆ Pick';document.getElementById('lbs').classList.toggle('on',sel.has(p.name))}
function step(d){cur=(cur+d+P.length)%P.length;lbUpdate()}
document.getElementById('lbx').onclick=function(){lb.classList.remove('open')};
document.getElementById('prev').onclick=function(){step(-1)};document.getElementById('next').onclick=function(){step(1)};
document.getElementById('lbs').onclick=function(){toggle(P[cur].name)};
document.addEventListener('keydown',function(e){if(!lb.classList.contains('open'))return;if(e.key==='Escape')lb.classList.remove('open');if(e.key==='ArrowLeft')step(-1);if(e.key==='ArrowRight')step(1);if(e.key==='s'||e.key===' '){e.preventDefault();toggle(P[cur].name)}});
render();
})();
</script>
</body>
</html>`
}
