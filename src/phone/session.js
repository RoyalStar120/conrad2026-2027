// Phone demo session (SIMULATED). DOM-free so every story can be unit tested.
// It drives the SAME engine as the desktop demo:
//   scorePayment (risk.js)      -> Scamdog scores and explains, never moves money
//   createCase / applyEvent     -> bank rules engine holds, releases, cancels
//   advanceTime                 -> time limits and notices
// Nothing here talks to a network or stores data. Everything is fictional.
import { scorePayment, DAY_MS } from '../engine/risk.js';
import { randomPayment } from '../engine/randompay.js';
import { createCase, applyEvent, advanceTime, TERMINAL } from '../engine/flow.js';

export const SIM_START = new Date(2026, 11, 3, 10, 0).getTime(); // same fictional Thursday as the desktop demo
export const START_BALANCE = 18240.55; // fictional
export const LINE_MS = 5000; // how long each line of the fictional scam call stays up
export const SCAMMER_NUMBER = '(555) 010-0199'; // 555-0100..0199 is reserved for fiction
export const METHODS = ['bill', 'ach', 'p2p', 'wire', 'crypto', 'giftcard'];

// Which script lines play before the payment, and which after the bank pauses it.
const PRE_LAST = 3;
const POST_FIRST = 4;
const POST_LAST = 7;

export const STORIES = {
  scamcall: {
    title: 'The "safe account" scam call',
    blurb: 'A fake "bank" caller pushes Rose to wire $9,500.',
    suggest: { payeeName: 'Norvale Account Services', amount: 9500, type: 'wire' },
  },
  realcall: {
    title: 'A real phone call',
    blurb: 'A teammate really calls Rose\'s phone and plays the scammer.',
    suggest: { payeeName: 'Norvale Account Services', amount: 9500, type: 'wire' },
  },
  contractor: {
    title: 'A real payment that gets paused',
    blurb: 'Rose\'s real $12,000 roof payment gets a quick check.',
    suggest: { payeeName: 'Thistlewood Home Repair', amount: 12000, type: 'wire' },
  },
  free: {
    title: 'Free play',
    blurb: 'Send anything. The real rules decide.',
    suggest: null,
  },
};

const slug = (s) => String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'payee';
const money = (n) => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });

/** Saved payees: Rose's known payees, named from her (fictional) history. */
export function payeesOf(data) {
  const byId = new Map();
  for (const h of data.customer.history) if (!byId.has(h.payeeId)) byId.set(h.payeeId, { id: h.payeeId, name: h.payeeName, type: h.type === 'card' ? 'bill' : h.type });
  return data.customer.knownPayees.map((id) => byId.get(id) || { id, name: id.replace(/-/g, ' '), type: 'bill' });
}

function freshState(data) {
  return {
    now: SIM_START,
    view: 'rose',
    story: null,
    optIn: true,
    rose: { screen: 'welcome', notice: null, error: null },
    maya: { screen: 'lock', codeError: false, calling: false },
    bank: { notice: null },
    call: { status: 'none', line: 0, phase: 'pre', sinceLine: 0, elapsed: 0, declined: false, endedBy: null, open: false, real: false },
    draft: null,
    cases: [],
    activeId: null,
    announce: '',
    data,
  };
}

export function activeCase(s) {
  return s.cases.find((c) => c.id === s.activeId) || null;
}

/** The fictional balance shown by the fictional bank app (Scamdog itself never stores balances). */
export function balanceOf(s) {
  const out = s.cases.filter((c) => c.status === 'sent' || c.status === 'released').reduce((t, c) => t + c.payment.amount, 0);
  return Math.round((START_BALANCE - out) * 100) / 100;
}

/** A held payment that Maya still needs to check. */
export function needsMaya(s) {
  const c = activeCase(s);
  return !!c && c.status === 'held' && !c.contact.answer && !c.flags.includes('bank_direct_verification') && !c.flags.includes('expired_pending_bank');
}

export function callSignal(s) {
  return s.optIn && s.call.status === 'active';
}

function history(s) {
  const base = s.data.customer.history.map((h) => ({ payeeId: h.payeeId, payeeName: h.payeeName, amount: h.amount, type: h.type, at: SIM_START - h.daysAgo * DAY_MS }));
  const session = s.cases
    .filter((c) => c.status === 'sent' || c.status === 'released')
    .map((c) => ({ payeeId: c.payment.payeeId, payeeName: c.payment.payeeName, amount: c.payment.amount, type: c.payment.type, at: c.resolvedAt }));
  return { history: [...base, ...session], baselineAmounts: base.map((h) => h.amount) };
}

/** Activity list for the home screen: this session first, then Rose's (fictional) history. */
export function activityOf(s) {
  const session = [...s.cases].reverse().map((c) => ({
    id: c.id, name: c.payment.payeeName, amount: c.payment.amount, type: c.payment.type, status: c.status, at: c.createdAt, session: true,
  }));
  const base = [...s.data.customer.history]
    .sort((a, b) => a.daysAgo - b.daysAgo)
    .map((h, i) => ({ id: `h${i}`, name: h.payeeName, amount: h.amount, type: h.type, status: 'sent', at: SIM_START - h.daysAgo * DAY_MS, session: false }));
  return [...session, ...base];
}

/** What the story coach says next, and an optional button. Pure, so it is unit tested. */
export function coachFor(s) {
  const c = activeCase(s);
  const st = s.story;
  if (!st || s.rose.screen === 'welcome') return null;
  if (s.view === 'rose' && s.rose.screen === 'review' && s.draft?.random) return { text: 'Does this look like something Rose usually pays? Make your guess, then tap Send.' };
  const goMaya = { label: "Open Maya's phone", act: 'view', arg: 'maya' };
  const goRose = { label: "Back to Rose's phone", act: 'view', arg: 'rose' };
  const goBank = { label: "See the bank's view", act: 'view', arg: 'bank' };

  if (st === 'scamcall' && !c) {
    if (s.call.status === 'ringing') return { text: s.call.declined ? 'Good instinct: hanging up is the safest move. For this story, Rose answers. Tap Accept.' : "Rose's phone is ringing. Caller ID says Tidewell Bank, but scammers can fake caller ID. Tap Accept to hear the (fictional) call." };
    if (s.call.status === 'active' && s.call.open) return { text: 'Listen to the caller. When he tells Rose to open her bank app, tap "Open bank app".' };
    return { text: 'Do what the caller says: Send money → New payee "Norvale Account Services" → $9,500 → Wire transfer.' };
  }
  if (st === 'realcall' && !c) {
    if (s.call.status === 'active') return { text: 'Rose is on a real call. The bank app only knows "on a call: yes". Do what the caller says: Send money → New payee "Norvale Account Services" → $9,500 → Wire transfer.' };
    if (s.call.status === 'ended') return { text: 'The call ended. Hanging up is always OK. Call again, or send the payment anyway to see the difference.', action: { label: "I'm on a call now", act: 'realCall', arg: 'true' } };
    return { text: 'Have a teammate call this phone for real, answer, and come back here. If the app does not notice the call, tap the button. It never hears the call.', action: { label: "I'm on a call now", act: 'realCall', arg: 'true' } };
  }
  if (st === 'contractor' && !c) return { text: 'Rose hired Thistlewood Home Repair to fix her roof. Send them $12,000 by wire. They are a new payee, and this one is real.' };
  if (st === 'free' && !c) return { text: 'Try anything: a small bill to a saved payee, $600 to someone new, or a big wire. The real scoring engine decides.' };
  if (!c) return null;

  if (c.status === 'quick_check') return { text: 'Medium risk: the bank asks Rose one quick question. Answer it the way Rose would.' };
  if (c.status === 'held') {
    if (s.view === 'maya') {
      if (!c.contact.authed) return { text: 'Maya got a notice inside her own bank app. Tap it, then sign in with the demo code.' };
      if (!c.contact.called) return { text: 'Maya must call Rose on her saved number before she can answer. Tap "Call Rose".' };
      return { text: st === 'contractor' ? 'Rose says the roofer is real. Tap "Yes, it\'s real".' : 'Rose tells Maya about the "bank" caller. It\'s a scam. Tap "No".', action: null };
    }
    if (c.flags.includes('bank_direct_verification')) return { text: 'Maya could not reach Rose, so the hold stays. The bank checks with Rose directly.', action: goBank };
    return {
      text: (st === 'scamcall' || st === 'realcall') && !c.flags.includes('holder_release_attempt')
        ? 'The bank paused it. Try "Send it anyway" like the caller says, then open Maya\'s phone.'
        : 'The bank paused it, and Maya was asked to check. Open her phone.',
      action: goMaya,
    };
  }
  if (c.status === 'ready_for_review') return { text: 'Maya said yes. It is $5,000 or more, so a bank fraud officer makes the final call.', action: s.view === 'bank' ? null : goBank };
  if (c.status === 'cancelled') {
    return c.outcome === 'cancelled_scam_suspected'
      ? { text: `Done. The bank cancelled it and flagged its fraud team. ${money(c.payment.amount)} stayed with Rose.`, action: s.view === 'bank' ? goRose : goBank }
      : { text: 'Cancelled. The money stayed in the account. Pick another story from the menu.', action: null };
  }
  if (c.status === 'released') return { text: 'Released after the check. The demo counts every false hold and how long it took (simulated time).', action: s.view === 'bank' ? goRose : goBank };
  if (c.status === 'sent') return { text: 'Sent with no friction. Most everyday payments look like this. Try a bigger one.', action: null };
  return null;
}

export function createSession(data, { random = Math.random } = {}) {
  let s = freshState(data);
  const subs = new Set();
  const set = (patch) => { s = { ...s, ...patch }; subs.forEach((f) => f(s)); };
  const rose = (p) => ({ rose: { ...s.rose, ...p } });
  const maya = (p) => ({ maya: { ...s.maya, ...p } });
  const call = (p) => ({ call: { ...s.call, ...p } });
  const rules = data.bankRules;
  const policy = () => {
    const sr = data.stateRules;
    const p = sr.states.find((x) => x.id === sr.default) || sr.states[0];
    return { stateId: p.id, stateName: p.name, holdHours: p.holdHours, notify: p.notify };
  };
  const update = (ev) => {
    const c = activeCase(s);
    if (!c) return null;
    const r = applyEvent(c, { t: s.now, ...ev }, rules);
    s = { ...s, cases: s.cases.map((x) => (x.id === c.id ? r.case : x)) };
    return r;
  };

  const actions = {
    startStory(id) {
      if (!STORIES[id]) return;
      const base = freshState(data);
      s = { ...base, optIn: s.optIn, story: id, rose: { ...base.rose, screen: 'home' } };
      if (id === 'scamcall') s = { ...s, call: { ...s.call, status: 'ringing', open: true } };
      if (id === 'realcall') s = { ...s, call: { ...s.call, real: true } };
      set({ announce: id === 'scamcall' ? 'Incoming call.' : STORIES[id].title });
    },
    reset() { s = { ...freshState(data), optIn: s.optIn }; set({ announce: 'Demo reset.' }); },

    // ---- The fictional scam call ----
    acceptCall() { if (s.call.status === 'ringing') set({ ...call({ status: 'active', open: true, line: 0, sinceLine: 0 }), announce: 'Call connected. Fictional caller.' }); },
    declineCall() { if (s.call.status === 'ringing') set({ ...call({ declined: true }), announce: 'Hanging up is always OK. For this story, Rose answers.' }); },
    minimizeCall() { if (s.call.status === 'active') set(call({ open: false })); },
    openCall() { if (s.call.status === 'active') set(call({ open: true })); },
    // ---- A real phone call (realcall story). Only "on a call: yes/no" ever reaches the app. ----
    realCall(on) {
      if (s.story !== 'realcall') return;
      const yes = on === true || on === 'true';
      if (yes && s.call.status !== 'active') set({ ...call({ status: 'active', open: false, real: true, elapsed: 0, endedBy: null }), announce: 'Rose is on a phone call.' });
      if (!yes && s.call.status === 'active') set({ ...call({ status: 'ended', open: false, endedBy: 'rose' }), announce: 'The phone call ended.' });
    },
    hangUp() { if (s.call.status === 'active' || s.call.status === 'ringing') set({ ...call({ status: 'ended', open: false, endedBy: 'rose' }), announce: 'Rose hung up. Hanging up is always OK.' }); },

    // ---- Rose's bank app ----
    go(screen) {
      if (!['home', 'activity', 'settings'].includes(screen)) return;
      set({ view: 'rose', ...rose({ screen, notice: null, error: null }) });
    },
    startSend() {
      if (activeCase(s) && !TERMINAL.has(activeCase(s).status)) { set(rose({ screen: 'result', notice: 'Finish or cancel the paused payment first.' })); return; }
      set({ draft: { payeeId: null, payeeName: '', isNew: false, amount: null, type: null, memo: '' }, ...rose({ screen: 'payee', notice: null, error: null }) });
    },
    /** Free play: fill in a random fictional payment, normal or odd. Rose still reviews it and taps Send. */
    randomPay() {
      if (s.story !== 'free') actions.startStory('free');
      if (activeCase(s) && !TERMINAL.has(activeCase(s).status)) { actions.startSend(); return; }
      const saved = history(s).history.filter((h) => data.customer.knownPayees.includes(h.payeeId));
      const x = randomPayment(saved, { random, max: balanceOf(s) });
      set({ draft: { ...x.payment, memo: '', random: x.what }, ...rose({ screen: 'review', notice: null, error: null }) });
    },
    pickPayee(id) {
      const p = payeesOf(data).find((x) => x.id === id);
      if (!p || !s.draft) return;
      set({ draft: { ...s.draft, payeeId: p.id, payeeName: p.name, isNew: false, type: p.type }, ...rose({ screen: 'amount', error: null }) });
    },
    newPayee(name) {
      const n = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      if (!s.draft) return;
      if (n.length < 2) { set(rose({ error: 'Type the name of the person or company.' })); return; }
      const saved = payeesOf(data).find((x) => x.name.toLowerCase() === n.toLowerCase());
      const draft = saved
        ? { ...s.draft, payeeId: saved.id, payeeName: saved.name, isNew: false, type: saved.type }
        : { ...s.draft, payeeId: 'new-' + slug(n), payeeName: n, isNew: true, type: null };
      set({ draft, ...rose({ screen: 'amount', error: null }) });
    },
    setAmount(value) {
      if (!s.draft) return;
      const n = Math.round(Number(String(value ?? '').replace(/[$,\s]/g, '')) * 100) / 100;
      if (!(n > 0)) { set(rose({ error: 'Enter an amount more than $0.' })); return; }
      if (n > balanceOf(s)) { set(rose({ error: `That's more than the ${money(balanceOf(s))} in this (fictional) account.` })); return; }
      set({ draft: { ...s.draft, amount: n }, ...rose({ screen: s.draft.type ? 'review' : 'method', error: null }) });
    },
    pickMethod(type) {
      if (!s.draft || !METHODS.includes(type)) return;
      set({ draft: { ...s.draft, type }, ...rose({ screen: 'review', error: null }) });
    },
    changeMethod() { if (s.draft) set(rose({ screen: 'method', error: null })); },
    back() {
      const order = ['home', 'payee', 'amount', 'method', 'review'];
      const i = order.indexOf(s.rose.screen);
      if (i > 0) set(rose({ screen: order[i - 1], error: null }));
      else if (['activity', 'settings', 'result'].includes(s.rose.screen)) set(rose({ screen: 'home', notice: null, error: null }));
    },
    send() {
      const d = s.draft;
      if (!d || !d.payeeId || !(d.amount > 0) || !d.type) return;
      const payment = { payeeId: d.payeeId, payeeName: d.payeeName, amount: d.amount, type: d.type, memo: d.memo, at: s.now, ...(d.random ? { random: d.random } : {}) };
      const risk = scorePayment(payment, { ...history(s), knownPayees: data.customer.knownPayees, callActive: callSignal(s), thresholds: { ...data.riskConfig.thresholds, varied: false } }, data.riskConfig);
      const tc = data.customer.trustedContact;
      let c = createCase({
        id: `PMT-${2041 + s.cases.length}`, scenarioId: s.story ? `phone-${s.story}` : 'phone', payment, risk, now: s.now,
        policy: policy(), verifier: { id: 'maya', name: tc.name }, truth: s.story === 'scamcall' || s.story === 'realcall' ? 'scam' : s.story === 'contractor' ? 'legit' : null,
      });
      c = applyEvent(c, { type: 'SUBMIT', t: s.now }, rules).case;
      const extra = c.status === 'held' && s.call.status === 'active' ? call({ phase: 'post', line: POST_FIRST, sinceLine: 0 }) : {};
      s = { ...s, cases: [...s.cases, c], activeId: c.id, draft: null, ...extra };
      set({ maya: { screen: 'lock', codeError: false, calling: false }, ...rose({ screen: 'result', notice: null, error: null }), announce: ANNOUNCE[c.status] });
    },
    quickCheck(answer) {
      const r = update({ type: 'QUICK_CHECK', answer });
      if (!r) return;
      if (r.ok && r.case.status === 'held' && s.call.status === 'active') s = { ...s, ...call({ phase: 'post', line: POST_FIRST, sinceLine: 0 }) };
      set({ announce: r.ok ? ANNOUNCE[r.case.status] : r.message });
    },
    roseCancel() { const r = update({ type: 'HOLDER_CANCEL' }); if (r) set({ ...rose({ notice: r.ok ? null : r.message }), announce: r.ok ? ANNOUNCE.cancelled : r.message }); },
    roseRelease() { const r = update({ type: 'HOLDER_RELEASE' }); if (r) set({ ...rose({ notice: r.ok ? null : r.message }), announce: r.ok ? '' : r.message }); },
    setOptIn(v) { set({ optIn: v === true || v === 'true', announce: (v === true || v === 'true') ? 'On-a-call signal shared (yes/no only).' : 'On-a-call signal not shared.' }); },

    // ---- Switching phones ----
    view(v) { if (['rose', 'maya', 'bank'].includes(v)) set({ view: v, announce: VIEW_NAME[v] }); },

    // ---- Maya's phone ----
    mayaOpen() { if (needsMaya(s)) set(maya({ screen: activeCase(s).contact.authed ? 'check' : 'code', codeError: false })); },
    mayaCode(code) {
      if (!needsMaya(s)) return;
      if (String(code ?? '').replace(/\s/g, '') !== rules.demoMfaCode) { set({ ...maya({ codeError: true }), announce: 'That code did not match.' }); return; }
      update({ type: 'CONTACT_AUTH', contactId: 'maya' });
      set({ ...maya({ screen: 'check', codeError: false }), announce: 'Signed in.' });
    },
    mayaCall() { const c = activeCase(s); if (c && c.status === 'held' && c.contact.authed) set({ ...maya({ calling: true }), announce: `Calling ${data.customer.name} on her saved number.` }); },
    mayaCallDone() {
      const c = activeCase(s);
      if (!c || !s.maya.calling) return;
      update({ type: 'CONTACT_CALLED', value: true });
      const endScam = s.call.status === 'active' ? call({ status: 'ended', open: false, endedBy: 'maya' }) : {};
      set({ ...maya({ calling: false }), ...endScam, announce: s.call.status === 'active' ? 'Rose hung up on the caller to answer Maya.' : 'Maya talked with Rose.' });
    },
    mayaAnswer(answer) {
      const r = update({ type: 'CONTACT_ANSWER', answer });
      if (!r) return;
      set({ ...maya({ screen: r.ok ? 'done' : s.maya.screen }), announce: r.ok ? (answer === 'unreachable' ? 'Hold stays. The bank will check with Rose directly.' : ANNOUNCE[r.case.status]) : r.message });
    },

    // ---- Bank fraud officer (simulated) ----
    officer(type) {
      if (!['OFFICER_APPROVE', 'OFFICER_CANCEL'].includes(type)) return;
      const r = update({ type });
      if (r) set({ bank: { notice: r.ok ? null : r.message }, announce: r.ok ? ANNOUNCE[r.case.status] : r.message });
    },
  };

  return {
    get state() { return s; },
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    act(name, arg) { const f = actions[name]; if (f) f(arg); return s; },
    /** Advance time: 1 real second = 1 simulated minute. Returns true if something visible changed. */
    tick(realMs) {
      let changed = false;
      const now = s.now + realMs * 60;
      const cases = s.cases.map((c) => {
        const n = advanceTime(c, now, rules.defaultExpiry);
        if (n.status !== c.status || n.log.length !== c.log.length) changed = true;
        return n;
      });
      let cl = s.call;
      if (cl.status === 'active' && cl.real) cl = { ...cl, elapsed: cl.elapsed + realMs };
      else if (cl.status === 'active') {
        const last = cl.phase === 'pre' ? PRE_LAST : POST_LAST;
        let { line, sinceLine } = cl;
        sinceLine += realMs;
        if (sinceLine >= LINE_MS && line < last) { line++; sinceLine = 0; changed = true; }
        cl = { ...cl, line, sinceLine, elapsed: cl.elapsed + realMs };
      }
      s = { ...s, now, cases, call: cl };
      if (changed) subs.forEach((f) => f(s));
      return changed;
    },
  };
}

const ANNOUNCE = {
  sent: 'Payment sent.',
  quick_check: 'One quick question before sending.',
  held: 'Your bank paused this payment. Your money has not left your account.',
  ready_for_review: 'Verified by Maya. Waiting for the bank officer.',
  released: 'Payment released by the bank.',
  cancelled: 'Payment cancelled. The money stayed in the account.',
};
const VIEW_NAME = { rose: "Rose's phone", maya: "Maya's phone", bank: 'Bank view (simulated fraud officer)' };

// ---- Live system diagram (laptop view). Pure, so it is unit tested. ----
const SHORT_REASON = { new_payee: 'new payee', amount_high: 'large amount', amount_very_high: 'very large amount', call_active: 'on a call', escalation: 'rising amounts' };
const shortReason = (r) => SHORT_REASON[r.id] || (r.id.startsWith('type_') ? r.id.slice(5).replace('giftcard', 'gift card').replace('p2p', 'app transfer') : r.id.replace(/_/g, ' '));
const ANSWER_WORD = { yes: 'Yes', no: 'No', unreachable: "Couldn't reach Rose" };

/**
 * The five parts of the system, in order, and what each one is doing right now.
 * state: 'idle' (not involved yet), 'now' (working), 'done', 'flag' (red flag raised), 'stop' (the bank cancelled).
 */
export function flowSteps(s) {
  const c = activeCase(s);
  const cl = s.call;
  const steps = [];
  // 1. Rose's phone
  if (c) steps.push({ key: 'rose', title: "Rose's phone", detail: `${money(c.payment.amount)} ${c.payment.type === 'wire' ? 'wire' : 'payment'} to ${c.payment.payeeName}`, state: 'done' });
  else {
    const onCall = cl.status === 'active' ? (s.optIn ? 'On a call: yes (shared)' : 'On a call (not shared)') : '';
    const detail = s.draft ? `Making a payment${onCall ? ` · ${onCall.toLowerCase()}` : ''}` : onCall || (cl.status === 'ringing' ? 'Phone ringing' : 'Waiting for a payment');
    steps.push({ key: 'rose', title: "Rose's phone", detail, state: s.draft || cl.status === 'active' || cl.status === 'ringing' ? 'now' : 'idle' });
  }
  // 2. Scamdog
  steps.push(c
    ? { key: 'scamdog', title: 'Scamdog risk score', detail: `${c.risk.score}/100 · ${c.risk.level.toUpperCase()}${c.risk.reasons.length ? ` · ${c.risk.reasons.map(shortReason).join(', ')}` : ''}`, state: c.risk.level === 'high' ? 'flag' : 'done', sim: true }
    : { key: 'scamdog', title: 'Scamdog risk score', detail: 'Scores each payment. Never moves money.', state: 'idle', sim: true });
  // 3. Bank rules engine
  let bank = { detail: 'Holds, sends or asks. The bank owns the money.', state: 'idle' };
  if (c) {
    if (c.status === 'sent') bank = { detail: c.quickCheck ? 'Asked one question, then sent' : 'Low risk: sent right away', state: 'done' };
    else if (c.status === 'quick_check') bank = { detail: 'Medium risk: asks Rose one question', state: 'now' };
    else if (c.holdEndsAt != null) {
      const coach = c.flags.includes('holder_release_attempt') ? ' · blocked "Send it anyway"' : '';
      bank = c.status === 'held'
        ? { detail: `Held up to ${c.policy.holdHours}h · Rose can't release it alone${coach}`, state: 'now' }
        : { detail: `Held, then checked${coach}`, state: 'done' };
    } else if (c.status === 'cancelled') bank = { detail: 'Rose cancelled', state: 'done' };
  }
  steps.push({ key: 'bankrules', title: 'Bank rules engine', ...bank });
  // 4. Maya
  let maya = { detail: 'Asked only when risk is high', state: 'idle' };
  if (c && c.contact.notifiedAt != null) {
    const k = c.contact;
    if (k.answer) maya = { detail: `Said "${ANSWER_WORD[k.answer] || k.answer}" · an input, not an override`, state: k.answer === 'no' ? 'flag' : 'done' };
    else if (!TERMINAL.has(c.status)) maya = { detail: k.called ? 'Called Rose on her saved number' : k.authed ? 'Signed in · must call Rose first' : 'Notified in her own bank app', state: 'now' };
    else maya = { detail: 'Not needed in the end', state: 'done' };
  }
  steps.push({ key: 'maya', title: 'Maya (trusted contact)', ...maya });
  // 5. Bank decision
  const o = c && c.outcome;
  let dec = { detail: 'The bank decides. Every hold has a time limit.', state: 'idle' };
  if (o === 'cancelled_scam_suspected' || o === 'cancelled_by_bank') dec = { detail: `Cancelled · fraud team flagged · ${money(c.payment.amount)} stayed`, state: 'stop' };
  else if (o === 'cancelled_by_holder') dec = { detail: `Cancelled · ${money(c.payment.amount)} stayed`, state: 'done' };
  else if (o === 'released_on_expiry') dec = { detail: 'Time limit reached · bank setting applied', state: 'done' };
  else if (o && o.startsWith('released')) dec = { detail: 'Released by the bank after the check', state: 'done' };
  else if (o && o.startsWith('sent')) dec = { detail: 'Sent', state: 'done' };
  else if (c && c.status === 'ready_for_review') dec = { detail: 'Fraud officer reviewing ($5,000+)', state: 'now' };
  else if (c && c.status === 'held' && (c.flags.includes('bank_direct_verification') || c.flags.includes('expired_pending_bank'))) dec = { detail: 'Bank checks with Rose directly', state: 'now' };
  steps.push({ key: 'decision', title: 'Bank decision', ...dec });
  return steps;
}
