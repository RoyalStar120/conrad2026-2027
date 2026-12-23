import { initStore, getState, subscribe, onTick, dispatch, actions } from './store.js';
import { renderDirector } from './views/director.js';
import { renderRose } from './views/customer.js';
import { renderMaya } from './views/contact.js';
import { renderBank } from './views/bank.js';
import { mountUrgency } from './views/urgency.js';
import { mountEye } from './views/eye.js';
import { mountRedTeam } from './views/redteam.js';
import { mountTuner } from './views/tuner.js';
import { mountRoadmap } from './views/roadmap.js';
import { TOUR, TOUR_LENGTH } from './demo/tour.js';
import { duration, clockTime, shortTime } from './ui/format.js';
import { dog } from './ui/mascot.js';

const $ = (id) => document.getElementById(id);
const DATA = ['customer', 'scenarios', 'riskConfig', 'bankRules', 'stateRules', 'scamScript'];

const MODES = [
  ['demo', 'Live demo'],
  ['clock', 'Urgency clock'],
  ['eye', "Scammer's eye"],
  ['redteam', 'Try to scam Rose'],
  ['tuner', 'Friction tuner'],
  ['roadmap', 'Roadmap'],
];
const FEATURES = { clock: mountUrgency, eye: mountEye, redteam: mountRedTeam, tuner: mountTuner, roadmap: mountRoadmap };

async function load() {
  const out = {};
  for (const name of DATA) {
    const res = await fetch(new URL(`../data/${name}.json`, import.meta.url));
    if (!res.ok) throw new Error(`Could not load data/${name}.json`);
    out[name] = await res.json();
  }
  return out;
}

// ---------- Mode (section) switching ----------
let mode = 'demo';
let unmount = null;
function setMode(next, { push = true } = {}) {
  if (!MODES.some(([id]) => id === next)) next = 'demo';
  if (next === mode && (next === 'demo' || unmount)) return;
  unmount?.();
  unmount = null;
  mode = next;
  const isDemo = mode === 'demo';
  $('demo-area').hidden = !isDemo;
  $('feature').hidden = isDemo;
  if (!isDemo) unmount = FEATURES[mode]($('feature'), getState().data);
  if (push) history.replaceState(null, '', isDemo ? location.pathname : `#${mode}`);
  renderNav(getState());
}

function renderNav(s) {
  const alert = s.cases.some((c) => ['held', 'ready_for_review', 'quick_check'].includes(c.status));
  $('modes').innerHTML = `
    <div class="modes-inner">
      <span class="modes-dog">${dog({ size: 40, alert, label: alert ? 'Scamdog, ears up: a payment is being checked' : 'Scamdog' })}</span>
      <div class="modes-list">${MODES.map(([id, label]) => `<button id="mode-${id}" class="mode-btn${mode === id ? ' is-on' : ''}" aria-pressed="${mode === id}" data-mode="${id}">${label}</button>`).join('')}</div>
      <button id="tour-btn" class="btn btn-amber tour-btn" data-tour="${tour ? 'stop' : 'start'}">${tour ? '■ Stop tour' : '▶ 90-second tour'}</button>
    </div>`;
}

// ---------- Live demo rendering ----------
let lastAnnounce = '';
function render(s) {
  const focusId = document.activeElement?.id;
  const kept = [...document.querySelectorAll('.app')].map((el) => [el.dataset.key, el.querySelector('.sc').scrollTop]);
  renderNav(s);
  $('director').innerHTML = renderDirector(s);
  $('tabs').innerHTML = tabs(s);
  $('view-rose').innerHTML = renderRose(s);
  $('view-maya').innerHTML = renderMaya(s);
  $('view-bank').innerHTML = renderBank(s);
  $('stage').dataset.tab = s.ui.tab;
  // Same screen as before: stay where the reader scrolled to. New screen: ease it in.
  document.querySelectorAll('.app').forEach((el, i) => {
    if (el.dataset.key === kept[i]?.[0]) el.querySelector('.sc').scrollTop = kept[i][1];
    else el.classList.add('enter');
  });
  if (focusId) $(focusId)?.focus({ preventScroll: true });
  if (s.announce && s.announce !== lastAnnounce && !tour) {
    $('announcer').textContent = s.announce;
    lastAnnounce = s.announce;
  }
  updateClocks(s);
}

function tabs(s) {
  const t = [['rose', 'Rose (customer)'], ['maya', 'Maya (trusted contact)'], ['bank', 'Bank console']];
  return t.map(([id, label]) => `<button id="tab-${id}" class="tab${s.ui.tab === id ? ' is-on' : ''}" aria-pressed="${s.ui.tab === id}" data-action="setTab" data-arg="${id}">${label}</button>`).join('');
}

function updateClocks(s) {
  document.querySelectorAll('[data-countdown]').forEach((el) => {
    const left = Number(el.dataset.countdown) - s.now;
    el.textContent = left > 0 ? duration(left) : 'time limit reached';
  });
  document.querySelectorAll('[data-sbtime]').forEach((el) => { el.textContent = shortTime(s.now).replace(/\s?[AP]M$/, ''); });
  document.querySelectorAll('[data-clock]').forEach((el) => { el.textContent = clockTime(s.now); });
}

// ---------- Guided tour ----------
let tour = null;
function startTour() {
  stopTour();
  const timers = [];
  const startedAt = performance.now();
  tour = { timers };
  $('caption').hidden = false;
  document.body.classList.add('touring');
  TOUR.forEach((step, i) => {
    timers.push(setTimeout(() => {
      setMode(step.mode);
      document.querySelectorAll('.panel').forEach((p) => p.classList.remove('is-spot'));
      if (step.focus) {
        $(`view-${step.focus}`).classList.add('is-spot');
        if (getState().ui.tab !== step.focus) actions.setTab(step.focus);
        $(`view-${step.focus}`).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
      } else {
        window.scrollTo({ top: 0 });
      }
      step.run({ actions, data: getState().data, fx: { clock: $('feature').__uc, redteam: $('feature').__rt } });
      $('caption-text').textContent = step.caption;
      $('caption-step').textContent = `${i + 1} / ${TOUR.length}`;
    }, step.at * 1000));
  });
  timers.push(setTimeout(stopTour, TOUR_LENGTH * 1000));
  const bar = setInterval(() => {
    $('caption-bar').style.width = `${Math.min(100, ((performance.now() - startedAt) / (TOUR_LENGTH * 1000)) * 100)}%`;
  }, 200);
  timers.push(bar);
  renderNav(getState());
}
function stopTour() {
  if (!tour) return;
  tour.timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
  tour = null;
  $('caption').hidden = true;
  document.body.classList.remove('touring');
  document.querySelectorAll('.panel').forEach((p) => p.classList.remove('is-spot'));
  renderNav(getState());
}

// ---------- Events ----------
function wire() {
  document.addEventListener('click', (e) => {
    const m = e.target.closest('[data-mode]');
    if (m) { if (tour) stopTour(); return setMode(m.dataset.mode); }
    const t = e.target.closest('[data-tour]');
    if (t) return t.dataset.tour === 'start' ? startTour() : stopTour();
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const { action, arg } = el.dataset;
    if (el.tagName === 'SELECT' || el.tagName === 'FORM') return;
    if (action === 'fillCode') {
      const input = $('maya-code');
      input.value = getState().data.bankRules.demoMfaCode;
      input.focus();
      return;
    }
    if (action === 'mayaCalled') return actions.mayaCalled(el.checked);
    dispatch(action, arg);
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.tagName === 'SELECT' && el.dataset.action) dispatch(el.dataset.action, el.value);
  });
  document.addEventListener('submit', (e) => {
    const form = e.target.closest('form[data-action]');
    if (!form) return;
    e.preventDefault();
    dispatch(form.dataset.action, new FormData(form).get('code'));
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && tour) stopTour(); });
  window.addEventListener('hashchange', () => setMode(location.hash.slice(1) || 'demo', { push: false }));
  $('caption-stop').addEventListener('click', stopTour);
}

async function boot() {
  try {
    initStore(await load());
  } catch (err) {
    $('stage').innerHTML = `<div class="boot-error" role="alert"><h2>Couldn't start the demo</h2>
      <p>${err.message}. Browsers block local files, so open this page through a web server, for example:</p>
      <pre>python3 -m http.server 8000</pre><p>then visit http://localhost:8000</p></div>`;
    return;
  }
  wire();
  subscribe(render);
  onTick(updateClocks);
  render(getState());
  setMode(location.hash.slice(1) || 'demo', { push: false });
  if (new URLSearchParams(location.search).has('tour')) startTour();
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    actions.tick(now - last);
    last = now;
  }, 250);
}

boot();
