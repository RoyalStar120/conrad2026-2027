// Landing page motion: two pinned sections driven by scroll, plus small one-off reveals.
// Decorative only. The page reads the same without it (no html.js class: everything is stacked).
const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (v, a, b) => clamp((v - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const blend = (a, b, t) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(mix(v, y[i], t)))})`; };

if (root.classList.contains('js')) start();

function start() {
  // Give both phones their thickness.
  for (const id of ['phBody', 'mdBody']) {
    const el = $(id);
    const slices = Array.from({ length: 9 }, (_, i) => `<i class="ph-edge${i === 7 ? ' rim' : ''}" style="transform:translateZ(${i * 2 - 8}px)"></i>`);
    el.insertAdjacentHTML('afterbegin', `<i class="ph-shadow"></i><i class="ph-back"></i>${slices.join('')}`);
  }

  // Where the phone sits in the hero. It is laid out at its zoomed size and scaled down to this, so it stays sharp.
  const probe = document.createElement('i'); probe.className = 'ph-probe'; $('stage').append(probe);
  const phone = $('phone');
  const vt = $('top'), stage = $('stage'), hero = $('hero'), gp = $('gp'), bar = gp.querySelector('b');
  const phBody = $('phBody'), off = $('phScreen').querySelector('.ph-off'), shots = [...$('phScreen').querySelectorAll('img')];
  const scenes = [...document.querySelectorAll('.scene')].map((el) => ({ el, name: el.querySelector('.scene-name'), cap: el.querySelector('.scene-cap'), bg: el.dataset.bg, fg: el.dataset.fg }));
  const md = $('mdSc'), mdBody = $('mdBody'), mdScreen = $('mdScreen'), steps = [...md.querySelectorAll('.md-steps li')];
  const qs = [...md.querySelectorAll('.mq-q p')], card = md.querySelector('.mq-card'), cards = [...card.querySelectorAll('p')];
  const lines = [...md.querySelectorAll('.mw-line > *')], q = (s) => md.querySelector(s);
  const hd = $('hd'), menu = hd.querySelector('.menu');
  for (const li of steps) { const h = li.querySelector('h3'); h.innerHTML = `<span>${h.innerHTML}</span>`; }

  // Lead sentence: one span per word.
  const lead = $('lead'), words = [];
  const split = (node) => [...node.childNodes].forEach((n) => {
    if (n.nodeType !== 3) return split(n);
    n.replaceWith(...n.textContent.split(/(\s+)/).filter(Boolean).map((t) => {
      if (/^\s+$/.test(t)) return document.createTextNode(t);
      const s = document.createElement('span'); s.className = 'w'; s.textContent = t; words.push(s); return s;
    }));
  });
  split(lead);
  const und = lead.querySelector('.und');

  // Positions are measured on resize, not while scrolling.
  let G = {};
  const measure = () => {
    const top = (el) => el.getBoundingClientRect().top + scrollY;
    G = { small: probe.offsetHeight / phone.offsetHeight, rise: probe.offsetTop - (phone.offsetTop + phone.offsetHeight / 2), vh: innerHeight, vw: innerWidth, vt: top(vt), md: top(md), mdH: md.offsetHeight, lead: top(lead), leadH: lead.offsetHeight, names: scenes.map((s) => s.name.offsetWidth) };
    dirty = true;
  };
  let dirty = true, y = scrollY, last = scrollY, mx = 0, my = 0, cx = 0, cy = 0, callOn = false;
  const SHOT = { call: 0, oncall: 1, send: 2, hold: 3, lock: 4, check: 5, bank: 6 };
  const show = (name) => shots.forEach((im, i) => im.classList.toggle('on', i === SHOT[name]));
  const EDGE = [.5, 1.7, 2.75, 3.8]; // scene boundaries, in screens scrolled
  const W = .2; // half-width of each change

  function showcase(now) {
    const p = (y - G.vt) / G.vh;
    if (p > 5.4) return;
    const white = ease(span(p, EDGE[3] - W, EDGE[3] + W));
    // background and text colors
    const cols = ['#e2d4be', ...scenes.map((s) => s.bg), '#ffffff'], inks = ['#0b0b0b', ...scenes.map((s) => s.fg), '#0b0b0b'];
    let k = 0, t = 0;
    EDGE.forEach((e, i) => { if (p > e - W) { k = i; t = ease(span(p, e - W, e + W)); } });
    stage.style.backgroundColor = blend(cols[k], cols[k + 1], t);
    stage.style.setProperty('--grain', p < .8 ? .5 : .25 * (1 - white));
    gp.style.color = t > .5 ? inks[k + 1] : inks[k];
    gp.style.opacity = span(p, .6, .8) * (1 - span(p, 3.55, 3.7));
    bar.style.transform = `scaleX(${span(p, .7, 3.7)})`;
    // hero
    const h = 1 - span(p, .12, .42);
    hero.style.opacity = h; hero.style.visibility = h ? 'visible' : 'hidden';
    hero.style.transform = `translateY(${-40 * (1 - h)}px)`;
    // scenes: the word crosses behind the phone
    scenes.forEach((s, i) => {
      const a = EDGE[i], b = EDGE[i + 1], on = p > a - .16 && p < b + .16;
      s.el.classList.toggle('on', on);
      if (!on) { s.cap.style.visibility = 'hidden'; return; }
      const w = G.names[i], mid = (G.vw - w) / 2, room = Math.max(G.vw * .07, (w - G.vw) / 2 + G.vw * .05);
      const inn = 1 - Math.pow(1 - span(p, a - .16, a + .4), 3), out = Math.pow(span(p, b - .3, b + .16), 2);
      const x = mid + mix(room, -room, span(p, a, b)) + (1 - inn) * G.vw * 1.05 - out * (G.vw + w) * .75;
      s.name.style.transform = `translate3d(${x}px,-50%,0)`;
      const c = span(p, a + .1, a + .32) * (1 - span(p, b - .32, b - .12));
      s.cap.style.opacity = c; s.cap.style.visibility = c > .02 ? 'visible' : 'hidden';
      s.cap.style.transform = `translateY(${(1 - span(p, a + .1, a + .36)) * 26}px)`;
    });
    // screen
    off.style.opacity = ease(span(p, EDGE[3] - .15, EDGE[3] + .25));
    show(p < EDGE[0] ? (callOn ? 'oncall' : 'call') : p < .95 ? 'send' : p < EDGE[1] ? 'hold' : p < 2.05 ? 'lock' : p < EDGE[2] ? 'check' : 'bank');
    // body: tilted at rest, a half swing at each change
    const rest = 1 - ease(span(p, 0, .5));
    const swing = EDGE.slice(1, 3).reduce((s, e) => s + Math.sin(span(p, e - .3, e + .3) * Math.PI * 2) * -38, 0);
    const drift = p > .5 ? Math.sin(p * 2.4) * 6 * (1 - white) : 0;
    const intro = root.classList.contains('seen') ? 1 : 1 - Math.pow(1 - span(now, 1100, 2700), 3);
    const rx = 6 * rest - cy * 5, ry = -20 * rest + swing + drift + cx * 9 + (1 - intro) * 70, rz = 2.4 * rest;
    // the first scroll zooms in
    const z = span(p, 0, .8), zoom = z * z * z * (z * (z * 6 - 15) + 10);
    phone.style.transform = `translateY(${G.rise * (1 - zoom)}px) scale(${mix(G.small, 1, zoom)})`;
    phBody.style.transform = `translateY(${(1 - intro) * 40}%) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`;
  }

  function method() {
    const p = (y - G.md) / (G.mdH - G.vh);
    if (p < -.35 || p > 1.35) return;
    const wide = G.vw >= 900;
    const at = p < .36 ? 0 : p < .57 ? 1 : p < .79 ? 2 : 3;
    steps.forEach((s, i) => { s.classList.toggle('on', i === at); s.classList.toggle('past', i < at); });
    // step 1: lying flat, three questions, answers land on the card
    const n = p < .02 ? -1 : p < .1 ? 0 : p < .17 ? 1 : p < .24 ? 2 : 3;
    qs.forEach((e, i) => e.classList.toggle('on', i === n));
    cards.forEach((e, i) => e.classList.toggle('on', n > i));
    card.classList.toggle('mid', n === 3);
    const up = ease(span(p, .29, .42));
    $('mq').style.opacity = 1 - span(p, .29, .33);
    // Lying flat the long side is horizontal, so it has to fit the width it has.
    const room = wide ? G.vw * .46 : G.vw * .88, flat = Math.min(1, room / mdBody.offsetHeight);
    mdBody.style.transform = `scale(${mix(flat, 1, up)}) rotateX(${mix(54, 0, up) - cy * 3 * up}deg) rotateZ(${mix(-90, 0, up)}deg) rotateY(${cx * 7 * up}deg)`;
    // step 2: the screen draws itself. step 3: lights on
    q('.mw').style.opacity = span(p, .38, .42);
    [[.4, .55], [.47, .54], [.5, .55]].forEach(([a, b], i) => { lines[i].style.strokeDashoffset = 1 - ease(span(p, a, b)); });
    const day = p > .585;
    mdScreen.classList.toggle('day', day);
    q('.mw-pause').classList.toggle('show', p > .49 && !day);
    q('.mw-dog').classList.toggle('show', day);
    q('.mw-t1').style.opacity = day ? 0 : 1;
    q('.mw-t2').classList.toggle('show', day);
    q('.mw-b').classList.toggle('show', p > .68);
    // step 4: the decision arrives and the page scrolls on
    $('mwN').classList.toggle('show', p > .84);
    q('.mw-tiles').classList.toggle('show', p > .74);
    $('mwIn').style.transform = `translateY(${-24 * ease(span(p, .78, .9))}%)`;
  }

  function leadWords() {
    const p = span(y + G.vh * .82, G.lead, G.lead + G.leadH + G.vh * .32);
    words.forEach((w, i) => w.classList.toggle('on', p * (words.length + 1) > i + .5));
    und.classList.toggle('on', p > .97);
  }

  function header() {
    const s = scrollY, p = (s - G.vt) / G.vh;
    if (Math.abs(s - last) > 6) { hd.classList.toggle('away', s > last && s > 120 && !menu.open); last = s; }
    hd.classList.toggle('at-top', p < .4);
    hd.classList.toggle('light', !menu.open && ((p > EDGE[0] && p < EDGE[1]) || (p > EDGE[2] && p < EDGE[3])));
    hd.classList.toggle('solid', p > EDGE[3] || menu.open);
  }

  function frame(now) {
    const d = scrollY - y;
    const moving = Math.abs(d) > .3 || Math.abs(mx - cx) > .002 || Math.abs(my - cy) > .002 || now < 3200;
    if (moving || dirty) {
      y = Math.abs(d) > .3 ? y + d * .12 : scrollY;
      if (Math.abs(d) > G.vh * 2) y = scrollY; // long jumps land at once
      cx += (mx - cx) * .07; cy += (my - cy) * .07; dirty = false;
      showcase(now); method(); leadWords(); header();
    }
    requestAnimationFrame(frame);
  }

  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(document.body);
  document.fonts?.ready.then(measure);
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  menu.addEventListener('toggle', () => { dirty = true; });
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) menu.open = false; });
  setInterval(() => { if (scrollY < innerHeight / 2) { callOn = !callOn; dirty = true; } }, 3200);

  // Keyboard users: a focused link inside a scene brings that scene into view.
  scenes.forEach((s, i) => s.el.addEventListener('focusin', () => { if (!s.el.classList.contains('on')) scrollTo({ top: G.vt + (EDGE[i] + .55) * G.vh, behavior: 'instant' }); }));

  const lit = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('lit', e.isIntersecting || e.boundingClientRect.top < 0)), { rootMargin: '0px 0px -45% 0px' });
  document.querySelectorAll('.tint, .ct').forEach((e) => lit.observe(e));
  const once = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); once.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.big, .md-sub, .sv-row h3, .sd-cols, .f-slogan, .fbig').forEach((e) => { e.classList.add('rv'); once.observe(e); });

  measure();
  requestAnimationFrame(frame);
}
