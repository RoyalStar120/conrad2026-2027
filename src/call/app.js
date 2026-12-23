// The call page: one working phone, a list to jump to any screen, and an "All screens" view.
import { SCREENS, openScreen, screenHtml, screenKey, scriptLine, callTime } from './screens.js';
import { coachFor } from '../phone/session.js';
import { duration } from '../ui/format.js';

const $ = (id) => document.getElementById(id);
const ids = SCREENS.flatMap((g) => g.items.map((i) => i[0]));
let D, S, ui = {}, key = '', current = 'splash', unsub = () => {}, spoken = '', timer = 0;

const phoneFrame = (id = '') => `<div class="phone"><div class="screen"><div class="app"${id ? ` id="${id}"` : ''}></div></div></div>`;
const fit = () => document.querySelectorAll('.screen').forEach((e) => e.style.setProperty('--s', e.clientWidth / 400));

function render() {
  const app = $('app'), s = S.state, k = screenKey(s, ui), same = k === key, a = document.activeElement;
  const keep = same && { top: app.querySelector('.sc')?.scrollTop, typed: [...app.querySelectorAll('input')].map((i) => [i.id, i.value, i === a]), act: app.contains(a) && a.dataset.act ? `[data-act="${a.dataset.act}"][data-arg="${CSS.escape(a.dataset.arg)}"]` : '' };
  const hadFocus = app.contains(a);
  app.innerHTML = screenHtml(s, ui);
  app.classList.toggle('enter', !same);
  if (keep) {
    if (keep.top) app.querySelector('.sc').scrollTop = keep.top;
    for (const [id, v, f] of keep.typed) { const i = $(id); if (i) { i.value = v; if (f) i.focus({ preventScroll: true }); } }
    if (keep.act) app.querySelector(keep.act)?.focus({ preventScroll: true });
  } else if (hadFocus) { const h = app.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  key = k;
  const c = ui.over ? null : coachFor(s);
  $('guide').hidden = !c;
  if (c) { $('guide-t').textContent = c.text; $('guide-b').innerHTML = c.action ? `<button data-act="${c.action.act}" data-arg="${c.action.arg}">${c.action.label}</button>` : ''; }
  if (s.announce) $('say').textContent = s.announce;
  speak(s);
}

// The fictional caller's voice, only after Speaker is tapped. Built into the browser; nothing is sent.
function speak(s) {
  if (!('speechSynthesis' in window)) return;
  const on = ui.voice && s.call.status === 'active' && !s.call.real, k = on ? `${s.call.phase}${s.call.line}` : '';
  if (k === spoken) return;
  spoken = k; speechSynthesis.cancel();
  if (on) { const u = new SpeechSynthesisUtterance(scriptLine(s)); u.lang = 'en-US'; u.pitch = 0.85; speechSynthesis.speak(u); }
}

function open(id, focus) {
  const r = openScreen(id, D);
  if (!r) return;
  clearTimeout(timer); unsub();
  S = r.session; ui = { voice: false, ...r.ui }; current = id; key = '';
  unsub = S.subscribe(render);
  document.querySelectorAll('[data-open]').forEach((b) => b.toggleAttribute('aria-current', b.dataset.open === id));
  render();
  if (focus) history.replaceState(null, '', `#${id}`);
}

const UI = {
  demo: () => { ui.over = 'demo'; },
  voice: () => { ui.voice = !ui.voice; },
  result: () => { S.act('startSend'); }, // with an open payment, the session shows that payment
  mayaLock: () => { S.state.maya.screen = 'lock'; },
  fillCode: () => { const i = $('code'); i.value = D.bankRules.demoMfaCode; i.focus(); return true; },
};

function act(name, arg) {
  if (name === 'ui') { if (!UI[arg]()) render(); return; }
  ui.over = null;
  document.querySelector('.list [aria-current]')?.removeAttribute('aria-current'); // you have moved on from the listed screen
  const before = S.state;
  if (name === 'payTo') { S.act('startSend'); if (S.state.rose.screen === 'payee') S.act('pickPayee', arg); } else S.act(name, arg);
  if (name === 'mayaCall') { const at = S; setTimeout(() => at === S && S.act('mayaCallDone'), 2200); }
  if (S.state === before) render();
}

function showAll(on) {
  document.body.classList.toggle('all', on);
  $('t-one').setAttribute('aria-pressed', !on); $('t-all').setAttribute('aria-pressed', on);
  if (on && !$('all').innerHTML) {
    $('all').innerHTML = SCREENS.map((g) => `<section><h2>${g.group}</h2><div>${g.items.map(([id, label]) => `<figure><div inert>${phoneFrame()}</div><figcaption><button data-open="${id}">${label}</button></figcaption></figure>`).join('')}</div></section>`).join('');
    // Shown as pictures: ids are dropped so they never clash with the working phone.
    document.querySelectorAll('#all .app').forEach((el, i) => { const r = openScreen(ids[i], D); el.innerHTML = screenHtml(r.session.state, r.ui); el.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id')); });
  }
  if (on) { ui.voice = false; speak(S.state); }
  fit(); scrollTo(0, 0);
}

async function main() {
  try {
    const names = ['customer', 'riskConfig', 'bankRules', 'stateRules', 'scamScript'];
    const files = await Promise.all(names.map(async (n) => { const r = await fetch(new URL(`../../data/${n}.json`, import.meta.url)); if (!r.ok) throw new Error(`Could not load ${n}.json`); return r.json(); }));
    D = Object.fromEntries(names.map((n, i) => [n, files[i]]));
  } catch (e) { $('stage').textContent = `Could not start: ${e.message}. Open this page through a web address, not by double-clicking the file.`; return; }

  $('stage').innerHTML = phoneFrame('app');
  $('list').innerHTML = SCREENS.map((g) => `<h2>${g.group}</h2><ul>${g.items.map(([id, l]) => `<li><button data-open="${id}">${l}</button></li>`).join('')}</ul>`).join('');
  document.addEventListener('click', (e) => {
    const o = e.target.closest('[data-open]');
    if (o) { showAll(false); open(o.dataset.open, true); return; }
    const b = e.target.closest('[data-act]');
    if (b && !b.closest('[inert]')) act(b.dataset.act, b.dataset.arg);
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = new FormData(e.target), f = { payee: ['newPayee', 'name'], amount: ['setAmount', 'amount'], code: ['mayaCode', 'code'] }[e.target.dataset.form];
    if (f) act(f[0], v.get(f[1]));
  });
  $('t-one').onclick = () => showAll(false);
  $('t-all').onclick = () => showAll(true);
  new ResizeObserver(fit).observe(document.body);
  addEventListener('hashchange', () => open(location.hash.slice(1)));

  const want = location.hash.slice(1);
  open(ids.includes(want) ? want : 'splash');
  if (!ids.includes(want)) timer = setTimeout(() => open('home'), 1800); // the splash hands over to the app
  if (new URLSearchParams(location.search).has('all')) showAll(true);
  fit();
  setInterval(() => {
    if (S.tick(1000)) return;
    document.querySelectorAll('#app [data-countdown]').forEach((el) => { el.textContent = duration(Number(el.dataset.countdown) - S.state.now); });
    document.querySelectorAll('#app [data-calltime]').forEach((el) => { el.textContent = callTime(S.state.call.elapsed); });
  }, 1000);
}
main();
