// App state + actions. All data is fictional; time is a simulated clock.
// No DOM code here, so the unit tests can drive whole scenarios through these actions.
import { scorePayment, thresholdsFor, DAY_MS } from './engine/risk.js';
import { createCase, applyEvent, advanceTime } from './engine/flow.js';
import { initialContacts, addContact, verifierFor, reportContact, acknowledgeContact, contactStatus } from './engine/contacts.js';

export const SIM_START = new Date(2026, 11, 3, 10, 0).getTime(); // fictional Thursday morning
const HOUR = 3_600_000;
export const SPEEDS = [
  { id: 1, label: '1 sec = 1 min' },
  { id: 10, label: '1 sec = 10 min' },
  { id: 60, label: '1 sec = 1 hr' },
];

let state;
const subs = new Set();
const tickSubs = new Set();

function fresh(data, keep = {}) {
  return {
    data,
    now: SIM_START,
    speed: keep.speed ?? 1,
    variation: keep.variation ?? false,
    seed: keep.seed ?? 7,
    stateId: keep.stateId ?? data.stateRules.default,
    expiry: keep.expiry ?? data.bankRules.defaultExpiry,
    callActive: false,
    scenarioId: null,
    stepIndex: 0,
    runId: 0,
    cases: [],
    activeCaseId: null,
    contacts: initialContacts(data.customer),
    accountLog: [],
    announce: '',
    ui: {
      tab: keep.tab ?? 'rose',
      rose: { screen: 'home', notice: null },
      maya: { screen: 'idle', codeError: false },
      bank: { selectedId: null, notice: null },
    },
  };
}

export const initStore = (data, keep) => { state = fresh(data, keep); };
export const getState = () => state;
export const subscribe = (fn) => subs.add(fn);
export const onTick = (fn) => tickSubs.add(fn);

function set(patch) {
  state = { ...state, ...patch };
  subs.forEach((f) => f(state));
}
const ui = (part, patch) => ({ ui: { ...state.ui, [part]: { ...state.ui[part], ...patch } } });
/** Patch several UI parts at once: uiMany({ rose: {...}, maya: {...} }, { tab: 'rose' }) */
const uiMany = (parts, extra = {}) => {
  const next = { ...state.ui, ...extra };
  for (const [k, v] of Object.entries(parts)) next[k] = { ...state.ui[k], ...v };
  return { ui: next };
};

export const scenarioOf = (s) => s.data.scenarios.find((x) => x.id === s.scenarioId) ?? null;
export const stepOf = (s) => scenarioOf(s)?.steps[s.stepIndex] ?? null;
export const caseById = (s, id) => s.cases.find((c) => c.id === id) ?? null;
export const activeCase = (s) => caseById(s, s.activeCaseId);
export const policyOf = (s, id = s.stateId) => s.data.stateRules.states.find((x) => x.id === id);
/** The case Maya should see: newest one that asked for her help. */
export const contactCase = (s) => [...s.cases].reverse().find((c) => c.contact.notifiedAt != null) ?? null;
/** New contacts that Maya hasn't reviewed yet. */
export const pendingContacts = (s) => s.contacts.filter((c) => c.status === 'pending' && !c.acknowledged && contactStatus(c, s.now) === 'waiting');

export function canContinue(s) {
  const sc = scenarioOf(s);
  if (!sc || s.stepIndex >= sc.steps.length - 1) return false;
  if (s.ui.rose.screen === 'contactAdded') return true;
  const c = activeCase(s);
  return !!c && ['sent', 'released', 'cancelled'].includes(c.status);
}

function historyFor(s) {
  const base = s.data.customer.history.map((h) => ({ ...h, at: SIM_START - h.daysAgo * DAY_MS }));
  const session = s.cases
    .filter((c) => c.runId === s.runId && (c.status === 'sent' || c.status === 'released'))
    .map((c) => ({ payeeId: c.payment.payeeId, amount: c.payment.amount, type: c.payment.type, at: c.resolvedAt }));
  return { history: [...base, ...session], baselineAmounts: base.map((h) => h.amount) };
}

function updateCase(id, ev) {
  const c = caseById(state, id);
  if (!c) return null;
  const r = applyEvent(c, { t: state.now, ...ev }, state.data.bankRules);
  state = { ...state, cases: state.cases.map((x) => (x.id === id ? r.case : x)) };
  return r;
}

/** Apply timers (notices, expiry) to every case. Returns true if anything changed. */
function advanceAll() {
  let changed = false;
  const cases = state.cases.map((c) => {
    const n = advanceTime(c, state.now, state.expiry);
    if (n !== c && (n.log.length !== c.log.length || n.status !== c.status)) changed = true;
    return n;
  });
  if (changed) state = { ...state, cases };
  return changed;
}

let contactKey = '';
function contactsChanged() {
  const k = state.contacts.map((c) => contactStatus(c, state.now)).join();
  const changed = k !== contactKey;
  contactKey = k;
  return changed;
}

function jumpTo(t) {
  if (t > state.now) state = { ...state, now: t };
  advanceAll();
}

const STATUS_ANNOUNCE = {
  sent: 'Payment sent.',
  quick_check: 'Quick check: one question before sending.',
  held: 'Payment paused by the bank. Trusted contact asked to verify.',
  ready_for_review: 'Verified by trusted contact. Waiting for bank officer review.',
  released: 'Payment released by bank rules.',
  cancelled: 'Payment cancelled. Money stayed in the account.',
};

export const actions = {
  selectScenario(id) {
    const sc = state.data.scenarios.find((x) => x.id === String(id));
    if (!sc) return;
    set({
      scenarioId: sc.id,
      stepIndex: 0,
      runId: state.runId + 1,
      callActive: !!sc.steps[0].callActive,
      activeCaseId: null,
      announce: `Scenario ${sc.id}: ${sc.title}.`,
      ...uiMany({ rose: { screen: 'step', notice: null }, maya: { screen: 'idle', codeError: false } }, { tab: 'rose' }),
    });
  },
  nextStep() {
    if (!canContinue(state)) return;
    const sc = scenarioOf(state);
    const step = sc.steps[state.stepIndex + 1];
    jumpTo(state.now + (step.delayHours ?? 0) * HOUR);
    set({
      stepIndex: state.stepIndex + 1,
      callActive: !!step.callActive,
      activeCaseId: null,
      announce: step.intro ?? 'Next step.',
      ...uiMany({ rose: { screen: 'step', notice: null } }),
    });
  },
  toggleCall() { set({ callActive: !state.callActive }); },
  toggleVariation() { set({ variation: !state.variation, seed: Math.floor(Math.random() * 1e6) }); },
  setSpeed(v) { set({ speed: Number(v) }); },
  setTab(t) { set({ ui: { ...state.ui, tab: t } }); },
  setStateRules(id) { set({ stateId: id, announce: `${policyOf(state, id).name} selected. New holds use its rules.` }); },
  setExpiry(id) { set({ expiry: id }); },
  reset() {
    state = fresh(state.data, { speed: state.speed, variation: state.variation, stateId: state.stateId, expiry: state.expiry, tab: 'rose' });
    set({ announce: 'Demo reset.' });
  },
  skipToLimit() {
    const open = state.cases.filter((c) => ['held', 'ready_for_review'].includes(c.status) && !c.flags.includes('expired'));
    if (!open.length) return;
    jumpTo(Math.min(...open.map((c) => c.holdEndsAt)));
    set({ announce: 'Skipped ahead to the hold time limit.' });
  },

  sendPayment() {
    const sc = scenarioOf(state);
    const step = stepOf(state);
    if (!sc || step?.kind !== 'payment' || state.ui.rose.screen !== 'step') return;
    const d = state.data;
    const n = state.cases.length;
    const payment = { ...step.payment, at: state.now };
    const thresholds = thresholdsFor(d.riskConfig, { variation: state.variation, seed: state.seed + n });
    const risk = scorePayment(payment, { ...historyFor(state), knownPayees: d.customer.knownPayees, callActive: state.callActive, thresholds }, d.riskConfig);
    const v = verifierFor(state.contacts, state.now);
    let c = createCase({
      id: `PMT-${1041 + n}`, scenarioId: sc.id, runId: state.runId, truth: sc.truth, payment, risk, now: state.now,
      policy: policyOf(state), verifier: { id: v.id, name: v.name },
    });
    c = applyEvent(c, { type: 'SUBMIT', t: state.now }, d.bankRules).case;
    state = { ...state, cases: [...state.cases, c] };
    set({
      activeCaseId: c.id,
      announce: STATUS_ANNOUNCE[c.status],
      ...uiMany({ rose: { screen: 'outcome', notice: null }, maya: { screen: 'idle', codeError: false }, bank: { selectedId: c.id, notice: null } }),
    });
  },

  addContact() {
    const step = stepOf(state);
    if (step?.kind !== 'addContact' || state.ui.rose.screen !== 'step') return;
    const r = addContact(state.contacts, step.contact, state.now, state.data.bankRules);
    set({
      contacts: r.contacts,
      accountLog: [...state.accountLog, ...r.log],
      announce: `${step.contact.name} added, but must wait ${state.data.bankRules.contactCoolingOffHours} hours. Maya was told.`,
      ...ui('rose', { screen: 'contactAdded' }),
    });
  },

  roseEvent(arg) {
    const [type, answer] = String(arg).split(':');
    const r = updateCase(state.activeCaseId, { type, answer });
    if (!r) return;
    set({ announce: r.ok ? STATUS_ANNOUNCE[r.case.status] : r.message, ...ui('rose', { notice: r.ok ? null : r.message }) });
  },

  mayaOpen() { set(ui('maya', { screen: 'mfa', codeError: false })); },
  mayaCode(code) {
    const c = contactCase(state);
    if (!c) return;
    if (String(code).trim() !== state.data.bankRules.demoMfaCode) {
      set({ announce: 'That code did not match.', ...ui('maya', { codeError: true }) });
      return;
    }
    updateCase(c.id, { type: 'CONTACT_AUTH', contactId: 'maya' });
    set({ announce: 'Signed in.', ...ui('maya', { screen: 'case', codeError: false }) });
  },
  mayaCalled(checked) {
    const c = contactCase(state);
    if (c) { updateCase(c.id, { type: 'CONTACT_CALLED', value: checked }); set({}); }
  },
  mayaAnswer(answer) {
    const c = contactCase(state);
    if (!c) return;
    const r = updateCase(c.id, { type: 'CONTACT_ANSWER', answer });
    set({ announce: r.ok ? (answer === 'unreachable' ? 'Hold stays. The bank will check with Rose directly.' : STATUS_ANNOUNCE[r.case.status]) : r.message });
  },
  mayaReport(id) {
    const r = reportContact(state.contacts, id, state.now, 'Maya');
    set({ contacts: r.contacts, accountLog: [...state.accountLog, ...r.log], announce: 'Reported. The new contact was removed and flagged.' });
  },
  mayaAck(id) {
    set({ contacts: acknowledgeContact(state.contacts, id), accountLog: [...state.accountLog, { t: state.now, actor: 'Maya', text: 'Saw the new-contact notice and said it looks fine.', kind: 'info' }] });
  },

  selectCase(id) { set(ui('bank', { selectedId: id, notice: null })); },
  officer(type) {
    const r = updateCase(state.ui.bank.selectedId, { type });
    if (!r) return;
    set({ announce: r.ok ? STATUS_ANNOUNCE[r.case.status] : r.message, ...ui('bank', { notice: r.ok ? null : r.message }) });
  },

  tick(realMs) {
    state = { ...state, now: state.now + realMs * 60 * state.speed }; // 1 real second = `speed` sim minutes
    const changed = advanceAll() | contactsChanged();
    if (changed) subs.forEach((f) => f(state));
    tickSubs.forEach((f) => f(state));
  },
};

export function dispatch(action, arg) {
  const fn = actions[action];
  if (fn) fn(arg);
}
