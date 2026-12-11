import { drawFlag } from '/home/flag.js';
const home = document.querySelector('#home');
const canvas = home.querySelector('canvas');
const ctx = canvas.getContext('2d');
let sunriseStart;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const destinations = [...home.querySelectorAll('.network-links a')];
// First six points anchor links. The smaller junctions can move independently.
const wideNetwork = {
  points: [[.17,.32],[.42,.21],[.73,.28],[.45,.53],[.22,.56],[.71,.48],
           [.31,.39],[.57,.32],[.61,.57],[.84,.39],[.12,.48],[.29,.19]],
  edges: [[0,11],[11,1],[0,6],[11,6],[1,6],[1,7],[6,7],[7,2],[2,9],[9,5],
          [7,5],[5,8],[8,3],[7,3],[6,3],[3,4],[6,4],[4,10],[10,0]]
};
const narrowNetwork = {
  points: [[.14,.26],[.55,.19],[.12,.41],[.55,.35],[.19,.60],[.59,.54],
           [.40,.31],[.41,.50],[.78,.44],[.27,.17],[.46,.62]],
  edges: [[0,9],[9,1],[0,6],[1,6],[0,2],[6,2],[6,3],[1,3],[2,7],[3,7],
          [7,4],[4,10],[10,5],[7,5],[5,8],[8,3],[2,4]]
};
let pointer;
home.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || reduced.matches) return;
  const bounds = home.getBoundingClientRect();
  pointer = [event.clientX-bounds.left,event.clientY-bounds.top];
});
home.addEventListener('pointerleave', () => { pointer = undefined; });

function positionNetwork(width,height) {
  const {points,edges} = width < 680 ? narrowNetwork : wideNetwork;
  const anchors = points.map(([x,y]) => [x*width,y*height]);
  const widths = destinations.map(link => link.offsetWidth);
  const offsets = anchors.map(() => [0,0]);
  destinations.forEach((link,i) => {
    link.style.left = anchors[i][0]+'px';
    link.style.top = anchors[i][1]+'px';
  });
  return time => {
    const active = destinations.findIndex(a => a.matches(':hover,:focus-visible'));
    const mask = new Path2D();
    mask.rect(0,0,width,height);
    const nodes = anchors.map(([x,y],i) => {
      const dx = pointer ? pointer[0]-x : 0;
      const dy = pointer ? pointer[1]-y : 0;
      const pull = .075*Math.max(0,1-Math.hypot(dx,dy)/160);
      const offset = offsets[i];
      if (!reduced.matches) {
        offset[0] += (2*Math.sin(time/2300+i*2)+dx*pull-offset[0])*.09;
        offset[1] += (2*Math.cos(time/2700+i*3)+dy*pull-offset[1])*.09;
      }
      x += offset[0];
      y += offset[1];
      if (destinations[i]) {
        destinations[i].style.translate = offset[0]+'px '+offset[1]+'px';
        mask.rect(x+10,y-12,widths[i]-12,i===2 ? 38 : 24);
      }
      return [x,y];
    });
    ctx.save();
    ctx.clip(mask,'evenodd');
    ctx.lineWidth = .85;
    edges.forEach(([a,b],i) => {
      const [x,y] = nodes[a], [u,v] = nodes[b];
      const lit = active===a || active===b;
      ctx.strokeStyle = lit ? '#222' : '#23232b55';
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(u,v);
      ctx.stroke();
      if (!reduced.matches && lit) {
        let t = (time/1900+i*.37)%1;
        if (active===b) t=1-t;
        ctx.fillStyle = '#333';
        ctx.beginPath();
        ctx.arc(x+(u-x)*t,y+(v-y)*t,1.8,0,2*Math.PI);
        ctx.fill();
      }
    });
    ctx.fillStyle='#444';
    for (const [x,y] of nodes.slice(destinations.length)) {
      ctx.beginPath();
      ctx.arc(x,y,2.2,0,2*Math.PI);
      ctx.fill();
    }
    ctx.restore();
  };
}
let frame;
function layoutHome() {
  cancelAnimationFrame(frame);
  if (home.hidden) return;
  const width = home.clientWidth, height = home.clientHeight;
  const scale = Math.min(devicePixelRatio,2);
  canvas.width = width*scale;
  canvas.height = height*scale;
  ctx.setTransform(scale,0,0,scale,0,0);
  const paintNetwork = positionNetwork(width,height);
  sunriseStart ??= performance.now();
  function paint(time) {
    if (home.hidden) return;
    const progress = reduced.matches ? 1 : Math.min(1, (time-sunriseStart)/1900);
    ctx.clearRect(0,0,width,height);
    drawFlag(ctx,width,height,1-Math.pow(1-progress,3));
    paintNetwork(time);
    if (!reduced.matches) frame = requestAnimationFrame(paint);
  }
  paint(performance.now());
}
new ResizeObserver(layoutHome).observe(home);
reduced.addEventListener('change',layoutHome);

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
  document.title = page === 'music' ? 'Disc Studies — Kalden Gagyapontsang' : 'Kalden Gagyapontsang — ITA Portfolio';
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

// Keep the full introduction available below the map and at its own URL.
const welcome = document.querySelector('#about .about').cloneNode(true);
welcome.classList.add('welcome');
home.after(welcome);
