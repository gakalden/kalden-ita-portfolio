import { drawFlag } from '/home/flag.js';
const home = document.querySelector('#home');
const canvas = home.querySelector('canvas');
const ctx = canvas.getContext('2d');
let sunriseStart;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const links = [...home.querySelectorAll('[data-x]')];
const points = links.map(link => [Number(link.dataset.x),Number(link.dataset.y)]);
points.push([.48,.38],[.62,.57],[.14,.44],[.87,.31],[.84,.61]);
const edges = [[0,1],[0,8],[0,6],[1,2],[2,3],[3,1],[1,6],[6,4],[4,8],[6,7],[7,3],[2,9],[9,10],[10,7],[2,5],[5,7]];
let pointer;
let width = 0;
let height = 0;
function network(time) {
  if (!home.hidden && width && height) {
    ctx.clearRect(0,0,width,height);
    const positions = points.map(([x,y], i) => {
      const px = x*width, py = y*height;
      const distance = pointer ? Math.hypot(pointer.x-px,pointer.y-py) : Infinity;
      const pull = reduced.matches ? 0 : Math.max(0,1-distance/240)*.20;
      const driftX = reduced.matches ? 0 : Math.sin(time/2100+i)*8;
      const driftY = reduced.matches ? 0 : Math.cos(time/2450+i)*8;
      return [px+driftX+(pointer ? (pointer.x-px)*pull : 0),py+driftY+(pointer ? (pointer.y-py)*pull : 0)];
    });
    if (sunriseStart === undefined) sunriseStart=time;
    const progress = Math.min(1,Math.max(0,(time-sunriseStart)/1900));
    const fillSun = drawFlag(ctx,width,height,reduced.matches?1:1-Math.pow(1-progress,3),positions);
    edges.forEach(([a,b]) => {
      const [x,y] = positions[a], [u,v] = positions[b];
      const near = pointer && Math.min(Math.hypot(pointer.x-x,pointer.y-y),Math.hypot(pointer.x-u,pointer.y-v)) < 100;
      ctx.strokeStyle = near ? '#343434' : '#a9a9a5';
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(u,v); ctx.stroke();
      if (!reduced.matches) {
        const t = (time/2800+a*.17+b*.11)%1;
        ctx.fillStyle = '#424242';
        ctx.beginPath(); ctx.arc(x+(u-x)*t,y+(v-y)*t,1.5,0,Math.PI*2); ctx.fill();
      }
    });
    fillSun();
    positions.forEach(([x,y], i) => {
      if (links[i]) {
        links[i].style.left = x+'px';
        links[i].style.top = y+'px';
      } else {
        ctx.fillStyle = '#585858';
        ctx.beginPath(); ctx.arc(x,y,2,0,Math.PI*2); ctx.fill();
      }
    });
  }
}
function layoutHome() {
  if (home.hidden) return;
  width = home.clientWidth; height = home.clientHeight;
  const scale = Math.min(devicePixelRatio,2);
  canvas.width = width*scale; canvas.height = height*scale;
  ctx.setTransform(scale,0,0,scale,0,0);
  network(performance.now());
}
new ResizeObserver(layoutHome).observe(home);
home.addEventListener('pointermove', event => {
  const bounds = home.getBoundingClientRect();
  pointer = {x:event.clientX-bounds.left,y:event.clientY-bounds.top};
});
home.addEventListener('pointerleave', () => { pointer = undefined; });
function animate(time) {
  if (!home.hidden && !document.hidden && width && height) {
    if (!reduced.matches) network(time);
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

document.querySelector('#contact-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const status = document.querySelector('#contact-status');
  if (button.disabled) return;
  button.disabled = true;
  status.textContent = 'Sending…';
  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new FormData(form)
    });
    if (!response.ok) throw new Error('Submission failed');
    form.reset();
    status.textContent = 'Message sent. Thanks for reaching out.';
  } catch {
    status.textContent = 'Your message could not be sent. Please try again.';
  } finally {
    button.disabled = false;
  }
});

import { enter, leave, warm } from '/collage/player.js';


const pages = Array.from(document.querySelectorAll('[data-page]'));
let activePage;
let transition = 0;
let morph;
let lastDot;
const musicNode = document.querySelector('.network-links a[href="/collage/"]');
musicNode.addEventListener('pointerenter',warm,{once:true});
musicNode.addEventListener('focus',warm,{once:true});
if ('requestIdleCallback' in window) requestIdleCallback(warm,{timeout:2200});
else setTimeout(warm,600);

function destination(url) {
  if (url.pathname.startsWith('/collage') || url.hash === '#music') return 'music';
  const name = url.hash.slice(1);
  return pages.some(p=>p.id===name) ? name : 'home';
}
function show(page,focus) {
  for (const section of pages) section.hidden = section.id !== page;
  if (page === 'home') {
    if (activePage) home.classList.add('returning');
    layoutHome();
  }
  activePage = page;
  document.title = page === 'music' ? 'Disc Studies — Digital Music Collage' : 'Kalden Gagyapontsang — ITA Portfolio';
  window.scrollTo(0,0);
  if (focus) {
    const heading = document.querySelector('#'+page+' h1, #'+page+' h2');
    if (heading) {heading.tabIndex=-1; heading.focus({preventScroll:true});}
  }
}
async function change(url,origin,push) {
  const page = destination(url);
  if (push) history.pushState({},'',url);
  const turn = ++transition;
  morph?.skipTransition();
  if (page === 'music') enter();
  if (!activePage || reduced.matches || page === activePage || !document.startViewTransition) {
    if (page !== 'music') leave();
    show(page, Boolean(activePage));
    return;
  }
  const back = page === 'home';
  const point = (back ? lastDot : origin) || origin || lastDot || {x:innerWidth/2,y:innerHeight/2};
  const at = point.x+'px '+point.y+'px';
  const radius = Math.hypot(Math.max(point.x,innerWidth-point.x),Math.max(point.y,innerHeight-point.y));
  const clip = size => 'circle('+size+'px at '+at+')';
  const current = document.startViewTransition(() => {
    if (turn !== transition) return;
    if (page !== 'music') leave();
    show(page,true);
  });
  morph = current;
  try {
    await current.ready;
    const root = document.documentElement;
    const options = {duration:620,easing:'cubic-bezier(.32,.04,.16,1)',fill:'both'};
    root.animate(back ? [{clipPath:clip(radius)},{clipPath:clip(4)}] : [{clipPath:clip(4)},{clipPath:clip(radius)}],
      {...options,pseudoElement:back?'::view-transition-old(root)':'::view-transition-new(root)'});
    root.animate(back ? [{transformOrigin:at,transform:'scale(1.13)'},{transformOrigin:at,transform:'scale(1)'}] : [{transformOrigin:at,transform:'scale(1)'},{transformOrigin:at,transform:'scale(1.13)'}],
      {...options,transformOrigin:at,pseudoElement:back?'::view-transition-new(root)':'::view-transition-old(root)'});
    await current.finished;
  } catch { /* Superseded navigation skips its snapshots. */ }

}
document.addEventListener('click', event => {
  const a = event.target.closest('a[href]');
  if (!a || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || a.target==='_blank') return;
  const url = new URL(a.href);
  if (url.origin !== location.origin || !['/','/collage/','/collage/index.html'].includes(url.pathname)) return;
  event.preventDefault();
  const rect = a.getBoundingClientRect();
  let origin = {x:rect.left+rect.width/2,y:rect.top+rect.height/2};
  if (a.matches('.network-links a')) {origin.x=rect.left+14;lastDot=origin;}
  else if (destination(url)==='home' && lastDot) origin=lastDot;
  change(url,origin,true);
});
window.addEventListener('popstate',() => change(new URL(location.href),null,false));
change(new URL(location.href),null,false);
