// Phone demo UI. Renders the session (session.js) as three screens: Rose's bank app, Maya's phone,
// and the bank's fraud console. All fictional.
//
// Three ways to run it:
//   /phone/              one phone; switch screens from the Demo menu
//   /phone/?live         laptop: Rose, Maya and the bank side by side. If tools/live_server.py is running,
//                        it also links to a real phone and runs the demo for both.
//   /phone/?live=join    real phone: becomes Rose's phone in the laptop's live demo
// Nothing is sent anywhere except, in live mode, between your own laptop and phone on your own Wi-Fi.
import { createSession, activeCase, needsMaya, coachFor, flowSteps, STORIES } from './session.js';
import { screenHtml, screenKey, scriptLine, callTime, icon, EARS } from '../call/screens.js';
import { esc, duration } from '../ui/format.js';

const DATA_FILES = ['customer', 'riskConfig', 'bankRules', 'stateRules', 'scamScript'];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const MODE = params.has('live') ? (params.get('live') === 'join' ? 'join' : 'live') : 'solo';

let S; // the session (solo and live). In join mode the laptop owns it.
let DATA;
let remote = null; // join mode: last screen state from the laptop
const ui = {
  over: null, sheet: false, sheetFocused: false, tips: true, keys: {}, voice: true,
  linked: false, phoneOnline: false, hostOnline: false, joined: false, lanUrl: '',
  audio: null, spoken: '', flash: null, detector: 'off', inCall: false,
};

const store = {
  get state() { return MODE === 'join' ? remote : S.state; },
  act(name, arg) {
    if (MODE === 'join') { post('host', { type: 'act', act: name, arg }); return; }
    S.act(name, arg);
    if (name === 'mayaCall') setTimeout(() => S.act('mayaCallDone'), reduceMotion ? 700 : 2200);
  },
};

async function load() {
  const out = {};
  for (const n of DATA_FILES) {
    const r = await fetch(new URL(`../../data/${n}.json`, import.meta.url));
    if (!r.ok) throw new Error(`Could not load ${n}.json`);
    out[n] = await r.json();
  }
  return out;
}

// ---------- Drawing ----------
// The screens themselves live in src/call/screens.js, shared with the "all screens" page.
const btn = (label, act, arg = '', cls = '') => `<button class="pbtn ${cls}" data-act="${act}" data-arg="${esc(arg)}">${label}</button>`;
const VIEW_LABEL = { rose: "Rose's phone", maya: "Maya's phone", bank: 'Bank view' };

/** Fit the 400px wide screens to the space they have. */
const fit = new ResizeObserver((list) => list.forEach(({ target, contentRect: r }) => target.style.setProperty('--s', Math.min(r.width / 400, 1.2) || 1)));

/** Draw one screen into an .app box. Keeps scroll, half-typed text, the cursor and focus when the same screen redraws. */
function renderInto(el, s, id) {
  const look = { over: s.view === 'rose' ? ui.over : null, voice: ui.voice, allStories: true, oneRole: MODE !== 'solo' };
  const key = screenKey(s, look);
  const same = key === ui.keys[id];
  const keepScroll = same ? el.querySelector('.sc')?.scrollTop : 0;
  const active = document.activeElement;
  const focusSel = active && el.contains(active) && active.dataset.act ? `[data-act="${active.dataset.act}"][data-arg="${CSS.escape(active.dataset.arg || '')}"]` : null;
  const typed = same ? [...el.querySelectorAll('input[id]')].map((i) => ({ id: i.id, v: i.value, focus: i === active, a: i.selectionStart, b: i.selectionEnd })) : [];
  el.innerHTML = screenHtml(s, look);
  el.classList.toggle('enter', !same);
  if (keepScroll) el.querySelector('.sc').scrollTop = keepScroll;
  for (const t of typed) {
    const i = el.querySelector(`#${t.id}`);
    if (!i) continue;
    i.value = t.v;
    if (t.focus) { i.focus({ preventScroll: true }); try { i.setSelectionRange(t.a, t.b); } catch { /* number-like inputs */ } }
  }
  if (same && focusSel && !typed.some((t) => t.focus)) el.querySelector(focusSel)?.focus({ preventScroll: true });
  const changed = ui.keys[id] !== undefined && !same;
  ui.keys[id] = key;
  return changed;
}

// ---------- One phone (solo and join) ----------
function renderSingle() {
  const screen = $('app');
  if (MODE === 'join' && (!ui.joined || !remote)) { renderJoinGate(screen); return; }
  const s = MODE === 'join' ? { ...store.state, view: 'rose' } : store.state;
  const changed = renderInto(screen, s, 'main');
  const live = ui.linked && ui.hostOnline;
  $('who').innerHTML = MODE === 'join'
    ? `Rose's phone <span class="live-dot ${live ? 'on' : ''}">${live ? 'Live' : 'Reconnecting…'}</span>`
    : esc(s.rose.screen === 'welcome' && s.view === 'rose' ? 'Phone demo' : VIEW_LABEL[s.view]);

  const coach = s.view === 'rose' && (ui.over || s.rose.screen === 'welcome') ? null : coachFor(s);
  $('coach').hidden = !coach || !ui.tips;
  $('tips-on').hidden = !coach || ui.tips;
  if (coach) {
    $('coach-text').textContent = coach.text;
    const showAct = coach.action && !(MODE === 'join' && coach.action.act === 'view');
    $('coach-act').innerHTML = showAct ? btn(esc(coach.action.label), coach.action.act, coach.action.arg, 'amber') : '';
  }
  renderSheet(s);
  if (changed) { const h = screen.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  if (s.announce) $('announcer').textContent = s.announce;
  sound(s);
}

function renderJoinGate(screen) {
  $('who').textContent = "Rose's phone";
  $('coach').hidden = true; $('tips-on').hidden = true;
  renderSheet(null);
  if (!ui.joined) {
    screen.innerHTML = `<div class="pg gate"><div class="sc">
      <section class="hero"><p class="big">scamdog</p>${EARS}<div><span><b>Live demo</b><small>Everything is fictional</small></span></div></section>
      <h1 class="h1" tabindex="-1">This phone is Rose's phone</h1>
      <p>The presenter's laptop shows Maya's phone and the bank.</p>
      <p>Turn your sound on: the fake caller talks.</p>
      <div class="end"><button class="btn" data-ui="join">Join the live demo</button><a class="btn txt" href="./">Use this phone on its own instead</a></div></div></div>`;
  } else {
    screen.innerHTML = `<div class="pg gate"><div class="sc"><h1 class="h1" tabindex="-1">Waiting for the laptop…</h1>
      <p>On the laptop, open the live demo page. If this takes more than a few seconds, check that both are on the same Wi-Fi and that tools/live_server.py is running.</p></div></div>`;
  }
}

function renderSheet(s) {
  const sh = $('sheet');
  sh.hidden = !ui.sheet || !s;
  $('menu-btn').setAttribute('aria-expanded', String(ui.sheet));
  if (sh.hidden) { ui.sheetFocused = false; return; }
  const mayaDot = needsMaya(s) ? ' <span class="dot-new">needs her</span>' : '';
  sh.innerHTML = `
    <div class="sheet-inner" role="dialog" aria-modal="true" aria-labelledby="sheet-h">
      <div class="row-between"><h2 class="h2" id="sheet-h">Demo menu</h2><button class="pbtn" data-ui="close">Close</button></div>
      ${MODE === 'solo' ? `<h3 class="h3">Switch phone</h3>
      <div class="seg">
        ${['rose', 'maya', 'bank'].map((v) => `<button class="seg-b ${s.view === v ? 'is-on' : ''}" data-act="view" data-arg="${v}" data-close>${VIEW_LABEL[v]}${v === 'maya' ? mayaDot : ''}</button>`).join('')}
      </div>` : ''}
      <h3 class="h3">Stories</h3>
      <div class="seg">${Object.entries(STORIES).map(([id, st]) => `<button class="seg-b ${s.story === id ? 'is-on' : ''}" data-act="startStory" data-arg="${id}" data-close>${esc(st.title)}</button>`).join('')}</div>
      ${s.story === 'realcall' ? `<h3 class="h3">Real phone call</h3>
      <p class="fine">Call detector: ${ui.detector === 'ready' ? (s.call.status === 'active' ? 'phone call noticed' : 'ready') : 'tap anywhere to turn it on'}. If it misses the call, mark it here.</p>
      <div class="seg">${s.call.status === 'active'
    ? '<button class="seg-b" data-act="realCall" data-arg="false" data-close>Mark: call ended</button>'
    : '<button class="seg-b" data-act="realCall" data-arg="true" data-close>Mark: Rose is on a call</button>'}</div>` : ''}
      <div class="seg"><button class="seg-b" data-ui="voice">Caller voice: ${ui.voice ? 'on' : 'off'}</button></div>
      <div class="stack sheet-foot">
        <button class="pbtn" data-act="reset" data-close>Reset demo</button>
        ${MODE === 'solo' ? '<a class="pbtn" href="?live">Side-by-side view (laptop)</a><a class="pbtn" href="../call/?all">See every screen</a>' : '<a class="pbtn" href="./">Leave live demo</a>'}
        <a class="pbtn" href="../">About Scamdog</a>
      </div>
      <p class="fine">Simulation only. Fictional people, money and bank. Not connected to any bank.</p>
    </div>`;
  if (!ui.sheetFocused) { sh.querySelector('button')?.focus(); ui.sheetFocused = true; }
}

// ---------- Side by side (live) ----------
const PANES = [['rose', "Rose's phone"], ['maya', "Maya's phone (trusted contact)"], ['bank', "Bank's fraud console"]];

function buildLive() {
  document.body.classList.add('is-live');
  document.querySelector('.device').remove();
  document.querySelector('.skip').setAttribute('href', '#pane-rose');
  document.body.insertAdjacentHTML('afterbegin', `
    <div class="live">
      <header class="live-bar">
        <span class="sim-chip">SIMULATION</span>
        <strong class="live-title">scamdog</strong>
        <span id="link" class="link-status" role="status"></span>
        <span class="live-ctl">
          <button class="lbtn lbtn-ring" data-act="startStory" data-arg="scamcall">${icon('phone', 18)} Ring Rose's phone</button>
          <button class="lbtn" data-act="startStory" data-arg="realcall">${icon('phone', 18)} Real call</button>
          <span id="realcall-ctl"></span>
          <button class="lbtn" data-act="startStory" data-arg="contractor">Roof payment</button>
          <button class="lbtn" data-act="startStory" data-arg="free">Free play</button>
          <button class="lbtn" data-ui="voice" id="voice-btn"></button>
          <button class="lbtn" data-act="reset">Reset</button>
        </span>
      </header>
      <section class="flow-wrap" aria-labelledby="flow-h">
        <h2 class="flow-h" id="flow-h">How it works, live <span class="flow-sub">Scamdog scores. The bank holds the money. Maya's answer is an input. The bank decides.</span></h2>
        <ol class="flow" id="flow"></ol>
      </section>
      <div class="live-panes">
        ${PANES.map(([v, l]) => `<section class="pane" id="pane-${v}" aria-label="${l}">
          <h2 class="pane-h"><span id="pane-l-${v}">${l}</span><span class="pane-next">Next step</span></h2>
          <div class="phone"><div class="screen"><div class="app" data-pane="${v}"></div></div></div>
        </section>`).join('')}
      </div>
      <footer class="live-guide"><span class="coach-dot" aria-hidden="true"></span><p id="live-guide-text"></p><span id="live-guide-act"></span></footer>
    </div>`);
  document.querySelectorAll('.phone > .screen').forEach((el) => fit.observe(el));
  const size = () => {
    const bar = document.querySelector('.live-bar').offsetHeight + document.querySelector('.flow-wrap').offsetHeight + document.querySelector('.live-guide').offsetHeight;
    const h = Math.min(innerHeight - bar - 76, (innerWidth - 120) / 3 / .52, 860);
    document.documentElement.style.setProperty('--h', `${Math.max(380, h)}px`);
  };
  addEventListener('resize', size); size();
  ui.size = size;
}

const FLOW_MARK = { done: 'check', stop: 'x', now: 'pause', flag: 'info' };
const FLOW_WORD = { idle: 'Not yet', now: 'Working', done: 'Done', flag: 'Red flag', stop: 'Cancelled by the bank' };
function renderFlow(s) {
  const steps = flowSteps(s);
  const html = steps.map((st, i) => `<li class="flow-step is-${st.state}">
      <span class="flow-n" aria-hidden="true">${st.state === 'idle' ? i + 1 : icon(FLOW_MARK[st.state], 16)}</span>
      <span class="flow-t">${esc(st.title)}${st.sim ? ' <span class="flow-sim">SIMULATED</span>' : ''}<span class="sr-only"> (${FLOW_WORD[st.state]})</span></span>
      <span class="flow-d">${esc(st.detail)}</span>
    </li>`).join('');
  const el = $('flow');
  if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; }
}

function nextPane(s) {
  const c = activeCase(s);
  if (needsMaya(s) || s.maya.calling) return 'maya';
  if (c && (c.status === 'ready_for_review' || (c.status === 'held' && (c.flags.includes('bank_direct_verification') || c.flags.includes('expired_pending_bank'))))) return 'bank';
  if (!s.story) return null;
  return 'rose';
}

function renderLive() {
  const s = store.state;
  for (const [v] of PANES) renderInto(document.querySelector(`[data-pane="${v}"]`), { ...s, view: v }, v);
  const next = nextPane(s);
  for (const [v] of PANES) $(`pane-${v}`).classList.toggle('is-next', v === next || ui.flash === v);
  $('pane-l-rose').textContent = ui.phoneOnline ? "Rose's phone (live from the real phone)" : "Rose's phone";
  const coach = s.story || s.cases.length ? coachFor(s) : { text: 'Press "Ring Rose\'s phone" for the scripted call, or "Real call" and have a teammate really call the phone.' };
  const chrome = () => document.querySelector('.flow-wrap').offsetHeight + document.querySelector('.live-guide').offsetHeight;
  const before = chrome();
  renderFlow(s);
  $('live-guide-text').textContent = coach.text;
  if (chrome() !== before) ui.size?.();
  $('live-guide-act').innerHTML = coach.action && coach.action.act !== 'view' ? btn(esc(coach.action.label), coach.action.act, coach.action.arg, 'amber') : '';
  $('realcall-ctl').innerHTML = s.story !== 'realcall' ? ''
    : s.call.status === 'active'
      ? '<button class="lbtn lbtn-live" data-act="realCall" data-arg="false"><span class="call-dot" aria-hidden="true"></span> On a call · mark ended</button>'
      : '<button class="lbtn" data-act="realCall" data-arg="true">Mark: call started</button>';
  $('voice-btn').textContent = `Caller voice: ${ui.voice ? 'on' : 'off'}`;
  $('link').innerHTML = !ui.linked
    ? 'One-screen mode'
    : ui.phoneOnline
      ? '<span class="live-dot on">Phone linked</span>'
      : `<span class="live-dot">Waiting for phone</span> <span class="link-url">On the phone, open <strong>${esc(ui.lanUrl || 'this address')}</strong></span>`;
  if (s.announce) $('announcer').textContent = s.announce;
  sound(s);
}

const render = () => (MODE === 'live' ? renderLive() : renderSingle());

// ---------- Sound: ringtone and the fictional caller's voice (built into the phone; nothing is sent) ----------
const isRoseDevice = () => MODE !== 'live' || !ui.phoneOnline;
let ringTimer = null;

function unlockAudio() {
  if (ui.audio) return;
  try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { ui.audio = new AC(); ui.audio.resume?.(); } } catch { /* no audio */ }
  if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); }
  armCallDetector();
}

// ---------- Real-call detector (Rose's phone only) ----------
// When a real phone call starts, the iPhone pauses every web page's sound ("interrupted").
// The page plays silence and watches for that pause. It learns only "on a call: yes/no".
// It never hears, records or sends the call.
function armCallDetector() {
  const ac = ui.audio;
  if (!ac || MODE === 'live' || ui.detector !== 'off') return;
  try {
    const g = ac.createGain(); g.gain.value = 0;
    const o = ac.createOscillator(); o.connect(g).connect(ac.destination); o.start();
  } catch { return; }
  ui.detector = 'ready';
  // Locking the screen or leaving Safari can also pause sound, so only count it while the page
  // is on screen and has been for a moment.
  let shownAt = Date.now();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') shownAt = Date.now(); });
  // The end of a call: sound comes back by itself while the page is on screen. Two look-alikes are ignored:
  // sound returning soon after the ring (Rose just answered) and sound returning because she reopened the page.
  // Then the call stays on until she taps "Ended".
  const ANSWER_MS = 12000;
  let cutAt = 0;
  const check = () => {
    const now = Date.now();
    if (document.visibilityState !== 'visible' || now - shownAt < 2500) return;
    if (ac.state === 'interrupted') {
      if (!ui.inCall) { ui.inCall = true; cutAt = now; callSeen(true); }
    } else if (ui.inCall) {
      ui.inCall = false;
      if (now - cutAt > ANSWER_MS && now - shownAt > 5000) callSeen(false);
    }
  };
  ac.onstatechange = () => setTimeout(check, 50);
  // Never ask for the sound back during a call: getting it back is the signal.
  setInterval(() => { if (ac.state !== 'running' && ac.state !== 'interrupted') ac.resume?.().catch(() => {}); check(); }, 1500);
}
function callSeen(on) {
  const s = store.state;
  if (s && s.story === 'realcall') store.act('realCall', on);
  render();
}

function ringOnce() {
  navigator.vibrate?.([450, 200, 450]);
  const ac = ui.audio;
  if (!ac || ac.state !== 'running') return;
  const t0 = ac.currentTime + 0.02;
  [0, 0.2, 0.4, 0.6, 1.0, 1.2, 1.4, 1.6].forEach((dt, i) => {
    const o = ac.createOscillator(); const g = ac.createGain();
    o.type = 'sine'; o.frequency.value = i % 2 ? 1046.5 : 1318.5;
    g.gain.setValueAtTime(0, t0 + dt); g.gain.linearRampToValueAtTime(0.18, t0 + dt + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t0 + dt + 0.18);
    o.connect(g).connect(ac.destination); o.start(t0 + dt); o.stop(t0 + dt + 0.2);
  });
}
function startRing() { if (!ringTimer) { ringOnce(); ringTimer = setInterval(ringOnce, 3200); } }
function stopRing() { if (ringTimer) { clearInterval(ringTimer); ringTimer = null; navigator.vibrate?.(0); } }

function pickVoice() {
  const vs = ('speechSynthesis' in window ? speechSynthesis.getVoices() : []).filter((v) => /^en[-_]US/i.test(v.lang));
  return vs.find((v) => /Aaron|Fred|Alex|Tom|Evan|Nathan|Google US English/i.test(v.name)) || vs[0] || null;
}
function say(text) {
  if (!('speechSynthesis' in window) || !text) return;
  if (speechSynthesis.pending) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US'; u.rate = 1.05; u.pitch = 0.85;
  const v = pickVoice(); if (v) u.voice = v;
  speechSynthesis.speak(u);
}
function stopVoice() { if ('speechSynthesis' in window) speechSynthesis.cancel(); }

function sound(s) {
  if (!isRoseDevice() || !s) { stopRing(); if (ui.spoken) { ui.spoken = ''; stopVoice(); } return; }
  if (s.call.status === 'ringing') startRing(); else stopRing();
  if (s.call.status === 'active' && !s.call.real) {
    const k = `${s.story}:${s.call.phase}:${s.call.line}`;
    if (k !== ui.spoken) { ui.spoken = k; if (ui.voice) say(scriptLine(s)); }
  } else if (ui.spoken) { ui.spoken = ''; stopVoice(); }
}

// ---------- Live link (only when tools/live_server.py is running) ----------
// Messages go one at a time, in order, so a fast second tap never arrives before the first.
let postChain = Promise.resolve();
const send = (to, msg) => fetch(`../live/send?to=${to}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(msg) }).catch(() => {});
function post(to, msg) { postChain = postChain.then(() => send(to, msg)); }
// The laptop sends only its newest screen; older ones still waiting are dropped.
const HOST_ID = Math.random().toString(36).slice(2);
let seq = 0; let pendingState = null; let sending = false;
async function flushState() {
  sending = true;
  while (pendingState) { const m = pendingState; pendingState = null; await send('phone', m); }
  sending = false;
}
function broadcast() {
  if (MODE !== 'live' || !ui.linked) return;
  const { data, ...state } = S.state; // the phone loads its own copy of the fictional data files
  pendingState = { type: 'state', host: HOST_ID, seq: ++seq, state };
  if (!sending) flushState();
}
const lastSeen = { host: null, seq: 0 };
async function checkStatus() {
  try {
    const j = await (await fetch('../live/status', { cache: 'no-store' })).json();
    ui.phoneOnline = j.phone > 0;
    if (j.url) ui.lanUrl = j.url;
  } catch { /* relay gone */ }
  render();
}
function connectHost() {
  if (!('EventSource' in window)) return;
  let opened = false;
  const es = new EventSource('../live/events?role=host');
  es.onopen = () => { opened = true; ui.linked = true; checkStatus(); broadcast(); };
  es.onerror = () => { ui.linked = false; if (!opened) es.close(); render(); };
  es.onmessage = (e) => {
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.type === 'hello' && m.from === 'phone') { ui.phoneOnline = true; stopRing(); stopVoice(); ui.spoken = ''; broadcast(); render(); }
    if (m.type === 'bye' && m.from === 'phone') checkStatus();
    if (m.type === 'act' && typeof m.act === 'string' && m.act !== 'view') { ui.over = null; store.act(m.act, m.arg); }
  };
}
function connectJoin() {
  const es = new EventSource('../live/events?role=phone');
  es.onopen = () => { ui.linked = true; post('host', { type: 'ping' }); render(); };
  es.onerror = () => { ui.linked = false; render(); };
  es.onmessage = (e) => {
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.type === 'state' && m.state) {
      if (m.host === lastSeen.host && m.seq <= lastSeen.seq) return; // an older screen arrived late
      lastSeen.host = m.host; lastSeen.seq = m.seq;
      remote = { ...m.state, data: DATA }; ui.hostOnline = true; render();
    }
    if (m.type === 'hello' && m.from === 'host') { ui.hostOnline = true; render(); }
    if (m.type === 'bye' && m.from === 'host') { ui.hostOnline = false; render(); }
  };
}

// ---------- Events ----------
/** Taps that change only what this page shows. */
function uiAct(name, el) {
  if (name === 'fillCode') { const i = el.querySelector('#code'); i.value = store.state.data.bankRules.demoMfaCode; i.focus(); return; }
  if (name === 'demo') ui.over = 'demo';
  if (name === 'voice') toggleVoice();
  if (name === 'result') { ui.over = null; store.act('startSend'); } // with an open payment, the session shows that payment
  if (name === 'mayaLock') S.state.maya.screen = 'lock';
  render();
}
function toggleVoice() { ui.voice = !ui.voice; if (!ui.voice) stopVoice(); else ui.spoken = ''; }

function onClick(e) {
  const u = e.target.closest('[data-ui]');
  if (u) {
    unlockAudio();
    const k = u.dataset.ui;
    if (k === 'menu') ui.sheet = !ui.sheet;
    if (k === 'close') { ui.sheet = false; setTimeout(() => $('menu-btn')?.focus(), 0); }
    if (k === 'tips-off') ui.tips = false;
    if (k === 'tips-on') ui.tips = true;
    if (k === 'voice') toggleVoice();
    if (k === 'join') { ui.joined = true; connectJoin(); }
    render();
    return;
  }
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  unlockAudio();
  const { act, arg } = b.dataset;
  if (act === 'ui') { uiAct(arg, b.closest('.app')); return; }
  ui.over = null;
  if (act === 'view' && MODE !== 'solo') {
    if (MODE === 'live') { ui.flash = arg; render(); setTimeout(() => { ui.flash = null; render(); }, 1600); }
    return;
  }
  if (b.hasAttribute('data-close')) ui.sheet = false;
  if (act === 'startStory' || act === 'reset') { ui.spoken = ''; ui.inCall = false; } // look again for a call already in progress
  if (act === 'payTo') { store.act('startSend'); if (MODE === 'join' || S.state.rose.screen === 'payee') store.act('pickPayee', arg); } else store.act(act, arg);
  render();
}

function onSubmit(e) {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  unlockAudio();
  const v = new FormData(f);
  if (f.dataset.form === 'payee') store.act('newPayee', v.get('name'));
  if (f.dataset.form === 'amount') store.act('setAmount', v.get('amount'));
  if (f.dataset.form === 'code') store.act('mayaCode', v.get('code'));
}

function onKey(e) {
  if (e.key === 'Escape' && ui.sheet) { ui.sheet = false; render(); $('menu-btn')?.focus(); }
}

function tick() {
  const changed = S.tick(1000);
  if (!changed) {
    const now = S.state.now;
    document.querySelectorAll('[data-countdown]').forEach((el) => { el.textContent = duration(Number(el.dataset.countdown) - now); });
    document.querySelectorAll('[data-calltime]').forEach((el) => { el.textContent = callTime(S.state.call.elapsed); });
  }
  broadcast(); // keeps the phone's timers in step
}

async function main() {
  try {
    DATA = await load();
    S = createSession(DATA);
    if (MODE === 'live') buildLive(); else fit.observe($('screen'));
    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('keydown', onKey);
    if (MODE !== 'join') {
      S.subscribe(() => { render(); broadcast(); });
      const story = params.get('story');
      if (story && STORIES[story]) S.act('startStory', story);
      setInterval(tick, 1000);
      if (MODE === 'live') connectHost();
    }
    render();
  } catch (err) {
    const el = $('app') || document.body;
    el.innerHTML = `<div class="pg gate"><div class="sc"><h1 class="h1">Could not start the demo</h1><p>${esc(err.message)}</p><p>Open it through a web address (not by double-clicking the file).</p></div></div>`;
  }
  if ('serviceWorker' in navigator && window.isSecureContext && MODE === 'solo') navigator.serviceWorker.register('sw.js').catch(() => {});
}

main();
