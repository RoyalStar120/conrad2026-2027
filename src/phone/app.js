// Phone demo UI. Renders the session (session.js) as three screens: Rose's bank app, Maya's phone,
// and the bank's fraud console. All fictional.
//
// Three ways to run it:
//   /phone/              one phone; switch screens from the Demo menu
//   /phone/?live         laptop: Rose, Maya and the bank side by side. If tools/live_server.py is running,
//                        it also links to a real phone and runs the demo for both.
//   /phone/?live=join    real phone: becomes Rose's phone in the laptop's live demo
// Nothing is sent anywhere except, in live mode, between your own laptop and phone on your own Wi-Fi.
import { createSession, activeCase, balanceOf, needsMaya, coachFor, activityOf, payeesOf, flowSteps, STORIES, METHODS, SCAMMER_NUMBER } from './session.js';
import { esc, money, duration, shortTime } from '../ui/format.js';
import { dog, pawShield } from '../ui/mascot.js';

const DATA_FILES = ['customer', 'riskConfig', 'bankRules', 'stateRules', 'scamScript'];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const MODE = params.has('live') ? (params.get('live') === 'join' ? 'join' : 'live') : 'solo';

let S; // the session (solo and live). In join mode the laptop owns it.
let DATA;
let remote = null; // join mode: last screen state from the laptop
const ui = {
  sheet: false, sheetFocused: false, tips: true, keys: {}, voice: true,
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

// ---------- small pieces ----------
const typeLabel = (s, t) => s.data.riskConfig.typeLabels[t] || t;
const statusText = { sent: 'Sent', released: 'Sent after check', cancelled: 'Cancelled', held: 'On hold', quick_check: 'Waiting for answer', ready_for_review: 'Bank reviewing', new: 'New' };
const statusClass = { sent: 'ok', released: 'ok', cancelled: 'stop', held: 'hold', quick_check: 'hold', ready_for_review: 'hold', new: '' };
const btn = (label, act, arg = '', cls = 'btn-primary', extra = '') =>
  `<button class="btn ${cls}" ${act ? `data-act="${act}" data-arg="${esc(arg)}"` : ''} ${extra}>${label}</button>`;
const callTime = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const scriptLine = (s) => s.data.scamScript.rows[s.call.line]?.scammer || '';
// Caller ID on a scam call can be faked, so the phone shows the bank's name. That is the point of the story.
const CALLER_ID = 'Tidewell Bank';
const VIEW_LABEL = { rose: "Rose's phone", maya: "Maya's phone", bank: 'Bank view' };

const PATHS = {
  home: 'M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  send: 'M21 3 10 14M21 3l-6.5 18-4-8.5L2 8.5z',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  shield: 'M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  chev: 'm9 5 7 7-7 7',
  back: 'm15 5-7 7 7 7',
  pause: 'M9 6v12M15 6v12',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  alert: 'M12 6v8M12 18v.01',
  x: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.6v.01',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  speaker: 'M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
  muted: 'M4 9.5v5h3.5L12 18V6L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  phone: 'M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.6.1.3 0 .7-.2 1z',
};
const icon = (n, size = 24) => `<svg class="ico" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;
const LOGO = '<svg class="logo" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M3 9.5c3-3 6-3 9 0s6 3 9 0M3 15.5c3-3 6-3 9 0s6 3 9 0"/></svg>';
const PHONE_SVG = `<svg viewBox="0 0 24 24" width="32" height="32" fill="#fff" aria-hidden="true"><path d="${PATHS.phone}"/></svg>`;

const reasonsList = (c) => `<ul class="flags">${c.risk.reasons.map((r) => `<li>${esc(r.plain)}</li>`).join('')}</ul>`;
const dateLabel = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// ---------- Rose's bank app (fictional "Tidewell Community Bank") ----------
function callPill(s) {
  if (s.call.real) {
    return s.call.status === 'active'
      ? `<p class="call-pill is-real" role="status"><span class="call-dot" aria-hidden="true"></span>On a phone call <span data-calltime>${callTime(s.call.elapsed)}</span><span class="call-pill-line">${s.optIn ? 'Your bank sees "on a call: yes". Never the call itself.' : 'Not shared with your bank (you turned it off).'}</span></p>`
      : '';
  }
  return s.call.status === 'active' && !s.call.open
    ? `<button class="call-pill" data-act="openCall" aria-label="Return to the call, ${callTime(s.call.elapsed)}"><span class="call-dot" aria-hidden="true"></span>${CALLER_ID} <span data-calltime>${callTime(s.call.elapsed)}</span><span class="call-pill-line">“${esc(scriptLine(s))}”</span></button>`
    : '';
}

function tabbar(s) {
  const tabs = [['home', 'Accounts', 'home', 'go'], ['pay', 'Pay', 'send', 'startSend'], ['activity', 'Activity', 'list', 'go'], ['settings', 'Safety', 'shield', 'go']];
  return `<nav class="tabbar" aria-label="Bank app">
    ${tabs.map(([k, l, i, act]) => {
      const on = s.rose.screen === k;
      return `<button class="tab ${on ? 'is-on' : ''}" data-act="${act}" data-arg="${act === 'go' ? k : ''}" ${on ? 'aria-current="page"' : ''}>${icon(i, 24)}<span>${l}</span></button>`;
    }).join('')}
  </nav>`;
}

function roseScreen(s, title, body, { tabs = true, back = false } = {}) {
  return `${callPill(s)}
    <header class="nav">
      ${back ? `<button class="nav-back" data-act="back" aria-label="Back">${icon('back', 26)}</button>` : '<span class="nav-sp"></span>'}
      <span class="nav-t">${title}</span><span class="nav-sp"></span>
    </header>
    <div class="body">${body}</div>
    ${tabs ? tabbar(s) : ''}`;
}

function welcome() {
  return `
    <div class="welcome">
      <p class="wl-brand">${dog({ size: 40 })}<span>Scamdog</span></p>
      <h1 class="h1" tabindex="-1">Try Scamdog on a phone</h1>
      <p class="lead">A pretend bank app with Scamdog built in. Everything is fictional.</p>
      <div class="group">
        ${Object.entries(STORIES).map(([id, st]) => `
          <button class="row story" data-act="startStory" data-arg="${id}">
            <span class="row-main"><span class="row-t">${esc(st.title)}</span><span class="row-s">${esc(st.blurb)}</span></span>${icon('chev', 20)}
          </button>`).join('')}
      </div>
      <p class="fine">Student prototype for the Conrad Challenge. Not connected to any bank. For full screen: Share → Add to Home Screen.</p>
    </div>`;
}

function txRow(s, a) {
  const sub = `${esc(typeLabel(s, a.type))} · ${a.session ? `Today ${shortTime(a.at)}` : dateLabel(a.at)}`;
  const pill = a.status === 'sent' ? '' : `<span class="pill-s ${statusClass[a.status]}">${statusText[a.status]}</span>`;
  return `<li class="tx"><span class="tx-av" aria-hidden="true">${esc(a.name[0])}</span>
    <span class="tx-main"><span class="tx-name">${esc(a.name)}</span><span class="tx-sub">${sub}</span></span>
    <span class="tx-amt"><span>−${money(a.amount)}</span>${pill}</span></li>`;
}

function home(s) {
  const cust = s.data.customer;
  const quick = (ic, label, act, arg = '') => `<button class="qa" data-act="${act}" data-arg="${arg}"><span class="qa-ic">${icon(ic, 24)}</span><span>${label}</span></button>`;
  return `${callPill(s)}
    <header class="band">
      <div class="band-top"><span class="brand">${LOGO}Tidewell</span><span class="band-icons" aria-hidden="true">${icon('bell', 22)}<span class="initial">${esc(cust.name[0])}</span></span></div>
      <h1 class="greet" id="h-home" tabindex="-1">Good morning, ${esc(cust.name)}</h1>
    </header>
    <div class="body home-body">
      <section class="acct" aria-label="Account">
        <p class="acct-top"><span>${esc(cust.accountLabel)}</span><span class="tag">Fictional</span></p>
        <p class="acct-bal">${money(balanceOf(s))}</p>
        <p class="acct-sub">Available balance</p>
      </section>
      <div class="quick">
        ${quick('send', 'Send money', 'startSend')}
        ${quick('list', 'Activity', 'go', 'activity')}
        ${quick('shield', 'Scamdog', 'go', 'settings')}
      </div>
      <section class="panel">
        <div class="panel-head"><h2 class="sec-h">Recent activity</h2><button class="link-btn" data-act="go" data-arg="activity">See all</button></div>
        <ul class="txs">${activityOf(s).slice(0, 3).map(txRow.bind(null, s)).join('')}</ul>
      </section>
    </div>
    ${tabbar(s)}`;
}

function activity(s) {
  return roseScreen(s, 'Activity', `
    <h1 class="h1 sr-only" tabindex="-1">Activity</h1>
    <section class="panel"><ul class="txs">${activityOf(s).map(txRow.bind(null, s)).join('')}</ul></section>
    <p class="fine">All payments are fictional.</p>`);
}

function settings(s) {
  const tc = s.data.customer.trustedContact;
  return roseScreen(s, 'Safety', `
    <h1 class="h1" tabindex="-1">Scamdog safety check</h1>
    <section class="panel pad">
      <h2 class="h3">Trusted contact</h2>
      <p><strong>${esc(tc.name)}</strong> · ${esc(tc.relation)} <span class="pill-s ok">Active</span></p>
      <p class="muted small">If your bank pauses a risky payment, ${esc(tc.name)} checks with you. The bank decides.</p>
    </section>
    <section class="panel pad">
      <div class="row-between">
        <h2 class="h3" id="optin-l">Share "on a call" with my bank</h2>
        <button class="switch" role="switch" aria-checked="${s.optIn}" aria-labelledby="optin-l" data-act="setOptIn" data-arg="${!s.optIn}"><span class="switch-thumb"></span></button>
      </div>
      <p class="muted small">Yes/no only. Scamdog never hears your calls.</p>
    </section>
    <section class="panel pad">
      <h2 class="h3">Scamdog never</h2>
      <ul class="flags"><li>Listens to your calls</li><li>Holds or moves money (only your bank can)</li><li>Stores account numbers or balances</li></ul>
    </section>`);
}

function sendFlow(s) {
  const d = s.draft || {};
  const st = s.story ? STORIES[s.story].suggest : null;
  const err = s.rose.error ? `<p class="error" role="alert">${esc(s.rose.error)}</p>` : '';
  const hintWho = s.story === 'contractor' ? 'Your roofer' : 'The caller said';
  const hint = (act, arg, text) => `<button class="hint" data-act="${act}" data-arg="${esc(arg)}"><span class="hint-l">Story</span><span class="hint-t">${hintWho}: <strong>${text}</strong></span>${icon('chev', 18)}</button>`;
  const steps = { payee: 1, amount: 2, method: 3, review: 4 };
  const top = (t) => `<p class="step-n">Step ${steps[s.rose.screen]} of 4</p><h1 class="h1" tabindex="-1">${t}</h1>`;
  let body = '';
  if (s.rose.screen === 'payee') {
    body = `${top('Who are you paying?')}
      ${st ? hint('newPayee', st.payeeName, esc(st.payeeName)) : ''}
      <form data-form="payee" class="form" autocomplete="off">
        <label for="payee-name">New payee</label>
        <input id="payee-name" name="name" maxlength="40" placeholder="Name of person or company" autocapitalize="words">
        ${err}
        <button class="btn btn-primary" type="submit">Continue</button>
      </form>
      <h2 class="sec-h">Saved payees</h2>
      <ul class="group">${payeesOf(s.data).map((p) => `<li><button class="row" data-act="pickPayee" data-arg="${p.id}"><span class="tx-av" aria-hidden="true">${esc(p.name[0])}</span><span class="row-main"><span class="row-t">${esc(p.name)}</span></span>${icon('chev', 20)}</button></li>`).join('')}</ul>`;
  } else if (s.rose.screen === 'amount') {
    body = `${top('How much?')}
      <p class="muted">To <strong class="ink">${esc(d.payeeName)}</strong>${d.isNew ? ' <span class="pill-s hold">New payee</span>' : ''}</p>
      ${st && st.payeeName === d.payeeName ? hint('setAmount', st.amount, money(st.amount)) : ''}
      <form data-form="amount" class="form" autocomplete="off">
        <label for="amount">Amount</label>
        <div class="money-in"><span aria-hidden="true">$</span><input id="amount" name="amount" inputmode="decimal" placeholder="0.00" value="${d.amount ?? ''}"></div>
        ${err}
        <p class="muted small">Available: ${money(balanceOf(s))}</p>
        <button class="btn btn-primary" type="submit">Continue</button>
      </form>`;
  } else if (s.rose.screen === 'method') {
    body = `${top('How do you want to send it?')}
      <ul class="group">${METHODS.map((m) => {
        const isHint = st && st.type === m && st.payeeName === d.payeeName;
        return `<li><button class="row ${isHint ? 'is-hint' : ''}" data-act="pickMethod" data-arg="${m}">
          <span class="row-main"><span class="row-t">${esc(typeLabel(s, m))}${isHint ? ` <span class="hint-l">${hintWho}</span>` : ''}</span></span>${icon('chev', 20)}</button></li>`;
      }).join('')}</ul>`;
  } else if (s.rose.screen === 'review') {
    body = `${top('Review and send')}
      <dl class="review">
        <div><dt>To</dt><dd>${esc(d.payeeName)}</dd></div>
        <div><dt>Amount</dt><dd class="big">${money(d.amount)}</dd></div>
        <div><dt>How</dt><dd>${esc(typeLabel(s, d.type))} <button class="link-btn" data-act="changeMethod">Change</button></dd></div>
        <div><dt>From</dt><dd>${esc(s.data.customer.accountLabel)}</dd></div>
      </dl>
      <div class="push">${btn(`Send ${money(d.amount)}`, 'send')}</div>`;
  }
  return roseScreen(s, 'Send money', body, { tabs: false, back: true });
}

const badge = (kind, ic) => `<div class="badge ${kind}" aria-hidden="true">${icon(ic, 34)}</div>`;

function result(s) {
  const c = activeCase(s);
  if (!c) return home(s);
  const p = c.payment;
  const tc = s.data.customer.trustedContact;
  const notice = s.rose.notice ? `<div class="notice" role="alert">${icon('info', 22)}<p>${esc(s.rose.notice)}</p></div>` : '';
  const done = `<div class="push">${btn('Back to accounts', 'go', 'home', 'btn-secondary')}</div>`;
  const payCard = (extra = '') => `<dl class="review">
      <div><dt>Amount</dt><dd class="big">${money(p.amount)}</dd></div>
      <div><dt>To</dt><dd>${esc(p.payeeName)}</dd></div>${extra}</dl>`;
  let body = '';
  switch (c.status) {
    case 'sent':
      body = `<div class="res-top">${badge('ok', 'check')}<h1 class="h1" tabindex="-1">Payment sent</h1>
        <p class="muted">${c.outcome === 'sent_after_quick_check' ? 'Thanks for answering.' : 'Scamdog checked it. Nothing unusual.'}</p></div>
        ${payCard()}${done}`;
      break;
    case 'quick_check':
      body = `<div class="res-top">${badge('info', 'info')}<h1 class="h1" tabindex="-1">One quick question</h1>
        <p class="lead">Did anyone you don't know ask you to send this money?</p></div>
        <div class="group">
          <button class="row" data-act="quickCheck" data-arg="no_one"><span class="row-main"><span class="row-t">No, this is my own idea</span></span>${icon('chev', 20)}</button>
          <button class="row" data-act="quickCheck" data-arg="someone"><span class="row-main"><span class="row-t">Yes, someone asked me</span></span>${icon('chev', 20)}</button>
          <button class="row" data-act="quickCheck" data-arg="unsure"><span class="row-main"><span class="row-t">I'm not sure</span></span>${icon('chev', 20)}</button>
        </div>
        <p class="muted small center">There's no wrong answer. If you're not sure, ${esc(tc.name)} can help.</p>`;
      break;
    case 'held': {
      const direct = c.flags.includes('bank_direct_verification') || c.flags.includes('expired_pending_bank');
      body = `<div class="res-top">${badge('hold', 'pause')}<h1 class="h1" tabindex="-1">Payment on hold</h1>
        <p class="lead">Your money has <strong>not</strong> left your account.</p></div>
        ${payCard(`<div><dt>Hold ends in</dt><dd><span class="countdown" data-countdown="${c.holdEndsAt}">${duration(c.holdEndsAt - s.now)}</span> <span class="muted small">(simulated)</span></dd></div>`)}
        <section class="plain">
          <h2 class="h3 sd-h">${pawShield(20)} Why it was paused</h2>
          ${reasonsList(c)}
        </section>
        <p class="next">${direct ? 'Your bank will call you on your saved number.' : `${esc(tc.name)} will call you to check.`} Your bank makes the final decision.</p>
        <p class="calm">Someone on the phone rushing you? It's OK to hang up.</p>
        ${notice}
        <div class="stack push">
          ${btn('Cancel this payment', 'roseCancel')}
          ${btn('Send it anyway', 'roseRelease', '', 'btn-text')}
        </div>`;
      break;
    }
    case 'ready_for_review':
      body = `<div class="res-top">${badge('hold', 'pause')}<h1 class="h1" tabindex="-1">Almost done</h1>
        <p class="lead">${esc(tc.name)} checked with you. Your bank is doing a final review.</p></div>
        ${payCard()}
        <div class="push">${btn('Cancel this payment', 'roseCancel', '', 'btn-secondary')}</div>`;
      break;
    case 'released':
      body = `<div class="res-top">${badge('ok', 'check')}<h1 class="h1" tabindex="-1">Payment sent</h1>
        <p class="muted">Sent after a check, ${duration(c.resolvedAt - c.createdAt)} later (simulated). Pausing is always OK.</p></div>
        ${payCard()}${done}`;
      break;
    case 'cancelled': {
      const scam = c.outcome === 'cancelled_scam_suspected' || c.outcome === 'cancelled_by_bank';
      body = `<div class="res-top">${badge('neutral', 'x')}<h1 class="h1" tabindex="-1">Payment cancelled</h1>
        <p class="lead">${money(p.amount)} stayed in your account.</p>
        ${scam ? `<p class="muted">${esc(tc.name)} and your bank think it was a scam. <strong class="ink">You did nothing wrong.</strong></p>` : '<p class="muted">Good call to pause.</p>'}</div>
        ${done}`;
      break;
    }
  }
  return roseScreen(s, 'Payment', body, { tabs: false });
}

// ---------- The fictional scam call (phone-style call screen) ----------
function callScreen(s) {
  if (s.call.status === 'ringing') {
    return `<div class="call ringing">
      <div class="caller"><p class="call-sim">Simulated call</p>
        <h1 class="h1 call-name" tabindex="-1">${CALLER_ID}</h1>
        <p class="call-num">${SCAMMER_NUMBER}</p></div>
      <div class="call-actions">
        <button class="round decline" data-act="declineCall"><span class="round-c">${PHONE_SVG}</span><span class="round-l">Decline</span></button>
        <button class="round accept" data-act="acceptCall"><span class="round-c">${PHONE_SVG}</span><span class="round-l">Accept</span></button>
      </div></div>`;
  }
  return `<div class="call active">
    <div class="caller"><p class="call-sim">Simulated call</p><h1 class="h1 call-name" tabindex="-1">${CALLER_ID}</h1><p class="call-num" data-calltime>${callTime(s.call.elapsed)}</p></div>
    <figure class="caption" aria-live="polite"><figcaption>Caller · fictional script</figcaption><blockquote>“${esc(scriptLine(s))}”</blockquote></figure>
    <p class="call-note">Scamdog can't hear this call. Only "on a call: yes" is shared.${s.optIn ? '' : ' (Rose turned that off.)'}</p>
    <div class="call-actions">
      <button class="round app" data-ui="voice" aria-pressed="${!ui.voice}"><span class="round-c">${icon(ui.voice ? 'speaker' : 'muted', 30)}</span><span class="round-l">${ui.voice ? 'Mute caller' : 'Unmute'}</span></button>
      <button class="round app" data-act="minimizeCall"><span class="round-c">${icon('grid', 30)}</span><span class="round-l">Open bank app</span></button>
      <button class="round decline" data-act="hangUp"><span class="round-c">${PHONE_SVG}</span><span class="round-l">Hang up</span></button>
    </div></div>`;
}

// ---------- Maya's phone ----------
function mayaPhone(s) {
  const c = activeCase(s);
  const cust = s.data.customer;
  if (s.maya.calling) {
    return `<div class="call active maya-call">
      <div class="caller"><p class="call-sim">Simulated call</p><h1 class="h1 call-name" tabindex="-1">Mom</h1><p class="call-num">calling… · ${esc(cust.savedPhone)}</p></div>
      <p class="call-note center">Maya uses Rose's saved number, never one from a text or the caller.</p></div>`;
  }
  const appbar = `<header class="nav maya-nav"><span class="nav-sp"></span><span class="nav-t brand-sm">${LOGO}Tidewell</span><span class="nav-sp nav-sub">Trusted contact</span></header>`;
  if (s.maya.screen === 'lock' || !c || (!needsMaya(s) && s.maya.screen !== 'done')) {
    const head = `<span class="ln-head"><span class="ln-app-ic">${LOGO}</span><span class="ln-app">TIDEWELL</span><span class="ln-when">now</span></span>`;
    const note = needsMaya(s)
      ? `<button class="lock-note" data-act="mayaOpen">${head}<strong>${esc(cust.name)}'s payment needs your help</strong><span>A payment was paused. Tap to check it with her.</span></button>`
      : c && ['cancelled', 'released', 'ready_for_review'].includes(c.status)
        ? `<div class="lock-note static">${head}<strong>${c.status === 'cancelled' ? `${esc(cust.name)}'s payment was cancelled` : c.status === 'released' ? `${esc(cust.name)}'s payment was sent` : 'Thanks. The bank is doing a final review.'}</strong></div>`
        : '<p class="lock-safe">No notifications</p>';
    const d = new Date(s.now);
    return `<div class="lock">
      <p class="lock-date">${d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
      <p class="lock-time">${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/, '')}</p>
      <h1 class="sr-only" tabindex="-1">Maya's phone, lock screen</h1>${note}</div>`;
  }
  if (s.maya.screen === 'code') {
    return `${appbar}<div class="body">
      <h1 class="h1" tabindex="-1">Sign in to check</h1>
      <p class="muted">Enter the 6-digit code we sent you.</p>
      <form data-form="code" class="form" autocomplete="off">
        <label for="code">Security code</label>
        <input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" class="code-in" aria-invalid="${s.maya.codeError}" ${s.maya.codeError ? 'aria-describedby="code-err"' : ''}>
        ${s.maya.codeError ? '<p class="error" id="code-err" role="alert">That code did not match. Try again.</p>' : ''}
        <p class="muted small">Demo code: <strong class="ink">${esc(s.data.bankRules.demoMfaCode)}</strong> (simulated)</p>
        <button class="btn btn-primary" type="submit">Verify</button>
        <button class="btn btn-text" type="button" data-act="fillCode">Fill demo code</button>
      </form></div>`;
  }
  if (s.maya.screen === 'check' && c.status === 'held') {
    const called = c.contact.called;
    return `${appbar}<div class="body">
      <h1 class="h1" tabindex="-1">Is ${esc(cust.name)}'s payment real?</h1>
      <dl class="review">
        <div><dt>Amount</dt><dd class="big">${money(c.payment.amount)}</dd></div>
        <div><dt>To</dt><dd>${esc(c.payment.payeeName)}</dd></div>
        <div><dt>Hold ends in</dt><dd><span class="countdown" data-countdown="${c.holdEndsAt}">${duration(c.holdEndsAt - s.now)}</span> <span class="muted small">(simulated)</span></dd></div>
      </dl>
      <section class="plain"><h2 class="h3 sd-h">${pawShield(20)} Red flags</h2>${reasonsList(c)}</section>
      ${called
        ? `<p class="done-line">${icon('check', 20)} You called ${esc(cust.name)}.</p>
           <p class="muted small">Your answer goes to the bank's rules. The bank decides.</p>
           <div class="stack">
             ${btn("Yes, it's real", 'mayaAnswer', 'yes')}
             ${btn('No, this looks like a scam', 'mayaAnswer', 'no', 'btn-stop')}
           </div>`
        : `<p>First, call ${esc(cust.name)} on her saved number. Not a number from a text or the caller.</p>
           <div class="stack">${btn(`${icon('phone', 20)} Call ${esc(cust.name)}`, 'mayaCall')}</div>`}
      ${btn(`I couldn't reach ${esc(cust.name)}`, 'mayaAnswer', 'unreachable', 'btn-text')}
      </div>`;
  }
  const msg = {
    cancelled: `The bank cancelled the payment and flagged it to its fraud team. Check in on ${esc(cust.name)}: it's never her fault.`,
    ready_for_review: 'You confirmed it. Because it is $5,000 or more, a bank officer does a final review.',
    released: 'You confirmed it, and the bank released the payment.',
    held: `The hold stays. The bank will check with ${esc(cust.name)} directly.`,
  }[c.status] || '';
  return `${appbar}<div class="body"><div class="res-top">${badge('ok', 'check')}<h1 class="h1" tabindex="-1">Thank you</h1><p class="lead">${msg}</p></div></div>`;
}

// ---------- Bank view ----------
function bankView(s) {
  const c = activeCase(s);
  const head = `<header class="bank-bar"><span class="brand-sm">${LOGO}Tidewell <span class="bank-bar-sub">Fraud console</span></span><span class="sim">SIMULATED</span></header>`;
  if (!c) return `${head}<div class="body"><h1 class="h1" tabindex="-1">No paused payments</h1><p class="muted">Payments from Rose's phone show up here.</p></div>`;
  const r = c.risk;
  const canAct = c.status === 'ready_for_review' || (c.status === 'held' && (c.flags.includes('bank_direct_verification') || c.flags.includes('expired_pending_bank')));
  return `${head}<div class="body bank-body">
    <h1 class="h1" tabindex="-1">${esc(c.id)} <span class="pill-s ${statusClass[c.status]}">${statusText[c.status]}</span></h1>
    <p class="pay-line">${money(c.payment.amount)} → ${esc(c.payment.payeeName)} · ${esc(typeLabel(s, c.payment.type))}</p>
    <p class="authority">Scamdog scores. The <strong>bank rules engine</strong> holds, releases or cancels.</p>
    <section class="panel pad">
      <h2 class="h3">Risk score <span class="sim">SIMULATED</span></h2>
      <div class="score-bar" role="img" aria-label="Score ${r.score} out of 100"><span style="width:${Math.min(100, r.score)}%" class="lv-${c.level}"></span></div>
      <p><strong>${r.score} · ${c.level.toUpperCase()}</strong> <span class="muted small">(lines at ${r.thresholds.medium} and ${r.thresholds.high}, illustrative)</span></p>
      <table class="signals"><tbody>
        ${r.reasons.map((x) => `<tr><td>${esc(x.plain)}</td><td>+${x.points}</td></tr>`).join('')}
      </tbody></table>
    </section>
    ${canAct ? `<section class="panel pad"><h2 class="h3">Officer decision</h2>
      <p class="small muted">${c.status === 'ready_for_review' ? `Rule H-3: verified by ${esc(c.verifier.name)}. $5,000 or more, so an officer approves.` : 'Rule H-5: the bank checks with the customer directly first.'}</p>
      ${s.bank.notice ? `<p class="error" role="alert">${esc(s.bank.notice)}</p>` : ''}
      <div class="stack" style="margin-top:.6rem">${btn('Approve and release', 'officer', 'OFFICER_APPROVE')}${btn('Cancel payment', 'officer', 'OFFICER_CANCEL', 'btn-stop')}</div></section>` : ''}
    ${c.flags.includes('holder_release_attempt') ? '<p class="flag-note">Customer tried to send it alone. Blocked by rule H-1. Possible coaching by a caller.</p>' : ''}
    <section class="panel pad"><h2 class="h3">Audit log</h2>
      <ol class="log">${c.log.slice().reverse().map((l) => `<li><span class="log-t">${shortTime(l.t)}</span> <strong>${esc(l.actor)}:</strong> ${esc(l.text)}</li>`).join('')}</ol>
    </section></div>`;
}

// ---------- Screens ----------
const isCallShown = (s) => s.view === 'rose' && (s.call.status === 'ringing' || (s.call.status === 'active' && s.call.open));

function screenHtml(s) {
  if (s.view === 'maya') return mayaPhone(s);
  if (s.view === 'bank') return bankView(s);
  if (s.rose.screen === 'welcome') return welcome(s);
  if (isCallShown(s)) return callScreen(s);
  if (['payee', 'amount', 'method', 'review'].includes(s.rose.screen)) return sendFlow(s);
  if (s.rose.screen === 'result') return result(s);
  if (s.rose.screen === 'activity') return activity(s);
  if (s.rose.screen === 'settings') return settings(s);
  return home(s);
}

function screenKey(s) {
  return [s.view, s.story, s.rose.screen, s.call.status, s.call.open, s.maya.screen, s.maya.calling, activeCase(s)?.id, activeCase(s)?.status].join('|');
}

/** Draw one screen into a container. Keeps scroll, half-typed text, the cursor and focus when the same screen redraws. */
function renderInto(el, s, id) {
  const key = screenKey(s);
  const same = key === ui.keys[id];
  el.className = `screen v-${s.view} ${isCallShown(s) ? 'is-call' : ''}`;
  const keepScroll = same ? el.scrollTop : 0;
  const active = document.activeElement;
  const focusSel = active && el.contains(active) && (active.dataset.act || active.dataset.ui)
    ? (active.dataset.act ? `[data-act="${active.dataset.act}"][data-arg="${CSS.escape(active.dataset.arg || '')}"]` : `[data-ui="${active.dataset.ui}"]`)
    : null;
  const typed = same ? [...el.querySelectorAll('input[id]')].map((i) => ({ id: i.id, v: i.value, focus: i === active, a: i.selectionStart, b: i.selectionEnd })) : [];
  el.innerHTML = screenHtml(s);
  el.scrollTop = keepScroll;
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
  const screen = $('screen');
  if (MODE === 'join' && (!ui.joined || !remote)) { renderJoinGate(screen); return; }
  const s = MODE === 'join' ? { ...store.state, view: 'rose' } : store.state;
  const changed = renderInto(screen, s, 'main');
  screen.classList.toggle('is-welcome', s.view === 'rose' && s.rose.screen === 'welcome');
  const live = ui.linked && ui.hostOnline;
  $('who').innerHTML = MODE === 'join'
    ? `Rose's phone <span class="live-dot ${live ? 'on' : ''}">${live ? 'Live' : 'Reconnecting…'}</span>`
    : esc(s.rose.screen === 'welcome' && s.view === 'rose' ? 'Phone demo' : VIEW_LABEL[s.view]);

  const coach = s.view === 'rose' && s.rose.screen === 'welcome' ? null : coachFor(s);
  $('coach').hidden = !coach || !ui.tips;
  $('tips-on').hidden = !coach || ui.tips;
  if (coach) {
    $('coach-text').textContent = coach.text;
    const showAct = coach.action && !(MODE === 'join' && coach.action.act === 'view');
    $('coach-act').innerHTML = showAct ? btn(esc(coach.action.label), coach.action.act, coach.action.arg, 'btn-coach btn-sm') : '';
  }
  renderSheet(s);
  if (changed) screen.querySelector('.h1, h1, #h-home')?.focus({ preventScroll: true });
  if (s.announce) $('announcer').textContent = s.announce;
  sound(s);
}

function renderJoinGate(screen) {
  screen.className = 'screen is-welcome';
  $('who').textContent = "Rose's phone";
  $('coach').hidden = true; $('tips-on').hidden = true;
  renderSheet(null);
  if (!ui.joined) {
    screen.innerHTML = `<div class="welcome">
      <p class="wl-brand">${dog({ size: 40 })}<span>Scamdog live demo</span></p>
      <h1 class="h1" tabindex="-1">This phone is Rose's phone</h1>
      <p class="lead">The presenter's laptop shows Maya's phone and the bank. Everything is fictional.</p>
      <p class="muted">Turn your sound on: the fake caller talks.</p>
      ${btn('Join the live demo', '', '', 'btn-primary', 'data-ui="join"')}
      <p class="fine"><a href="./">Use this phone on its own instead</a></p></div>`;
  } else {
    screen.innerHTML = `<div class="welcome"><h1 class="h1" tabindex="-1">Waiting for the laptop…</h1>
      <p class="muted">On the laptop, open the live demo page. If this takes more than a few seconds, check that both are on the same Wi-Fi and that tools/live_server.py is running.</p></div>`;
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
      <div class="row-between"><h2 class="h2" id="sheet-h">Demo menu</h2><button class="btn btn-ghost btn-sm" data-ui="close">Close</button></div>
      ${MODE === 'solo' ? `<h3 class="h3">Switch phone</h3>
      <div class="seg">
        ${['rose', 'maya', 'bank'].map((v) => `<button class="seg-b ${s.view === v ? 'is-on' : ''}" data-act="view" data-arg="${v}" data-close>${VIEW_LABEL[v]}${v === 'maya' ? mayaDot : ''}</button>`).join('')}
      </div>` : ''}
      <h3 class="h3">Stories</h3>
      <div class="seg">${Object.entries(STORIES).map(([id, st]) => `<button class="seg-b ${s.story === id ? 'is-on' : ''}" data-act="startStory" data-arg="${id}" data-close>${esc(st.title)}</button>`).join('')}</div>
      ${s.story === 'realcall' ? `<h3 class="h3">Real phone call</h3>
      <p class="fine">Call detector: ${ui.detector === 'ready' ? (ui.inCall ? 'phone call noticed' : 'ready') : 'tap anywhere to turn it on'}. If it misses the call, mark it here.</p>
      <div class="seg">${s.call.status === 'active'
    ? '<button class="seg-b" data-act="realCall" data-arg="false" data-close>Mark: call ended</button>'
    : '<button class="seg-b" data-act="realCall" data-arg="true" data-close>Mark: Rose is on a call</button>'}</div>` : ''}
      <div class="seg"><button class="seg-b" data-ui="voice">Caller voice: ${ui.voice ? 'on' : 'off'}</button></div>
      <div class="stack sheet-foot">
        <button class="btn btn-ghost btn-sm" data-act="reset" data-close>Reset demo</button>
        ${MODE === 'solo' ? '<a class="btn btn-ghost btn-sm" href="?live">Side-by-side view (laptop)</a>' : '<a class="btn btn-ghost btn-sm" href="./">Leave live demo</a>'}
        <a class="btn btn-ghost btn-sm" href="../">About Scamdog</a>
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
        <strong class="live-title">Scamdog live demo</strong>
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
          <div class="pane-fit"><div class="pane-dev ${v === 'bank' ? 'is-console' : ''}"><div class="screen" data-pane="${v}"></div></div></div>
        </section>`).join('')}
      </div>
      <footer class="live-guide"><span class="coach-dot" aria-hidden="true"></span><p id="live-guide-text"></p><span id="live-guide-act"></span></footer>
    </div>`);
  const fit = () => {
    const bar = document.querySelector('.live-bar').offsetHeight + document.querySelector('.flow-wrap').offsetHeight + document.querySelector('.live-guide').offsetHeight;
    const k = Math.min((innerHeight - bar - 70) / 844, (innerWidth - 120) / (3 * 390), 1.05);
    document.documentElement.style.setProperty('--k', Math.max(0.45, k).toFixed(3));
  };
  addEventListener('resize', fit); fit();
  ui.fit = fit;
}

const FLOW_MARK = { done: 'check', stop: 'x', now: 'pause', flag: 'alert' };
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
  if (chrome() !== before) ui.fit?.();
  $('live-guide-act').innerHTML = coach.action && coach.action.act !== 'view' ? btn(esc(coach.action.label), coach.action.act, coach.action.arg, 'btn-coach btn-sm') : '';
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
  const check = () => {
    if (document.visibilityState !== 'visible' || Date.now() - shownAt < 2500) return;
    if (ac.state === 'interrupted' && !ui.inCall) { ui.inCall = true; callSeen(true); }
    else if (ac.state === 'running' && ui.inCall) { ui.inCall = false; callSeen(false); }
  };
  ac.onstatechange = () => setTimeout(check, 50);
  setInterval(() => { if (ac.state !== 'running') ac.resume?.().catch(() => {}); check(); }, 1500);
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
    if (m.type === 'act' && typeof m.act === 'string' && m.act !== 'view') store.act(m.act, m.arg);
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
function onClick(e) {
  const u = e.target.closest('[data-ui]');
  if (u) {
    unlockAudio();
    const k = u.dataset.ui;
    if (k === 'menu') ui.sheet = !ui.sheet;
    if (k === 'close') { ui.sheet = false; setTimeout(() => $('menu-btn')?.focus(), 0); }
    if (k === 'tips-off') ui.tips = false;
    if (k === 'tips-on') ui.tips = true;
    if (k === 'voice') { ui.voice = !ui.voice; if (!ui.voice) stopVoice(); else ui.spoken = ''; }
    if (k === 'join') { ui.joined = true; connectJoin(); }
    render();
    return;
  }
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  unlockAudio();
  const { act, arg } = b.dataset;
  if (act === 'fillCode') { const i = b.closest('.screen')?.querySelector('#code'); if (i) { i.value = store.state.data.bankRules.demoMfaCode; i.focus(); } return; }
  if (act === 'view' && MODE !== 'solo') {
    if (MODE === 'live') { ui.flash = arg; render(); setTimeout(() => { ui.flash = null; render(); }, 1600); }
    return;
  }
  if (b.hasAttribute('data-close')) ui.sheet = false;
  if (act === 'startStory' || act === 'reset') ui.spoken = '';
  store.act(act, arg);
  if (MODE !== 'live' && (act === 'view' || act === 'startStory' || act === 'reset')) $('screen').scrollTop = 0;
  if (b.hasAttribute('data-close') || act === 'startStory') render();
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
    if (MODE === 'live') buildLive();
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
    const el = $('screen') || document.body;
    el.innerHTML = `<div class="body"><h1 class="h1">Could not start the demo</h1><p>${esc(err.message)}</p><p>Open it through a web address (not by double-clicking the file).</p></div>`;
  }
  if ('serviceWorker' in navigator && window.isSecureContext && MODE === 'solo') navigator.serviceWorker.register('sw.js').catch(() => {});
}

main();
