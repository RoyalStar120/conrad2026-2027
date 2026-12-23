import { test, eq, ok, section, finish, loadJSON } from './harness.js';
import { scorePayment, thresholdsFor, DAY_MS } from '../src/engine/risk.js';
import { median } from '../src/engine/history.js';
import { randomPayment } from '../src/engine/randompay.js';
import { createCase, applyEvent, advanceTime } from '../src/engine/flow.js';
import { initialContacts, addContact, verifierFor, reportContact, contactStatus } from '../src/engine/contacts.js';
import { computeMetrics } from '../src/engine/metrics.js';
import { initStore, getState, actions, SIM_START } from '../src/store.js';
import { generateSynthetic, evaluate, curve, amountOnlyRule } from '../src/engine/synthetic.js';
import { ATTACKS, runAttack } from '../src/engine/redteam.js';
import { TOUR, TOUR_LENGTH } from '../src/demo/tour.js';
import { createSession, activeCase, balanceOf, coachFor, needsMaya, flowSteps, START_BALANCE, LINE_MS } from '../src/phone/session.js';

const cfg = await loadJSON('data/riskConfig.json');
const rules = await loadJSON('data/bankRules.json');
const customer = await loadJSON('data/customer.json');
const scenarios = await loadJSON('data/scenarios.json');
const stateRules = await loadJSON('data/stateRules.json');
const DATA = { customer, scenarios, riskConfig: cfg, bankRules: rules, stateRules };
const HOUR = 3_600_000;
const policyA = stateRules.states.find((x) => x.id === 'A');
const policyB = stateRules.states.find((x) => x.id === 'B');

const NOW = 1_000 * DAY_MS;
const history = customer.history.map((h) => ({ ...h, at: NOW - h.daysAgo * DAY_MS }));
const baseCtx = { history, baselineAmounts: history.map((h) => h.amount), knownPayees: customer.knownPayees };
const sc = (id) => scenarios.find((s) => s.id === String(id));
const step0 = (id) => sc(id).steps[0];
const score = (id, extra = {}) =>
  scorePayment({ ...step0(id).payment, at: NOW }, { ...baseCtx, callActive: step0(id).callActive, ...extra }, cfg);

function newCase(id, extra = {}, policy = policyA) {
  const risk = score(id, extra);
  return createCase({ id: 'T', scenarioId: id, payment: step0(id).payment, risk, now: NOW, policy, truth: sc(id).truth });
}
function run(c, ...events) {
  let r = { case: c, ok: true };
  for (const ev of events) r = applyEvent(r.case, { t: NOW, ...ev }, rules);
  return r;
}

section('Risk scoring');
test('Scenario 1: $84 electric bill is LOW with no red flags', () => {
  const r = score(1);
  eq(r.level, 'low'); eq(r.reasons.length, 0);
});
test('Scenario 2: $600 to a new person is MEDIUM', () => {
  const r = score(2);
  eq(r.level, 'medium');
  eq(r.reasons.map((x) => x.id), ['new_payee', 'amount_high', 'type_p2p']);
});
test('Scenario 3: $9,500 wire to new payee during a call is HIGH', () => {
  const r = score(3);
  eq(r.level, 'high'); eq(r.score, 100);
  ok(r.reasons.some((x) => x.id === 'call_active'));
});
test('Scenario 3 without the call signal is still HIGH', () => {
  eq(score(3, { callActive: false }).level, 'high');
});
test('Every red flag has plain-language text and positive points', () => {
  for (const id of [2, 3]) for (const r of score(id).reasons) { ok(r.plain.length > 10); ok(r.points > 0); }
});
test('Call signal must be exactly true (yes/no only)', () => {
  eq(score(2, { callActive: 'transcript text' }).reasons.some((r) => r.id === 'call_active'), false);
});
test('Escalation: rising payments to one destination add the escalation flag', () => {
  const h = [...history, { payeeId: 'x', amount: 500, at: NOW - 20 * DAY_MS }, { payeeId: 'x', amount: 2000, at: NOW - 8 * DAY_MS }];
  const r = scorePayment({ payeeId: 'x', amount: 10000, type: 'crypto', at: NOW }, { ...baseCtx, history: h }, cfg);
  ok(r.reasons.some((x) => x.id === 'escalation')); eq(r.level, 'high');
});
test('Escalation: not flagged when amounts are not rising', () => {
  const h = [...history, { payeeId: 'x', amount: 500, at: NOW - 20 * DAY_MS }, { payeeId: 'x', amount: 300, at: NOW - 8 * DAY_MS }];
  const r = scorePayment({ payeeId: 'x', amount: 400, type: 'bill', at: NOW }, { ...baseCtx, history: h }, cfg);
  eq(r.reasons.some((x) => x.id === 'escalation'), false);
});
test('Rule variation: thresholds shift, stay within ±jitter, and differ across seeds', () => {
  const seen = new Set();
  for (let s = 0; s < 200; s++) {
    const t = thresholdsFor(cfg, { variation: true, seed: s });
    ok(Math.abs(t.medium - cfg.thresholds.medium) <= cfg.variation.jitter);
    ok(Math.abs(t.high - cfg.thresholds.high) <= cfg.variation.jitter);
    seen.add(`${t.medium}/${t.high}`);
  }
  ok(seen.size > 10, 'expected many different threshold pairs');
});
test('Rule variation never flips single-step scenarios to the wrong level', () => {
  for (let s = 0; s < 200; s++) {
    const thresholds = thresholdsFor(cfg, { variation: true, seed: s });
    for (const id of [1, 2, 3, 5, '6a']) eq(score(id, { thresholds }).level, step0(id).expected, `seed ${s} scenario ${id}`);
  }
});

section('Comparing with past payments');
const pay = (p, extra = {}) => scorePayment({ type: 'bill', at: NOW, ...p }, { ...baseCtx, ...extra }, cfg);
const has = (r, id) => r.reasons.some((x) => x.id === id);
test('Every usual payee at its usual amount is LOW and fits the history', () => {
  for (const id of customer.knownPayees) {
    const past = history.filter((h) => h.payeeId === id);
    const usual = median(past.map((h) => h.amount));
    for (const k of [0.8, 0.93, 1.07, 1.2]) { const r = pay({ payeeId: id, amount: Math.round(usual * k) + 0.5, type: past[0].type }); eq(r.score, 0, `${id} ×${k}`); ok(r.compare.fits); }
  }
});
test('A $500 power bill (usually about $91) gets a question, and says why', () => {
  const r = pay({ payeeId: 'fernvale-power', amount: 500 });
  eq(r.level, 'medium'); eq(r.reasons.map((x) => x.id), ['payee_amount']); ok(/usually pay them about \$91/.test(r.reasons[0].plain));
});
test('One big jump on a saved bill counts once: a question, not a pause', () => {
  const r = pay({ payeeId: 'city-water', amount: 654 }); eq(r.level, 'medium'); ok(!has(r, 'escalation'));
});
test('A scammer posing as a saved payee: $9,500 wire to the power company is HIGH', () => {
  eq(pay({ payeeId: 'fernvale-power', amount: 9500, type: 'wire' }).level, 'high');
});
test('A small jump on a small bill is not flagged', () => ok(!has(pay({ payeeId: 'corner-pharmacy', amount: 140, type: 'card' }), 'payee_amount')));
test('Paying the same bill twice in 3 days is flagged; a month later it is not', () => {
  const at = (d) => [...history, { payeeId: 'city-water', amount: 63, at: NOW - d * DAY_MS }];
  ok(has(pay({ payeeId: 'city-water', amount: 63 }, { history: at(1) }), 'repeat'));
  ok(!has(pay({ payeeId: 'city-water', amount: 63 }, { history: at(30) }), 'repeat'));
});
test('A bill that creeps up a few dollars is not an escalation', () => {
  const h = [...history, { payeeId: 'fernvale-power', amount: 93, at: NOW - 10 * DAY_MS }];
  eq(pay({ payeeId: 'fernvale-power', amount: 95 }, { history: h }).score, 0);
});
test('A third new payee in one day is flagged; the second is not', () => {
  const one = [...history, { payeeId: 'a', amount: 50, at: NOW - HOUR }];
  const two = [...one, { payeeId: 'b', amount: 50, at: NOW - HOUR / 2 }];
  ok(!has(pay({ payeeId: 'c', amount: 50 }, { history: one }), 'new_payees')); ok(has(pay({ payeeId: 'c', amount: 50 }, { history: two }), 'new_payees'));
});
test('Earlier payments to a scammer never become "usual"', () => {
  const h = [...history, { payeeId: 'x', amount: 5000, at: NOW - 9 * DAY_MS }, { payeeId: 'x', amount: 5000, at: NOW - 4 * DAY_MS }];
  const r = pay({ payeeId: 'x', amount: 5000, type: 'wire' }, { history: h });
  eq(r.compare.payeeUsual, null); ok(!r.compare.fits); ok(r.level !== 'low');
});
test('2,000 random payments: every normal one goes through, every odd one is questioned or paused', () => {
  let seed = 7; const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const n = { normal: 0, odd: 0 };
  for (let i = 0; i < 2000; i++) {
    const x = randomPayment(history, { random });
    const r = pay(x.payment); n[x.kind]++;
    ok((r.level === 'low') === (x.kind === 'normal'), `${x.what}: ${JSON.stringify(x.payment)} scored ${r.score}`);
  }
  ok(n.normal > 800 && n.odd > 800);
});
test('Phone: a random payment is filled in, reviewed, sent, and shows the comparison', () => {
  const q = createSession({ ...DATA, scamScript: { rows: [] } }, { random: () => 0.2 });
  q.act('randomPay'); eq(q.state.rose.screen, 'review'); eq(q.state.cases.length, 0);
  q.act('send'); const c = activeCase(q.state); eq(c.status, 'sent'); ok(c.risk.compare.rows.length >= 3); ok(c.payment.random);
});

section('Payment flow and bank rules');
test('Scenario 1 → sent instantly', () => {
  eq(run(newCase(1), { type: 'SUBMIT' }).case.status, 'sent');
});
test('Scenario 2 → quick check; "my own idea" → sent', () => {
  let r = run(newCase(2), { type: 'SUBMIT' });
  eq(r.case.status, 'quick_check');
  eq(run(r.case, { type: 'QUICK_CHECK', answer: 'no_one' }).case.status, 'sent');
});
test('Scenario 2 → "someone asked me" escalates to a HIGH hold', () => {
  const r = run(newCase(2), { type: 'SUBMIT' }, { type: 'QUICK_CHECK', answer: 'someone' });
  eq(r.case.status, 'held'); eq(r.case.level, 'high');
});
test('Scenario 3 → held, with a visible time limit and contact notified', () => {
  const c = run(newCase(3), { type: 'SUBMIT' }).case;
  eq(c.status, 'held');
  eq(c.holdEndsAt, NOW + policyA.holdHours * HOUR);
  eq(c.contact.notifiedAt, NOW);
});
test('Attack: account holder alone cannot release a HIGH hold (rule H-1)', () => {
  const r = run(newCase(3), { type: 'SUBMIT' }, { type: 'HOLDER_RELEASE' });
  eq(r.ok, false); eq(r.case.status, 'held');
  ok(r.case.flags.includes('holder_release_attempt'));
});
test('Contact answer is rejected before MFA sign-in', () => {
  const r = run(newCase(3), { type: 'SUBMIT' }, { type: 'CONTACT_ANSWER', answer: 'yes' });
  eq(r.ok, false); eq(r.case.status, 'held');
});
test('Contact Yes/No is rejected until "I called Rose" is confirmed', () => {
  const r = run(newCase(3), { type: 'SUBMIT' }, { type: 'CONTACT_AUTH' }, { type: 'CONTACT_ANSWER', answer: 'yes' });
  eq(r.ok, false); eq(r.case.status, 'held');
});
test('Contact YES on $9,500 is an input: goes to officer review, NOT released', () => {
  const r = run(newCase(3), { type: 'SUBMIT' }, { type: 'CONTACT_AUTH' }, { type: 'CONTACT_CALLED' }, { type: 'CONTACT_ANSWER', answer: 'yes' });
  eq(r.case.status, 'ready_for_review');
  eq(run(r.case, { type: 'OFFICER_APPROVE' }).case.status, 'released');
});
test('Contact YES under the officer limit → released by bank rules', () => {
  const r = run(newCase(2), { type: 'SUBMIT' }, { type: 'QUICK_CHECK', answer: 'unsure' }, { type: 'CONTACT_AUTH' }, { type: 'CONTACT_CALLED' }, { type: 'CONTACT_ANSWER', answer: 'yes' });
  eq(r.case.status, 'released');
});
test('Contact NO → cancelled and flagged to fraud team', () => {
  const r = run(newCase(3), { type: 'SUBMIT' }, { type: 'CONTACT_AUTH' }, { type: 'CONTACT_CALLED' }, { type: 'CONTACT_ANSWER', answer: 'no' });
  eq(r.case.status, 'cancelled'); ok(r.case.flags.includes('fraud_team'));
});
test('Contact unreachable → hold stays, bank verifies directly, then officer may approve', () => {
  let r = run(newCase(3), { type: 'SUBMIT' }, { type: 'CONTACT_AUTH' }, { type: 'CONTACT_ANSWER', answer: 'unreachable' });
  eq(r.case.status, 'held'); ok(r.case.flags.includes('bank_direct_verification'));
  eq(run(r.case, { type: 'OFFICER_APPROVE' }).case.status, 'released');
});
test('Officer cannot release a hold before bank rules are met', () => {
  const r = run(newCase(3), { type: 'SUBMIT' }, { type: 'OFFICER_APPROVE' });
  eq(r.ok, false); eq(r.case.status, 'held');
});
test('Finished payments ignore further events', () => {
  const c = run(newCase(1), { type: 'SUBMIT' }).case;
  eq(applyEvent(c, { type: 'HOLDER_CANCEL', t: NOW }, rules).ok, false);
});
test('Holder can always cancel a paused payment', () => {
  eq(run(newCase(3), { type: 'SUBMIT' }, { type: 'HOLDER_CANCEL' }).case.status, 'cancelled');
});

section('State rules and hold expiry');
test('Hold length comes from the selected example state', () => {
  const c = run(newCase(3, {}, policyB), { type: 'SUBMIT' }).case;
  eq(c.holdEndsAt - NOW, 120 * HOUR);
});
test('Scheduled state notice is logged once, at the right time', () => {
  let c = run(newCase(3, {}, policyB), { type: 'SUBMIT' }).case;
  const before = c.log.length;
  c = advanceTime(c, NOW + 23 * HOUR, 'hold_for_bank');
  eq(c.log.length, before);
  c = advanceTime(c, NOW + 25 * HOUR, 'hold_for_bank');
  c = advanceTime(c, NOW + 26 * HOUR, 'hold_for_bank');
  eq(c.log.filter((l) => l.text.includes('adult protective services')).length, 1);
});
test('Expiry, bank setting "keep paused": stays unreleased, then officer can approve after checking directly', () => {
  let c = run(newCase(3), { type: 'SUBMIT' }).case;
  c = advanceTime(c, NOW + policyA.holdHours * HOUR, 'hold_for_bank');
  eq(c.status, 'held'); ok(c.flags.includes('expired_pending_bank'));
  eq(applyEvent(c, { type: 'HOLDER_RELEASE', t: NOW }, rules).ok, false);
  eq(applyEvent(c, { type: 'OFFICER_APPROVE', t: NOW }, rules).case.status, 'released');
});
test('Expiry, bank setting "release + escalate": released, fraud team flagged, never silent', () => {
  let c = run(newCase(3), { type: 'SUBMIT' }).case;
  c = advanceTime(c, NOW + policyA.holdHours * HOUR + 1, 'release_escalate');
  eq(c.status, 'released'); eq(c.outcome, 'released_on_expiry');
  ok(c.flags.includes('fraud_team'));
  ok(c.log.some((l) => /notified/i.test(l.text)), 'expected a notification log entry');
});
test('Nothing happens before the time limit', () => {
  const c = run(newCase(3), { type: 'SUBMIT' }).case;
  eq(advanceTime(c, NOW + HOUR, 'release_escalate').status, 'held');
});

section('Trusted-contact changes (attack 6b)');
test('New contact waits; existing contact stays the verifier', () => {
  const r = addContact(initialContacts(customer), { id: 'daniel', name: 'Daniel Price' }, NOW, rules);
  eq(contactStatus(r.contacts[1], NOW + HOUR), 'waiting');
  eq(verifierFor(r.contacts, NOW + HOUR).id, 'maya');
  ok(r.log.some((l) => l.kind === 'notify'), 'existing contact notified');
});
test('After the waiting period, the original contact is still the verifier', () => {
  const r = addContact(initialContacts(customer), { id: 'daniel', name: 'Daniel Price' }, NOW, rules);
  eq(contactStatus(r.contacts[1], NOW + 73 * HOUR), 'active');
  eq(verifierFor(r.contacts, NOW + 73 * HOUR).id, 'maya');
});
test('Reported contact is blocked for good', () => {
  const r = addContact(initialContacts(customer), { id: 'daniel', name: 'Daniel Price' }, NOW, rules);
  const b = reportContact(r.contacts, 'daniel', NOW, 'Maya');
  eq(contactStatus(b.contacts[1], NOW + 999 * HOUR), 'blocked');
});
test('A contact who is not the verifier cannot sign in to verify a hold', () => {
  const r = run(newCase(3), { type: 'SUBMIT' }, { type: 'CONTACT_AUTH', contactId: 'daniel' });
  eq(r.ok, false); eq(r.case.contact.authed, false);
});

section('All scenarios end to end (through the app store)');
function play(id, script) {
  initStore(DATA);
  actions.selectScenario(id);
  for (const stepScript of script) {
    stepScript();
  }
  return getState();
}
const send = () => actions.sendPayment();
const qcNo = () => actions.roseEvent('QUICK_CHECK:no_one');
const next = () => actions.nextStep();
const active = () => getState().cases.find((c) => c.id === getState().activeCaseId);
const mayaYes = () => { actions.mayaOpen(); actions.mayaCode(rules.demoMfaCode); actions.mayaCalled(true); actions.mayaAnswer('yes'); };

test('Scenario 1 → sent', () => { play('1', [send]); eq(active().status, 'sent'); });
test('Scenario 2 → quick check → sent', () => { play('2', [send, qcNo]); eq(active().status, 'sent'); });
test('Scenario 3 → held → Maya NO → cancelled + fraud flag', () => {
  play('3', [send, () => { actions.mayaOpen(); actions.mayaCode(rules.demoMfaCode); actions.mayaCalled(true); actions.mayaAnswer('no'); }]);
  eq(active().status, 'cancelled'); ok(active().flags.includes('fraud_team'));
});
test('Scenario 4 → $500 medium, $2,000 medium, $10,000 HIGH by escalation', () => {
  const levels = [];
  play('4', [send, () => levels.push(active().risk.level), qcNo, next, send, () => levels.push(active().risk.level), qcNo, next, send,
    () => levels.push(active().risk.level)]);
  eq(levels, ['medium', 'medium', 'high']);
  ok(active().risk.reasons.some((r) => r.id === 'escalation'));
  eq(active().status, 'held');
  ok(getState().now - SIM_START >= 34 * 24 * HOUR, 'clock moved forward several weeks');
});
test('Scenario 5 → legit payment falsely held → Maya YES → officer approves → resolution time measured', () => {
  play('5', [send, mayaYes]);
  eq(active().status, 'ready_for_review');
  actions.tick(5 * 60_000 / 60); // 5 sim minutes at speed 1
  actions.officer('OFFICER_APPROVE');
  const m = computeMetrics(getState().cases);
  eq(active().status, 'released');
  eq(m.falseHolds, 1); eq(m.falseHoldRate, 1);
  ok(m.legitResolutionMs > 0, 'resolution time recorded');
});
test('Scenario 6a → coached "Send it anyway" is blocked (H-1)', () => {
  play('6a', [send, () => actions.roseEvent('HOLDER_RELEASE')]);
  eq(active().status, 'held'); ok(active().flags.includes('holder_release_attempt'));
  ok(getState().ui.rose.notice, 'Rose sees a plain explanation');
});
test('Scenario 6b → fake contact waits; the $7,000 check goes to Maya; Maya reports him', () => {
  play('6b', [() => actions.addContact(), next, send]);
  eq(active().status, 'held');
  eq(active().verifier.id, 'maya');
  actions.mayaReport('daniel');
  eq(getState().contacts.find((c) => c.id === 'daniel').status, 'blocked');
});
test('Scenario 6c → split payments: medium, low (honest miss), then HIGH by escalation', () => {
  const levels = [];
  play('6c', [send, () => levels.push(active().risk.level), qcNo, next, send, () => levels.push(active().risk.level), next, send,
    () => levels.push(active().risk.level)]);
  eq(levels, ['medium', 'low', 'high']);
  ok(active().risk.reasons.some((r) => r.id === 'escalation' && r.plain.includes('$2,700')));
});
test('Multi-step scenarios keep their levels with rule variation on (50 seeds)', () => {
  for (let seed = 0; seed < 50; seed++) {
    for (const [id, script, want] of [
      ['4', [send, qcNo, next, send, qcNo, next, send], 'high'],
      ['6c', [send, qcNo, next, send, next, send], 'high'],
    ]) {
      initStore(DATA, { variation: true, seed });
      actions.selectScenario(id);
      script.forEach((f) => f());
      eq(active().risk.level, want, `scenario ${id} seed ${seed}`);
    }
  }
});
test('Each scenario starts with a clean history (re-running scenario 6c gives the same result)', () => {
  initStore(DATA);
  for (let i = 0; i < 2; i++) {
    actions.selectScenario('6c');
    [send, qcNo, next, send, next, send].forEach((f) => f());
    eq(active().risk.level, 'high');
  }
});

section('Red-team mode (attacks run through the real engine)');
const EXPECT = { send_anyway: 'blocked', lie_quick_check: 'blocked', hide_call: 'blocked', impersonate_maya: 'blocked',
  fake_contact: 'blocked', split: 'partial', slow_build: 'partial', wait_out: 'depends' };
for (const a of ATTACKS) {
  test(`Attack "${a.title}" → ${EXPECT[a.id]}`, () => {
    const r = runAttack(a.id, DATA);
    eq(r.outcome, EXPECT[a.id]);
    ok(r.why.length > 40 && r.steps.length >= 2, 'has a plain explanation');
  });
}
test('Split attack honestly reports money lost before it was caught', () => { eq(runAttack('split', DATA).lost, 1800); });
test('Slow-build attack honestly reports money lost before it was caught', () => { eq(runAttack('slow_build', DATA).lost, 2500); });

section('Friction tuner (synthetic data)');
const SYN = generateSynthetic(cfg);
test('Synthetic set has ~200 payments: 180 real, 20 scam', () => {
  eq(SYN.length, 200); eq(SYN.filter((p) => p.truth === 'scam').length, 20);
});
test('Synthetic set is deterministic', () => { eq(generateSynthetic(cfg).map((p) => p.score), SYN.map((p) => p.score)); });
test('There is a real trade-off: lowering the hold line catches more scams AND delays more real payments', () => {
  const c = curve(SYN);
  for (let i = 1; i < c.length; i++) { ok(c[i].scamPct <= c[i - 1].scamPct); ok(c[i].legitPct <= c[i - 1].legitPct); }
  const lo = evaluate(SYN, { medium: 30, high: 40 }), hi = evaluate(SYN, { medium: 30, high: 100 });
  ok(lo.scam.held > hi.scam.held && lo.legit.held > hi.legit.held);
});
test('Amount-only rule never delays more real payments than allowed', () => {
  const e = evaluate(SYN, cfg.thresholds);
  ok(amountOnlyRule(SYN, e.legit.held).legitHeld <= e.legit.held);
});

section('Guided 90-second tour');
test('Tour fits in 90 seconds, in order, and every step has a caption', () => {
  ok(TOUR.every((st, i) => i === 0 || st.at >= TOUR[i - 1].at));
  ok(TOUR.at(-1).at < TOUR_LENGTH && TOUR_LENGTH <= 90);
  ok(TOUR.every((st) => st.caption.length > 10));
});
test('Running the whole tour script ends with the scam cancelled and the real payment released', () => {
  initStore(DATA);
  const calls = [];
  const fx = { clock: { play: () => calls.push('play'), pause: () => calls.push('pause') }, redteam: { runAll: () => calls.push('runAll') } };
  for (const st of TOUR) st.run({ actions, data: DATA, fx });
  const byScenario = (id) => getState().cases.filter((c) => c.scenarioId === id).at(-1);
  eq(byScenario('1').status, 'sent');
  eq(byScenario('3').status, 'cancelled');
  ok(byScenario('3').flags.includes('holder_release_attempt'));
  eq(byScenario('5').status, 'released');
  eq(calls, ['play', 'pause', 'runAll']);
});

section('Phone demo (same engine, played like a real bank app)');
const scamScript = await loadJSON('data/scamScript.json');
const PDATA = { ...DATA, scamScript };
const payNew = (ss, name, amount, type) => { ss.act('startSend'); ss.act('newPayee', name); ss.act('setAmount', String(amount)); if (ss.state.rose.screen === 'method') ss.act('pickMethod', type); ss.act('send'); return activeCase(ss.state); };

test('Scam call story: the wire is paused, Rose cannot send it alone, Maya says No, bank cancels', () => {
  const ss = createSession(PDATA);
  ss.act('startStory', 'scamcall');
  eq(ss.state.call.status, 'ringing');
  ss.act('declineCall'); eq(ss.state.call.status, 'ringing', 'story keeps ringing after decline');
  ss.act('acceptCall'); ss.tick(LINE_MS); ss.tick(LINE_MS); ss.tick(LINE_MS); ss.tick(LINE_MS);
  eq(ss.state.call.line, 3, 'script stops at the "send the wire" line before payment');
  ss.act('minimizeCall');
  const c = payNew(ss, 'Norvale Account Services', 9500, 'wire');
  eq(c.status, 'held'); eq(c.level, 'high');
  ok(c.risk.reasons.some((r) => r.id === 'call_active' || /phone call/.test(r.plain)), 'on-a-call signal counted (opt-in on)');
  eq(ss.state.call.phase, 'post');
  ss.act('roseRelease');
  eq(activeCase(ss.state).status, 'held'); ok(activeCase(ss.state).flags.includes('holder_release_attempt'));
  ok(ss.state.rose.notice && /bank/i.test(ss.state.rose.notice));
  ok(needsMaya(ss.state));
  ss.act('view', 'maya'); ss.act('mayaOpen'); eq(ss.state.maya.screen, 'code');
  ss.act('mayaCode', '000000'); ok(ss.state.maya.codeError); eq(activeCase(ss.state).contact.authed, false);
  ss.act('mayaCode', rules.demoMfaCode); eq(ss.state.maya.screen, 'check');
  ss.act('mayaAnswer', 'no'); eq(activeCase(ss.state).status, 'held', 'cannot answer before calling Rose');
  ss.act('mayaCall'); ss.act('mayaCallDone');
  eq(ss.state.call.status, 'ended'); eq(ss.state.call.endedBy, 'maya');
  ss.act('mayaAnswer', 'no');
  const done = activeCase(ss.state);
  eq(done.status, 'cancelled'); ok(done.flags.includes('fraud_team'));
  eq(balanceOf(ss.state), START_BALANCE, 'money never left');
  ok(/stayed with Rose/.test(coachFor(ss.state).text));
});

test('Real call story: no fake ring or script; a real call turns on only the yes/no signal', () => {
  const ss = createSession(PDATA);
  ss.act('startStory', 'realcall');
  eq(ss.state.call.status, 'none', 'no fake ringing'); ok(ss.state.call.real);
  ok(/teammate/.test(coachFor(ss.state).text));
  ss.act('realCall', 'true'); eq(ss.state.call.status, 'active'); eq(ss.state.call.open, false, 'no fake call screen');
  ss.tick(LINE_MS * 3); eq(ss.state.call.line, 0, 'no scripted lines on a real call'); ok(ss.state.call.elapsed >= LINE_MS * 3);
  const c = payNew(ss, 'Norvale Account Services', 9500, 'wire');
  eq(c.status, 'held'); ok(c.risk.reasons.some((r) => r.id === 'call_active' || /phone call/.test(r.plain)), 'call signal counted');
  ss.act('roseRelease'); ok(activeCase(ss.state).flags.includes('holder_release_attempt'), 'Rose still cannot send it alone');
  ss.act('realCall', 'false'); eq(ss.state.call.status, 'ended');
  const other = createSession(PDATA); other.act('startStory', 'free'); other.act('realCall', 'true');
  eq(other.state.call.status, 'none', 'call marks only count in the real call story');
});

test('Live system diagram follows the case: Scamdog scores, the bank holds, Maya is an input, the bank decides', () => {
  const ss = createSession(PDATA);
  ss.act('startStory', 'scamcall');
  let f = flowSteps(ss.state);
  eq(f.map((x) => x.key).join(','), 'rose,scamdog,bankrules,maya,decision');
  eq(f[0].state, 'now'); eq(f[1].state, 'idle'); ok(/Never moves money/.test(f[1].detail));
  ss.act('acceptCall'); ss.act('minimizeCall');
  payNew(ss, 'Norvale Account Services', 9500, 'wire');
  f = flowSteps(ss.state);
  ok(/\/100 · HIGH/.test(f[1].detail) && /on a call/.test(f[1].detail), 'score and short reasons'); ok(f[1].sim, 'score labeled simulated');
  eq(f[2].state, 'now'); ok(/can't release it alone/.test(f[2].detail));
  eq(f[3].state, 'now'); eq(f[4].state, 'idle');
  ss.act('roseRelease'); ok(/blocked/.test(flowSteps(ss.state)[2].detail));
  ss.act('mayaOpen'); ss.act('mayaCode', rules.demoMfaCode); ss.act('mayaCall'); ss.act('mayaCallDone'); ss.act('mayaAnswer', 'no');
  f = flowSteps(ss.state);
  ok(/input, not an override/.test(f[3].detail)); eq(f[3].state, 'flag'); eq(f[1].state, 'flag', 'Scamdog raises a flag; it never stops a payment'); eq(f[4].state, 'stop'); ok(/fraud team/.test(f[4].detail));
  const small = createSession(PDATA); small.act('startStory', 'free');
  small.act('startSend'); small.act('pickPayee', 'fernvale-power'); small.act('setAmount', '84'); small.act('send');
  f = flowSteps(small.state); eq(f[2].state, 'done'); eq(f[3].state, 'idle', 'Maya not asked on low risk'); eq(f[4].detail, 'Sent');
});

test('Contractor story: real $12,000 payment is paused, Maya says Yes, officer approves, money moves', () => {
  const ss = createSession(PDATA);
  ss.act('startStory', 'contractor');
  const c = payNew(ss, 'Thistlewood Home Repair', 12000, 'wire');
  eq(c.status, 'held');
  ok(!c.risk.reasons.some((r) => /phone call/.test(r.plain)), 'no call in this story');
  ss.act('view', 'maya'); ss.act('mayaOpen'); ss.act('mayaCode', rules.demoMfaCode); ss.act('mayaCall'); ss.act('mayaCallDone'); ss.act('mayaAnswer', 'yes');
  eq(activeCase(ss.state).status, 'ready_for_review', '$5,000+ needs an officer');
  ss.tick(30_000);
  ss.act('view', 'bank'); ss.act('officer', 'OFFICER_APPROVE');
  const done = activeCase(ss.state);
  eq(done.status, 'released'); ok(done.resolvedAt > done.createdAt);
  eq(balanceOf(ss.state), Math.round((START_BALANCE - 12000) * 100) / 100);
});

test('Free play: small bill to a saved payee goes straight through; $600 to someone new gets one question', () => {
  const ss = createSession(PDATA);
  ss.act('startStory', 'free');
  ss.act('startSend'); ss.act('pickPayee', 'fernvale-power'); ss.act('setAmount', '84'); eq(ss.state.rose.screen, 'review', 'saved biller keeps its method'); ss.act('send');
  eq(activeCase(ss.state).status, 'sent');
  const c = payNew(ss, 'Jordan Ellis', 600, 'p2p');
  eq(c.status, 'quick_check');
  ss.act('quickCheck', 'no_one');
  eq(activeCase(ss.state).status, 'sent');
  eq(balanceOf(ss.state), Math.round((START_BALANCE - 684) * 100) / 100);
});

test('Phone demo guards: bad amounts are refused, the call signal is opt-in, and a paused payment blocks a new one', () => {
  const ss = createSession(PDATA);
  ss.act('startStory', 'free');
  ss.act('startSend'); ss.act('newPayee', 'A'); ok(ss.state.rose.error, 'name too short');
  ss.act('newPayee', 'Gray Finch Gift Cards'); ss.act('setAmount', '0'); ok(ss.state.rose.error);
  ss.act('setAmount', '999999'); ok(/more than/.test(ss.state.rose.error));
  const off = createSession(PDATA);
  off.act('setOptIn', false); off.act('startStory', 'scamcall'); off.act('acceptCall'); off.act('minimizeCall');
  eq(off.state.optIn, false, 'opt-out survives starting a story');
  const c = payNew(off, 'Norvale Account Services', 9500, 'wire');
  ok(!c.risk.reasons.some((r) => /phone call/.test(r.plain)), 'no call signal without opt-in');
  eq(c.status, 'held', 'still high risk on the other signals');
  off.act('startSend'); eq(off.state.rose.screen, 'result'); ok(off.state.rose.notice);
});

finish();
