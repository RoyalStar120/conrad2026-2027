// Scamdog app screens (call page). Pure: state in, HTML out. The state comes from src/phone/session.js,
// so the risk score, the hold and every bank decision are the real demo engine. All fictional.
import { createSession, activeCase, balanceOf, needsMaya, activityOf, payeesOf, STORIES, METHODS, SCAMMER_NUMBER } from '../phone/session.js';
import { esc, money, duration, shortTime } from '../ui/format.js';
import { dog } from '../ui/mascot.js';

const PATHS = {
  menu: 'M4 7h16M4 12h16M4 17h16', bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  home: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-6h4v6', list: 'M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21zM9 8h6M9 12h6',
  swap: 'M8 4v15M8 19l-4-4M8 19l4-4M16 20V5M16 5l-4 4M16 5l4 4', shield: 'M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6zM9 12l2.2 2.2L15 10',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', chev: 'm9 5 7 7-7 7', back: 'M20 12H4M10 5l-7 7 7 7',
  pause: 'M9 6v12M15 6v12', check: 'm5 12.5 4.5 4.5L19 7.5', x: 'M6.5 6.5l11 11M17.5 6.5l-11 11', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.6v.01',
  up: 'M12 20V4M5 11l7-7 7 7', wallet: 'M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7V6a2 2 0 0 1 2-2h12v3M16.5 13.5h.01',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c.6-4 3.6-6 7.5-6s6.9 2 7.5 6', sound: 'M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5v.01',
  bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', ach: 'M4 9h16M4 9l8-5 8 5M6 9v8M10 9v8M14 9v8M18 9v8M4 20h16', p2p: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c.4-3.5 2.7-5.5 6-5.5M14 16h7M18 13l3 3-3 3',
  wire: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4', crypto: 'M9 5v14M9 6h4.5a3 3 0 0 1 0 6H9M9 12h5.5a3 3 0 0 1 0 6H9M11 3.5V6M11 18v2.5', giftcard: 'M4 10h16v10H4zM3 6.5h18V10H3zM12 6.5V20M12 6.5C9 6.5 7.5 5.5 8 4s3-1 4 2.5C13 3 15.5 2.5 16 4s-1 2.5-4 2.5',
  phone: 'M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.6.1.3 0 .7-.2 1z',
};
export const icon = (n, size = 24) => `<svg class="ico" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;
export const EARS = '<svg class="ears" viewBox="0 0 108 46" aria-hidden="true"><path d="M6 40 C6 24 13 6 23 6 C33 6 34 18 48 18 C62 18 63 6 73 6 C84 6 83 26 88 34 C91 39 96 40 102 40"/></svg>';

const attr = (act, arg = '') => `data-act="${act}" data-arg="${esc(arg)}"`;
const btn = (label, act, arg = '', cls = '') => `<button class="btn ${cls}" ${attr(act, arg)}>${label}</button>`;
const typeLabel = (s, t) => s.data.riskConfig.typeLabels[t] || t;
export const callTime = (ms) => { const n = Math.floor(ms / 1000); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
export const scriptLine = (s) => s.data.scamScript.rows[s.call.line]?.scammer || '';
const dateLabel = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const STATUS = { sent: 'Sent', released: 'Sent after check', cancelled: 'Cancelled', held: 'On hold', quick_check: 'Waiting', ready_for_review: 'Bank reviewing', new: 'New' };
const CALLER_ID = 'Tidewell Bank'; // caller ID can be faked; that is the point of the story

// ---------- shared pieces ----------
export const statusBar = (s) => `<div class="sb" aria-hidden="true"><span data-sbtime>${new Date(s.now).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/, '')}</span>
  <svg viewBox="0 0 74 14" width="74" height="14"><path d="M0 9h3v5H0zM5 6.500h3V14H5zM10 3.500h3V14h-3zM15 0h3v14h-3z"/><path d="M33 13.500 25 5.200a11.500 11.500 0 0 1 16 0z"/><rect x="48.500" y=".5" width="22" height="13" rx="4" fill="none" stroke="currentColor"/><rect x="50.500" y="2.500" width="18" height="9" rx="2"/><path d="M72 4.500v5c1.300-.4 2-1.300 2-2.500s-.7-2.100-2-2.500z"/></svg></div>`;
const callBar = (s) => {
  if (s.view !== 'rose' || s.call.status !== 'active' || s.call.open) return ''; // Rose's phone only
  const t = `<span data-calltime>${callTime(s.call.elapsed)}</span>`;
  return s.call.real
    ? `<p class="callbar">${icon('phone', 18)}<span><b>On a phone call · ${t}</b>${s.optIn ? 'Your bank sees "on a call: yes". Never the call.' : 'Not shared with your bank.'}</span><button class="done" ${attr('realCall', 'false')} aria-label="The call ended">Ended</button></p>`
    : `<button class="callbar" ${attr('openCall')} aria-label="Return to the call">${icon('phone', 18)}<span><b>${CALLER_ID} · ${t}</b>“${esc(scriptLine(s))}”</span></button>`;
};
const nav = (on) => `<nav class="tabs" aria-label="Bank app">
  ${[['home', 'Home', 'home', 'go', 'home'], ['activity', 'Activity', 'list', 'go', 'activity'], ['send', 'Send money', 'swap', 'startSend', ''], ['settings', 'Safety', 'shield', 'go', 'settings'], ['demo', 'Stories', 'grid', 'ui', 'demo']]
    .map(([k, l, i, a, g]) => `<button class="tab${k === 'send' ? ' mid' : ''}${on === k ? ' on' : ''}" ${attr(a, g)}${on === k ? ' aria-current="page"' : ''}><span>${icon(i, k === 'send' ? 26 : 25)}</span>${l}</button>`).join('')}</nav>`;
const page = (s, { title = '', back = '', body, tab = '', cls = '' }) => `<div class="pg ${cls}">${statusBar(s)}${callBar(s)}
  ${title ? `<header class="hd">${back ? `<button class="hd-b" ${back} aria-label="Back">${icon('back', 24)}</button>` : ''}<p>${title}</p></header>` : ''}
  <div class="sc" tabindex="-1">${body}</div>${tab ? nav(tab) : ''}</div>`;
const strip = (ic, title, text, act, arg, cls = '') => `<button class="strip ${cls}" ${attr(act, arg)}><i>${icon(ic, 24)}</i><span><b>${title}</b>${text}</span>${icon('chev', 22)}</button>`;
const rows = (list) => `<dl class="rows">${list.filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const flags = (c) => c.risk.reasons.map((r) => `<li>${icon('info', 20)}<span>${esc(r.plain)}</span></li>`).join('');
/** This payment next to what Rose usually does. */
export const compareCard = (c, h = 'h2') => `<section class="card"><${h} class="h2">Compared with past payments</${h}><ul class="cmp">${c.risk.compare.rows.map((r) => `<li class="${r.fits ? '' : 'odd'}">${icon(r.fits ? 'check' : 'info', 20)}<span><small>${r.label}</small><b>${esc(r.now)}</b>${esc(r.usual)}</span><em class="chip">${r.fits ? 'Usual' : 'Unusual'}</em></li>`).join('')}</ul></section>`;
const countdown = (s, c) => `<b data-countdown="${c.holdEndsAt}">${duration(c.holdEndsAt - s.now)}</b> <small>(simulated)</small>`;

const tx = (s, a) => `<li><i class="av">${esc(a.name[0])}</i><span><b>${esc(a.name)}</b><small>${esc(typeLabel(s, a.type))} · ${a.session ? `Today, ${shortTime(a.at)}` : dateLabel(a.at)}</small></span>
  <span class="r"><b>${a.status === 'cancelled' ? `<s>${money(a.amount)}</s>` : `−${money(a.amount)}`}</b>${a.status === 'sent' ? '' : `<em class="chip">${STATUS[a.status]}</em>`}</span></li>`;

// ---------- Rose ----------
const STORY_LOOK = { scamcall: ['phone', ''], realcall: ['sound', 'white'], contractor: ['home', 'amber'], free: ['swap', 'white'] };
const stories = (all) => Object.entries(STORIES).filter(([id]) => all || id !== 'realcall').map(([id, st]) => strip(STORY_LOOK[id][0], esc(st.title), esc(st.blurb), 'startStory', id, `solo ${STORY_LOOK[id][1]}`)).join('')
  + strip('help', 'A random payment', "Normal or odd? See how it compares with Rose's past payments.", 'randomPay', '', 'solo white');

export const welcome = (s) => `<div class="pg">${statusBar(s)}<div class="sc" tabindex="-1">
  <section class="hero"><p class="big">scamdog</p>${EARS}<div><span><b>A pretend bank app</b><small>Everything is fictional</small></span></div></section>
  <h1 class="h1">Pick a story</h1>${stories(true)}
  <p class="fine">Student prototype for the Conrad Challenge. Not connected to any bank. For full screen: Share → Add to Home Screen.</p></div></div>`;
export const splash = () => `<div class="splash">${EARS}<p>scamdog</p><small>Student prototype. Everything is fictional.</small></div>`;

function home(s) {
  const cu = s.data.customer, list = activityOf(s), c = activeCase(s);
  const open = c && ['held', 'quick_check', 'ready_for_review'].includes(c.status);
  return page(s, { tab: 'home', body: `
    <div class="top"><button class="circ" ${attr('ui', 'demo')} aria-label="Stories">${icon('menu', 22)}</button><span></span>
      <button class="circ" ${open ? attr('ui', 'result') : attr('go', 'activity')} aria-label="Notifications">${icon('bell', 22)}${open ? '<i class="dot"></i>' : ''}</button><button class="circ me" ${attr('go', 'settings')} aria-label="${esc(cu.name)}'s safety settings">${esc(cu.name[0])}</button></div>
    <h1 class="sr">Good morning, ${esc(cu.name)}</h1>
    <div class="reel" tabindex="0" role="group" aria-label="Accounts">
      <section class="acct"><p>${icon('wallet', 26)}${esc(cu.accountLabel)}</p><p class="bal">${money(balanceOf(s))}</p>
        ${strip('shield', open ? 'A payment is on hold' : 'Scamdog is on', open ? 'Your money has not left. Tap to see why.' : `If a payment looks risky, ${esc(cu.trustedContact.name)} helps check.`, open ? 'ui' : 'go', open ? 'result' : 'settings')}</section>
      <section class="acct"><p>${icon('user', 26)}Trusted contact</p><p class="bal">${esc(cu.trustedContact.name)}</p>
        ${strip('phone', 'Your ' + esc(cu.trustedContact.relation), 'Calls you on your saved number.', 'go', 'settings')}</section>
    </div>
    <button class="card recent" ${attr('go', 'activity')}><span><small>Recent activity</small><b>${list.length}</b></span><span class="stack">${list.slice(0, 3).map((a) => `<i class="av">${esc(a.name[0])}</i>`).join('')}</span></button>
    <div class="sec"><h2>Practice</h2><button ${attr('ui', 'demo')}>See all ${icon('chev', 16)}</button></div>
    <section class="promo"><p><i>${EARS}</i>A fake "bank" calls</p><div><span><b>Can you spot the scam?</b><small>A fictional, simulated call</small></span>${btn('Start', 'startStory', 'scamcall', 'sm')}</div></section>
    <div class="sec"><h2>Saved payees</h2><button ${attr('startSend')}>See all ${icon('chev', 16)}</button></div>
    <div class="payees">${payeesOf(s.data).slice(0, 3).map((p) => `<button class="card" ${attr('payTo', p.id)}><i class="av">${esc(p.name[0])}</i>${esc(p.name)}</button>`).join('')}</div>` });
}

const activity = (s) => page(s, { tab: 'activity', body: `<h1 class="h1">Activity</h1>
  <section class="card"><p class="lbl">${esc(s.data.customer.accountLabel)}</p><p class="bal">${money(balanceOf(s))}</p><p class="lbl">Available balance</p></section>
  <ul class="card txs">${activityOf(s).map((a) => tx(s, a)).join('')}</ul><p class="fine">All payments are fictional.</p>` });

function settings(s) {
  const t = s.data.customer.trustedContact;
  return page(s, { tab: 'settings', body: `<h1 class="h1">Safety</h1>
    <section class="hero"><p class="big">scamdog</p>${EARS}<div><span><b>${s.optIn ? 'On, with call signal' : 'On'}</b><small>Built into your bank's app</small></span></div></section>
    <section class="card line"><i class="tile">${icon('user', 26)}</i><span><b>${esc(t.name)}, your ${esc(t.relation)}</b><small>Trusted contact. Helps check paused payments. The bank decides.</small></span></section>
    <section class="card opts">
      <div>${icon('phone', 24)}<span id="opt-l"><b>Share "on a call"</b><small>Yes or no only. Never the call itself.</small></span><button class="sw" role="switch" aria-checked="${s.optIn}" aria-labelledby="opt-l" ${attr('setOptIn', !s.optIn)}><i></i></button></div>
      <div>${icon('sound', 24)}<span><b>Listening to calls</b><small>Scamdog never does this.</small></span><em class="chip">Never</em></div>
      <div>${icon('wallet', 24)}<span><b>Holding or moving money</b><small>Only your bank can.</small></span><em class="chip">Never</em></div>
    </section>` });
}

const demo = (s, ui) => page(s, { tab: 'demo', body: `<h1 class="h1">Stories</h1><p class="sub">Pick one. Everything is fictional.</p>
  ${stories(ui.allStories)}
  ${ui.oneRole ? '' : `<div class="sec"><h2>Switch phone</h2></div>
  <section class="card opts pick">${[['rose', "Rose's phone", 'The customer'], ['maya', "Maya's phone", 'The trusted contact'], ['bank', 'Bank view', 'The fraud team']].map(([v, a, b]) => `<button ${attr('view', v)}><i class="av">${a[0]}</i><span><b>${a}</b><small>${b}</small></span>${icon('chev', 20)}</button>`).join('')}</section>`}` });

function send(s) {
  const d = s.draft || {}, st = s.story ? STORIES[s.story].suggest : null;
  const who = s.story === 'contractor' ? 'Your roofer said' : 'The caller said';
  const same = st && st.payeeName === d.payeeName;
  const err = s.rose.error ? `<p class="err" role="alert">${icon('info', 20)}${esc(s.rose.error)}</p>` : '';
  const hint = (act, arg, text) => `<button class="hint" ${attr(act, arg)}>${icon('info', 22)}<span>${who}<b>${text}</b></span>${icon('chev', 20)}</button>`;
  const steps = ['payee', 'amount', 'method', 'review'], n = steps.indexOf(s.rose.screen);
  const top = `<div class="prog" role="img" aria-label="Step ${n + 1} of 4">${steps.map((_, i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>`;
  const body = [
    () => `${top}<h1 class="h1">Who are you paying?</h1>${st ? hint('newPayee', st.payeeName, esc(st.payeeName)) : ''}
      <form class="card form" data-form="payee" autocomplete="off"><label for="payee">New payee</label><input id="payee" name="name" maxlength="40" placeholder="Person or company" autocapitalize="words">${err}<button class="btn" type="submit">Continue</button></form>
      <div class="sec"><h2>Saved payees</h2></div><section class="card opts pick">${payeesOf(s.data).map((p) => `<button ${attr('pickPayee', p.id)}><i class="av">${esc(p.name[0])}</i><span><b>${esc(p.name)}</b></span>${icon('chev', 20)}</button>`).join('')}</section>`,
    () => `${top}<h1 class="h1">How much?</h1><p class="sub">To <b>${esc(d.payeeName)}</b>${d.isNew ? ' <em class="chip">New payee</em>' : ''}</p>${same ? hint('setAmount', st.amount, money(st.amount)) : ''}
      <form class="card form amt" data-form="amount" autocomplete="off"><label for="amount">Amount</label><div><span aria-hidden="true">$</span><input id="amount" name="amount" inputmode="decimal" placeholder="0" value="${d.amount ?? ''}"></div>${err}<p class="lbl">Available: ${money(balanceOf(s))}</p><button class="btn" type="submit">Continue</button></form>`,
    () => `${top}<h1 class="h1">How do you want to send it?</h1><section class="card opts pick">${METHODS.map((m) => `<button ${attr('pickMethod', m)} class="${same && st.type === m ? 'hot' : ''}">${icon(m, 24)}<span><b>${esc(typeLabel(s, m))}</b>${same && st.type === m ? `<small>${who} to use this</small>` : ''}</span>${icon('chev', 20)}</button>`).join('')}</section>`,
    () => `${top}<h1 class="h1">Review and send</h1>${d.random ? '<p class="sub">A random test payment. Tap Send to see if it fits.</p>' : ''}<section class="card"><p class="lbl">You're sending</p><p class="bal">${money(d.amount)}</p>${rows([['To', esc(d.payeeName)], ['How', `${esc(typeLabel(s, d.type))} <button class="lk" ${attr('changeMethod')}>Change</button>`], ['From', esc(s.data.customer.accountLabel)]])}</section><div class="end">${btn(`Send ${money(d.amount)}`, 'send')}</div>`,
  ][n]();
  return page(s, { title: 'Send money', back: attr('back'), body });
}

function result(s) {
  const c = activeCase(s);
  if (!c) return home(s);
  const p = c.payment, m = esc(s.data.customer.trustedContact.name);
  const head = (cls, ic, t, sub) => `<section class="verdict ${cls}"><i>${icon(ic, 34)}</i><h1>${t}</h1><p>${sub}</p></section>`;
  const pay = (extra) => `<section class="card">${rows([['Amount', `<b class="lg">${money(p.amount)}</b>`], ['To', esc(p.payeeName)], extra])}</section>`;
  const done = `<div class="end">${p.random ? btn('Try another random payment', 'randomPay') : ''}${btn('Back to home', 'go', 'home', p.random ? 'line' : '')}</div>`;
  const direct = c.flags.includes('bank_direct_verification') || c.flags.includes('expired_pending_bank');
  const body = {
    sent: () => head('sand', 'check', 'Payment sent', c.outcome === 'sent_after_quick_check' ? 'Thanks for answering.' : 'Scamdog checked it. Nothing unusual.') + pay() + compareCard(c) + done,
    quick_check: () => head('sand', 'help', 'One quick question', "Did anyone you don't know ask you to send this money?") + `<section class="card opts pick">${[['no_one', 'No, this is my own idea'], ['someone', 'Yes, someone asked me'], ['unsure', "I'm not sure"]].map(([a, l]) => `<button ${attr('quickCheck', a)}><span><b>${l}</b></span>${icon('chev', 20)}</button>`).join('')}</section><p class="fine">There's no wrong answer. If you're not sure, ${m} can help.</p>` + compareCard(c),
    held: () => head('amber', 'pause', 'Payment on hold', 'Your money has <b>not</b> left your account.') + (s.rose.notice ? `<p class="err" role="alert">${icon('info', 20)}${esc(s.rose.notice)}</p>` : '')
      + pay(['Hold ends in', countdown(s, c)])
      + `<section class="card"><h2 class="h2">Why it was paused</h2><ul class="flags">${flags(c)}</ul></section>${compareCard(c)}
        <section class="card line navy"><i class="tile">${icon('phone', 26)}</i><span><b>${direct ? 'Your bank will call you' : `${m} will call you`}</b><small>On your saved number. Your bank makes the final decision.</small></span></section>
        <p class="fine">Someone on the phone rushing you? It's OK to hang up.</p><div class="end">${btn('Cancel this payment', 'roseCancel')}${btn('Send it anyway', 'roseRelease', '', 'txt')}</div>`,
    ready_for_review: () => head('amber', 'pause', 'Almost done', `${m} checked with you. Your bank is doing a final review.`) + pay() + `<div class="end">${btn('Cancel this payment', 'roseCancel', '', 'line')}</div>`,
    released: () => head('sand', 'check', 'Payment sent', `Sent after a check, ${duration(c.resolvedAt - c.createdAt)} later (simulated). Pausing is always OK.`) + pay() + done,
    cancelled: () => head('navy', 'shield', 'Payment cancelled', `${money(p.amount)} stayed in your account.`) + pay()
      + `<p class="note">${['cancelled_scam_suspected', 'cancelled_by_bank'].includes(c.outcome) ? `${m} and your bank think it was a scam. <b>You did nothing wrong.</b>` : 'Good call to pause.'}</p>` + done,
  }[c.status];
  return page(s, { title: 'Payment', body: body ? body() : '' });
}

function call(s, ui) {
  const ringing = s.call.status === 'ringing';
  const act = (ic, label, a, arg = '', cls = '', extra = '') => `<button class="ca ${cls}" ${attr(a, arg)} ${extra}><i>${icon(ic, 30)}</i>${label}</button>`;
  return `<div class="call">${statusBar(s)}<p class="sim">SIMULATED CALL</p>
    <h1>${CALLER_ID}</h1><p class="num">${ringing ? SCAMMER_NUMBER : `<span data-calltime>${callTime(s.call.elapsed)}</span>`}</p>
    <div class="who${ringing ? ' ring' : ''}" aria-hidden="true"><i></i><i></i><b>TB</b></div>
    ${ringing ? `<p class="tip">${s.call.declined ? 'Good instinct. For this story, Rose answers.' : 'Caller ID can be faked.'}</p>
      <div class="cas two">${act('phone', 'Decline', 'declineCall', '', 'off')}${act('phone', 'Accept', 'acceptCall', '', 'yes')}</div>`
    : `<figure aria-live="polite"><figcaption>Caller · fictional script</figcaption><blockquote>“${esc(scriptLine(s))}”</blockquote></figure>
      <p class="tip">Scamdog can't hear this call.${s.optIn ? ' Only "on a call: yes" is shared.' : ''}</p>
      <div class="cas">${act('sound', ui.voice ? 'Mute' : 'Speaker', 'ui', 'voice', ui.voice ? 'lit' : '', `aria-pressed="${!!ui.voice}"`)}${act('grid', 'Open bank app', 'minimizeCall')}${act('phone', 'Hang up', 'hangUp', '', 'off yes')}</div>`}</div>`;
}

// ---------- Maya ----------
function maya(s, ui) {
  const c = activeCase(s), cu = s.data.customer, rose = esc(cu.name);
  if (s.maya.calling) return `<div class="call">${statusBar(s)}<p class="sim">SIMULATED CALL</p><h1>Mom</h1><p class="num">calling… ${esc(cu.savedPhone)}</p><div class="who ring" aria-hidden="true"><i></i><i></i><b>M</b></div><p class="tip low">Maya uses Rose's saved number, never one from a text or the caller.</p></div>`;
  if (s.maya.screen === 'lock' || !c || (!needsMaya(s) && s.maya.screen !== 'done')) {
    const d = new Date(s.now), head = `<span class="nh"><i>${EARS}</i>Tidewell Bank<small>now</small></span>`;
    const note = needsMaya(s) ? `<button class="nt" ${attr('mayaOpen')}>${head}<b>${rose}'s payment needs your help</b>A payment was paused. Tap to check it with her.</button>`
      : c && ['cancelled', 'released', 'ready_for_review'].includes(c.status) ? `<div class="nt">${head}<b>${{ cancelled: `${rose}'s payment was cancelled`, released: `${rose}'s payment was sent`, ready_for_review: 'The bank is doing a final review' }[c.status]}</b></div>`
        : '<p class="none">No notifications</p>';
    return `<div class="lock">${statusBar(s)}<h1 class="sr">Maya's phone, lock screen</h1><p class="ld">${d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p><p class="lt">${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/, '')}</p>${note}${ui.oneRole ? '' : `<button class="lk home" ${attr('view', 'rose')}>Back to Rose's phone</button>`}</div>`;
  }
  const wrap = (body) => page(s, { title: 'Trusted contact', back: attr('ui', 'mayaLock'), body });
  if (s.maya.screen === 'code') return wrap(`<h1 class="h1">Sign in to check</h1><p class="sub">Enter the 6-digit code we sent you.</p>
    <form class="card form code" data-form="code" autocomplete="off"><label for="code">Security code</label><input id="code" name="code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••••">${s.maya.codeError ? `<p class="err" role="alert">${icon('info', 20)}That code did not match. Try again.</p>` : ''}
    <p class="lbl">Demo code: <b>${esc(s.data.bankRules.demoMfaCode)}</b> (simulated)</p><button class="btn" type="submit">Verify</button><button class="btn txt" type="button" ${attr('ui', 'fillCode')}>Fill demo code</button></form>`);
  if (s.maya.screen === 'check' && c.status === 'held') return wrap(`<h1 class="h1">Is ${rose}'s payment real?</h1>
    <section class="card"><p class="lbl">${esc(typeLabel(s, c.payment.type))}</p><p class="bal">${money(c.payment.amount)}</p>${rows([['To', esc(c.payment.payeeName)], ['Hold ends in', countdown(s, c)]])}</section>
    ${c.contact.called ? `<p class="note">${icon('check', 20)}You called ${rose}. Your answer goes to the bank's rules. The bank decides.</p><div class="ans">${btn("Yes, it's real", 'mayaAnswer', 'yes', 'line')}${btn("No, it's a scam", 'mayaAnswer', 'no')}</div>`
      : `${strip('phone', `Call ${rose} first`, 'On her saved number. Not one from a text or the caller.', 'mayaCall', '', 'solo')}`}
    <section class="card"><h2 class="h2">Red flags</h2><ul class="flags">${flags(c)}</ul></section>${btn(`I couldn't reach ${rose}`, 'mayaAnswer', 'unreachable', 'txt')}`);
  const msg = { cancelled: `The bank cancelled the payment and flagged it to its fraud team. Check in on ${rose}: it's never her fault.`, ready_for_review: 'You confirmed it. Because it is $5,000 or more, a bank officer does a final review.', released: 'You confirmed it, and the bank released the payment.', held: `The hold stays. The bank will check with ${rose} directly.` }[c.status] || '';
  return wrap(`<section class="verdict navy">${dog({ size: 92 })}<h1>Thank you</h1><p>${msg}</p></section>${ui.oneRole ? '' : `<div class="end">${btn("See Rose's phone", 'view', 'rose')}${btn("See the bank's view", 'view', 'bank', 'line')}</div>`}`);
}

// ---------- Bank ----------
function bank(s, ui) {
  const c = activeCase(s), wrap = (body) => page(s, { title: 'Fraud console', back: ui.oneRole ? '' : attr('view', 'rose'), body });
  if (!c) return wrap(`<h1 class="h1">No paused payments</h1><p class="sub">Payments from Rose's phone show up here.</p>`);
  const r = c.risk, can = c.status === 'ready_for_review' || (c.status === 'held' && (c.flags.includes('bank_direct_verification') || c.flags.includes('expired_pending_bank')));
  return wrap(`<p class="ban">${icon('info', 22)}<span>Scamdog scores. The <b>bank rules engine</b> holds, releases or cancels.</span></p>
    <section class="card"><p class="lbl">${esc(c.id)} · ${esc(typeLabel(s, c.payment.type))} <em class="chip">${STATUS[c.status]}</em></p><h1 class="bal">${money(c.payment.amount)}</h1><p class="lbl">To ${esc(c.payment.payeeName)}</p></section>
    ${can ? `<section class="card"><h2 class="h2">Officer decision</h2><p class="lbl">${c.status === 'ready_for_review' ? `Rule H-3: verified by ${esc(c.verifier.name)}. $5,000 or more, so an officer approves.` : 'Rule H-5: the bank checks with the customer directly first.'}</p>${s.bank.notice ? `<p class="err" role="alert">${icon('info', 20)}${esc(s.bank.notice)}</p>` : ''}<div class="ans">${btn('Cancel', 'officer', 'OFFICER_CANCEL', 'line')}${btn('Release', 'officer', 'OFFICER_APPROVE')}</div></section>` : ''}
    <section class="card"><h2 class="h2">Risk score <em class="chip">SIMULATED</em></h2><p class="score"><b>${r.score}</b>/100 · ${c.level.toUpperCase()}</p><div class="bar" aria-hidden="true"><i style="width:${Math.min(100, r.score)}%"></i></div>
      <ul class="pts">${r.reasons.map((x) => `<li><span>${esc(x.plain)}</span><b>+${x.points}</b></li>`).join('')}</ul></section>${compareCard(c)}
    ${c.flags.includes('holder_release_attempt') ? '<p class="note">Customer tried to send it alone. Blocked by rule H-1. Possible coaching by a caller.</p>' : ''}
    <section class="card"><h2 class="h2">Audit log</h2><ol class="log">${c.log.slice().reverse().map((l) => `<li><small>${shortTime(l.t)}</small><span><b>${esc(l.actor)}</b> ${esc(l.text)}</span></li>`).join('')}</ol></section>`);
}

/** ui: { over: 'splash' | 'demo' | null, voice, allStories, oneRole }. oneRole: this screen cannot switch to another person's phone. */
export function screenHtml(s, ui = {}) {
  if (ui.over === 'splash') return splash();
  if (ui.over === 'demo') return demo(s, ui);
  if (s.view === 'maya') return maya(s, ui);
  if (s.view === 'bank') return bank(s, ui);
  if (s.rose.screen === 'welcome') return welcome(s);
  if (s.call.status === 'ringing' || (s.call.status === 'active' && s.call.open)) return call(s, ui);
  if (['payee', 'amount', 'method', 'review'].includes(s.rose.screen)) return send(s);
  return ({ result, activity, settings }[s.rose.screen] || home)(s);
}
export const screenKey = (s, ui) => [ui.over, s.view, s.story, s.rose.screen, s.call.status, s.call.open, s.maya.screen, s.maya.calling, activeCase(s)?.id, activeCase(s)?.status, activeCase(s)?.contact?.called].join('|');

// ---------- Every screen, reached by replaying real taps ----------
const onCall = [['startStory', 'scamcall'], ['acceptCall'], ['minimizeCall']];
const toPay = (st) => [['startSend'], ['newPayee', STORIES[st].suggest.payeeName], ['setAmount', STORIES[st].suggest.amount], ['pickMethod', 'wire']];
const held = [...onCall, ...toPay('scamcall'), ['send']];
const signIn = (code) => [['view', 'maya'], ['mayaOpen'], ['mayaCode', code]];
const called = [['mayaCall'], ['mayaCallDone']];
const roof = [['startStory', 'contractor'], ...toPay('contractor'), ['send']];
const free = [['startStory', 'free']];
export const SCREENS = [
  { group: "Rose's app", items: [
    ['splash', 'Splash', () => free, { over: 'splash' }], ['home', 'Home', () => free], ['activity', 'Activity', () => [...free, ['go', 'activity']]], ['safety', 'Safety', () => [...free, ['go', 'settings']]], ['stories', 'Stories', () => free, { over: 'demo' }]] },
  { group: 'The scam call', items: [
    ['incoming', 'Incoming call', () => [['startStory', 'scamcall']]], ['oncall', 'On the call', () => onCall.slice(0, 2)], ['payee', 'Who to pay', () => [...onCall, ['startSend']]], ['amount', 'How much', () => [...onCall, ...toPay('scamcall').slice(0, 2)]], ['method', 'How to send', () => [...onCall, ...toPay('scamcall').slice(0, 3)]], ['review', 'Review', () => [...onCall, ...toPay('scamcall')]]] },
  { group: 'What the bank does', items: [
    ['hold', 'Payment on hold', () => held], ['question', 'Quick question', () => [...free, ['startSend'], ['newPayee', 'Harbor Garden Club'], ['setAmount', 600], ['pickMethod', 'p2p'], ['send']]], ['reviewing', 'Bank reviewing', (k) => [...roof, ...signIn(k), ...called, ['mayaAnswer', 'yes'], ['view', 'rose']]], ['sent', 'Payment sent', () => [...free, ['startSend'], ['pickPayee', 'fernvale-power'], ['setAmount', 91], ['send']]], ['cancelled', 'Payment cancelled', (k) => [...held, ...signIn(k), ...called, ['mayaAnswer', 'no'], ['view', 'rose']]]] },
  { group: "Maya's phone", items: [
    ['maya-lock', 'Notification', () => [...held, ['view', 'maya']]], ['maya-code', 'Sign in', () => [...held, ['view', 'maya'], ['mayaOpen']]], ['maya-check', 'Check the payment', (k) => [...held, ...signIn(k)]], ['maya-calling', 'Calling Rose', (k) => [...held, ...signIn(k), ['mayaCall']]], ['maya-answer', 'Yes or no', (k) => [...held, ...signIn(k), ...called]], ['maya-thanks', 'Thank you', (k) => [...held, ...signIn(k), ...called, ['mayaAnswer', 'no']]]] },
  { group: 'The bank', items: [
    ['bank', 'Fraud console', () => [...held, ['view', 'bank']]], ['bank-decide', 'Officer decision', (k) => [...roof, ...signIn(k), ...called, ['mayaAnswer', 'yes'], ['view', 'bank']]]] },
];
export function openScreen(id, data) {
  const it = SCREENS.flatMap((g) => g.items).find((x) => x[0] === id);
  if (!it) return null;
  const session = createSession(data);
  for (const [a, b] of it[2](data.bankRules.demoMfaCode)) session.act(a, b);
  return { session, ui: { over: null, ...it[3] } };
}
