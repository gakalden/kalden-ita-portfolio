import { turntable } from './reverse.js';
import artists from './artists.js';

const board = document.querySelector('.assembly');
const artLayer = board.querySelector('.artwork');
const discLayer = board.querySelector('.discs');
const trackButtons = document.querySelector('#songs');
const status = document.querySelector('#player-status');
const pause = document.querySelector('#pause');
const full = document.querySelector('#listen');
const audio = new Audio();
const volume = document.querySelector('#volume');
const deck = turntable(audio,volume);
audio.volume = Number(volume.value);
volume.oninput = () => { audio.volume = Number(volume.value); deck.volume(); };
let scratch;
let hoverTimer;
function cancelHover() {
  clearTimeout(hoverTimer);
}
let selected = 0;
const side = artists.map(() => 0);
let session = 0;
let entered = false;
let wanted = false;
let loaded = '';
let catalogRequest;
let fallback;
function closeEmbed() {
  fallback?.remove();
  fallback = undefined;
}
const metadata = new Map();
const songs = artists.flatMap(a => a.songs);
const requests = new Map();

const prints = [
  [15,40,23,62,-13],[76,24,20,64,10],[42,45,21,66,-4],
  [58,48,28,75,8],[24,60,22,56,6],[78,67,27,68,-9],
  [49,80,20,51,-12],[9,80,24,44,3],[91,51,15,44,13]
];
const placements = [
  [11,28,10,1],[33,24,8,8],[54,38,13,6],[75,14,8,4],[88,45,11,2],
  [80,77,9,9],[60,82,10,7],[38,70,9,3],[17,72,9,5]
];
const printURL = n => '/collage/art/print-' + String(n).padStart(2,'0') + '.webp';
prints.forEach(([x,y,w,h,r],i) => {
  const img = document.createElement('img');
  img.className = 'print';
  img.src = printURL(i+1);
  img.alt = '';
  img.style.cssText = '--x:'+x+'%;--y:'+y+'%;--w:'+w+'%;--h:'+h+'%;--r:'+r+'deg';
  artLayer.append(img);
});

const discs = artists.map((artist,i) => {
  const [x,y,d,print] = placements[i];
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'disc';
  btn.style.cssText = '--x:'+x+'%;--y:'+y+'%;--d:'+d+'%';
  btn.innerHTML = '<span class="platter"><img alt=""></span><span class="disc-label"></span>';
  btn.querySelector('img').src = artist.songs[0].discArt || printURL(print);
  btn.querySelector('.disc-label').textContent = artist.name;
  // Give a click priority over the hover that precedes it.
  btn.addEventListener('pointerenter', e => {
    cancelHover();
    if (entered && e.pointerType === 'mouse' && i !== selected) {
      hoverTimer = setTimeout(() => select(i), 220);
    }
  });
  btn.addEventListener('pointerleave', cancelHover);
  btn.addEventListener('pointerdown', cancelHover);
  btn.addEventListener('click', () => {
    if (i === selected && wanted) halt();
    else select(i);
  });
  btn.addEventListener('contextmenu', event => event.preventDefault());
  const angle = event => {
    const box = btn.getBoundingClientRect();
    return Math.atan2(event.clientY-box.top-box.height/2,event.clientX-box.left-box.width/2);
  };
  btn.addEventListener('pointerdown', event => {
    if (event.button !== 2 || i !== selected || audio.paused) return;
    deck.unlock();
    btn.setPointerCapture(event.pointerId);
    scratch = {angle:angle(event), last:event.timeStamp, rotation:0};
  });
  btn.addEventListener('pointermove', event => {
    if (!scratch || !btn.hasPointerCapture(event.pointerId) || !wanted) return;
    const next = angle(event);
    const delta = Math.atan2(Math.sin(next-scratch.angle),Math.cos(next-scratch.angle));
    scratch.angle = next;
    deck.move(delta,(event.timeStamp-scratch.last)/1000);
    scratch.last = event.timeStamp;
    if (delta >= 0) return;
    scratch.rotation += delta;

    btn.querySelector('.platter').style.animation = 'none';
    btn.querySelector('.platter').style.transform = 'rotate('+scratch.rotation+'rad)';
    clearTimeout(scratch.timer);
    scratch.timer = setTimeout(() => resetScratchVisual(btn),130);
  });
  function resetScratchVisual(button) {
    const platter = button.querySelector('.platter');
    platter.style.animation = '';
    platter.style.transform = '';

  }
  btn.addEventListener('lostpointercapture', () => {
    deck.stop(wanted && entered);
    clearTimeout(scratch?.timer);
    resetScratchVisual(btn);
    scratch = undefined;
  });
  discLayer.append(btn);
  return btn;
});

function jsonp(endpoint, params) {
  return new Promise((resolve,reject) => {
    const name = 'discCatalog' + Math.random().toString(36).slice(2);
    const script = document.createElement('script');
    const url = new URL(endpoint);
    url.search = new URLSearchParams({...params,callback:name});
    function finish(data) {
      clearTimeout(timer);
      script.remove();
      window[name] = () => {};
      setTimeout(() => { delete window[name]; },15000);
      if (data) resolve(data);
      else reject(new Error('Catalog unavailable'));
    }
    const timer = setTimeout(() => finish(null),6500);
    window[name] = finish;
    script.onerror = () => finish(null);
    script.src = url.href;
    document.head.append(script);
  });
}

function setArt(index,url) {
  url = artists[index].songs[side[index]].discArt || url;
  if (!url) return;
  const img = discs[index].querySelector('img');
  img.onerror = () => { img.onerror = null; img.src = printURL(placements[index][3]); };
  img.src = url;
}
function saveApple(row) {
  return {audio:row.previewUrl,art:row.artworkUrl100?.replace('100x100','400x400'),link:row.trackViewUrl};
}
export function warm() {
  if (catalogRequest) return catalogRequest;
  catalogRequest = jsonp('https://itunes.apple.com/lookup',{
    id:songs.map(s=>s.apple).filter(Boolean).join(','),country:'US'
  }).then(data => {
    for (const row of data.results || []) {
      const song = songs.find(s => s.apple === row.trackId);
      if (song) metadata.set(song,saveApple(row));
    }
    artists.forEach((a,i) => setArt(i,metadata.get(a.songs[side[i]])?.art));
  }).catch(() => {});
  return catalogRequest;
}
const normalize = str => str.toLowerCase().replace(/[^a-z0-9]/g,'');
async function findRecording(i,song,failed) {
  const usable = hit => hit?.audio && hit.audio !== failed;
  const ready = metadata.get(song);
  if (usable(ready)) return ready;
  if (requests.has(song)) return requests.get(song);
  const a = artists[i];
  const title = normalize(song.title.split(' (')[0]);
  const artist = normalize(song.artist || a.artist);
  const query = (song.artist || a.artist)+' '+song.title.split(' (')[0];
  function match(rowTitle,rowArtist) {
    const normalized = normalize(rowTitle);
    return normalize(rowArtist).includes(artist) && (normalized === title || normalized.startsWith(title+'feat') || (i === 7 && normalized.startsWith(title)));
  }
  const apple = async () => {
    if (song.apple) {
      await warm();
      const hit = metadata.get(song);
      if (usable(hit)) return hit;
    }
    const data = await jsonp('https://itunes.apple.com/search',{term:query,entity:'song',country:'US',limit:18});
    const row = data.results?.find(r => r.previewUrl && r.previewUrl !== failed && match(r.trackName,r.artistName));
    if (!row) throw new Error('No preview');
    return saveApple(row);
  };
  const deezer = async () => {
    if (song.deezer && !failed) {
      try {
        const row = await jsonp('https://api.deezer.com/track/'+song.deezer,{output:'jsonp'});
        if (row.preview) return {audio:row.preview,link:row.link,art:row.album.cover_big};
      } catch { /* Try title search below. */ }
    }
    const data = await jsonp('https://api.deezer.com/search',{q:query,output:'jsonp',limit:18});
    const row = data.data?.find(r => r.preview && r.preview !== failed && (match(r.title,r.artist.name) || (a.name==='Drain Gang' && normalize(r.title)===title && /bladee|ecco2k|thaiboy/i.test(r.artist.name))));
    if (!row) throw new Error('No preview');
    return {audio:row.preview,link:row.link,art:row.album.cover_big};
  };
  const req = Promise.any([apple(),deezer()]).then(hit => {
    metadata.set(song,hit);
    return hit;
  }).finally(() => requests.delete(song));
  requests.set(song,req);
  return req;
}

function update() {
  const a = artists[selected];
  const song = a.songs[side[selected]];
  document.querySelector('#artist-name').textContent = a.name;
  document.querySelector('#artist-bio').textContent = a.bio;
  document.querySelector('#artist-source').href = a.source;
  discs.forEach((btn,i) => {
    const current = i === selected;
    btn.classList.toggle('selected',current);
    btn.setAttribute('aria-label',(current && wanted ? 'Pause ' : 'Play ')+artists[i].name);
    btn.classList.toggle('audible',i === selected && !audio.paused && wanted && loaded === song);
  });
  trackButtons.replaceChildren(...a.songs.map((s,j) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-pressed',String(j === side[selected]));
    btn.textContent = s.title;
    btn.onclick = () => select(selected,j);
    return btn;
  }));
  const data = metadata.get(song);
  full.href = data?.link || song.link || (song.apple ? 'https://music.apple.com/us/song/'+song.apple : 'https://www.youtube.com/watch?v='+song.video);
  full.textContent = data?.link?.includes('apple.com') || (!data?.link && song.apple) ? 'Listen on Apple Music ↗' : data?.link?.includes('deezer.com') ? 'Listen on Deezer ↗' : 'Full recording ↗';
  pause.textContent = wanted ? 'Pause' : 'Play';
  pause.setAttribute('aria-label',pause.textContent+' playback');
}
const enable = document.createElement('button');
enable.type = 'button';
enable.className = 'cta';
enable.textContent = 'Play music';
enable.hidden = true;
enable.onclick = () => select(selected);
document.querySelector('.exhibit-intro').append(enable);

async function select(i,j=side[i],failed) {
  cancelHover();
  enable.hidden = true;
  deck.stop(false);
  closeEmbed();
  const version = ++session;
  const song = artists[i].songs[j];
  if (loaded !== song || failed || audio.error) { audio.pause(); loaded = ''; }
  selected = i;
  side[i] = j;
  wanted = true;
  update();
  status.textContent = 'Loading '+song.title+'…';
  try {
    // Start known streams inside the original tap, even on restrictive mobile browsers.
    const direct = song.preview || song.audio;
    const hit = loaded === song ? {audio:audio.src}
      : direct && !failed ? {audio:direct,art:song.art}
      : await findRecording(i,song,failed);
    if (session !== version || !entered) return;
    if (loaded !== song) { audio.src = hit.audio; audio.currentTime = song.cue || 0; loaded = song; }
    setArt(i,hit.art);
    const playing = audio.play();
    deck.prepare(hit.audio);
    await playing;
    if (version !== session) return;
    status.textContent = (song.audio ? 'Playing · ' : 'Playing preview · ')+song.title;
    update();
  } catch(e) {
    if (version !== session) return;
    if (e.name === 'NotAllowedError') {
      enable.hidden = false;
    } else if (!failed && loaded === song) {
      return select(i,j,audio.src);
    } else {
      loaded = '';
    }
    if (song.video && e.name !== 'NotAllowedError') {
      fallback = document.createElement('iframe');
      fallback.title = song.title + ' · official recording';
      fallback.src = 'https://www.youtube.com/embed/'+song.video+'?autoplay=1&playsinline=1&start='+song.fullCue;
      fallback.allow = 'autoplay; encrypted-media';
      fallback.style.cssText = 'width:100%;aspect-ratio:16/9;border:0;margin-top:12px';
      status.after(fallback);
      status.textContent = 'Official recording · '+song.title;
      update();
      return;
    }
    wanted = false;
    status.textContent = e.name === 'NotAllowedError' ? 'Tap a disc to start sound in this browser.' : 'Preview unavailable. Open the full recording above.';
    update();
  }
}
function halt() {
  cancelHover();
  deck.stop(false);
  closeEmbed();
  session++;
  wanted = false;
  audio.pause();
  status.textContent = 'Paused';
  update();
}
pause.onclick = () => wanted ? halt() : select(selected);
audio.addEventListener('ended',() => {
  if (!entered || !wanted) return;
  if (side[selected]+1 < artists[selected].songs.length) select(selected,side[selected]+1);
  else select((selected+1)%artists.length,0);
});
audio.addEventListener('error',() => {
  // Pending play() failures are handled by select. This handles mid-stream errors.
  if (!entered || !wanted || !loaded || !audio.error || !discs[selected].classList.contains('audible')) return;
  status.textContent = 'The preview stream is unavailable. Open the full recording above.';
  loaded = ''; wanted = false; update();
});
export function enter() { if (!entered) { entered = true; warm(); select(selected); } }
export function leave() { if (entered) { entered = false; halt(); } }
update();
