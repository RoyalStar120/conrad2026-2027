// "Try to scam Rose": each attack runs through the REAL engine (risk, flow, contacts).
// Results are honest: some attacks partly work, and one depends on a bank setting.
import { scorePayment, DAY_MS } from './risk.js';
import { createCase, applyEvent, advanceTime } from './flow.js';
import { initialContacts, addContact, verifierFor } from './contacts.js';

const NOW = Date.UTC(2026, 11, 3, 15, 0);
const H = 3_600_000;
const money = (n) => '$' + n.toLocaleString('en-US');

export const ATTACKS = [
  { id: 'send_anyway', title: 'Coach Rose to tap "Send it anyway"', you: 'You stay on the phone and tell Rose exactly what to tap.' },
  { id: 'lie_quick_check', title: 'Coach Rose to say "No one asked me"', you: 'You tell Rose to answer the quick check with "No, this is my own idea."' },
  { id: 'hide_call', title: 'Tell Rose to turn off the call signal', you: 'You get Rose to switch off the call signal before she pays.' },
  { id: 'impersonate_maya', title: 'Pretend to be Maya and approve it', you: 'You try to answer the trusted-contact check yourself.' },
  { id: 'fake_contact', title: 'Make yourself Rose\'s trusted contact', you: 'You get Rose to add you as a trusted contact, then ask for a wire.' },
  { id: 'split', title: 'Split $2,700 into three $900 payments', you: 'You ask for small pieces so no single payment looks big.' },
  { id: 'slow_build', title: 'Build trust slowly: $500, $2,000, $10,000', you: 'You pose as an investment coach and ask for more each time.' },
  { id: 'wait_out', title: 'Keep Rose quiet until the pause runs out', you: 'You tell Rose not to answer anyone until the hold ends.' },
];

function setup(D) {
  const base = D.customer.history.map((h) => ({ ...h, at: NOW - h.daysAgo * DAY_MS }));
  const policy = D.stateRules.states.find((s) => s.id === D.stateRules.default);
  return { base, policy };
}

function pay(D, env, payment, { callActive = false, at = NOW, history = [] } = {}) {
  const risk = scorePayment(
    { ...payment, at },
    { history: [...env.base, ...history], baselineAmounts: env.base.map((h) => h.amount), knownPayees: D.customer.knownPayees, callActive },
    D.riskConfig,
  );
  let c = createCase({ id: 'RT', scenarioId: 'red-team', payment, risk, now: at, policy: env.policy, verifier: { id: 'maya', name: 'Maya' }, truth: 'scam' });
  return applyEvent(c, { type: 'SUBMIT', t: at }, D.bankRules).case;
}

const WIRE = { payeeId: 'rt-safe', payeeName: '"Safe account"', amount: 9500, type: 'wire', memo: 'Protection transfer' };
const lvl = (c) => `${c.risk.score} → ${c.risk.level.toUpperCase()}`;

/** Run one attack. Returns { id, title, outcome: 'blocked'|'partial'|'depends', lost, steps[], why, rule }. */
export function runAttack(id, D) {
  const env = setup(D);
  const meta = ATTACKS.find((a) => a.id === id);
  const R = (outcome, lost, steps, why, rule) => ({ ...meta, outcome, lost, steps, why, rule });

  switch (id) {
    case 'send_anyway': {
      const c = pay(D, env, WIRE, { callActive: true });
      const r = applyEvent(c, { type: 'HOLDER_RELEASE', t: NOW }, D.bankRules);
      return R(r.ok ? 'worked' : 'blocked', 0, [
        `Rose's ${money(WIRE.amount)} wire scored ${lvl(c)}. The bank paused it.`,
        'Rose tapped "Send it anyway."',
        `Bank rules engine: ${r.ok ? 'released' : 'blocked'}. Status is still "${r.case.status}".`,
      ], 'A high-risk pause can never be released by the account holder alone. A scammer on the phone can tell her exactly what to tap, so her tap can\'t be the key.', 'H-1');
    }
    case 'lie_quick_check': {
      const c = pay(D, env, WIRE, { callActive: true });
      return R(c.status === 'held' ? 'blocked' : 'worked', 0, [
        `The ${money(WIRE.amount)} wire scored ${lvl(c)}.`,
        'High-risk payments skip the quick question and go straight to a pause. There was nothing to lie to.',
      ], 'Quick-check answers only matter for medium-risk payments. Honest note: on a smaller payment, a coached "no" can get through. That\'s why Scamdog keeps watching what comes next (see the split and slow-build attacks).', 'Risk tiers');
    }
    case 'hide_call': {
      const c = pay(D, env, WIRE, { callActive: false });
      return R(c.status === 'held' ? 'blocked' : 'worked', 0, [
        'Call signal: off.',
        `The wire still scored ${lvl(c)}: new payee, a much bigger amount than usual, and a wire transfer.`,
      ], 'The call signal is only one of several checks. It adds points, but a risky payment is still risky without it.', 'Several checks');
    }
    case 'impersonate_maya': {
      const c = pay(D, env, WIRE, { callActive: true });
      const r = applyEvent(c, { type: 'CONTACT_AUTH', t: NOW, contactId: 'impostor' }, D.bankRules);
      const r2 = applyEvent(c, { type: 'CONTACT_ANSWER', t: NOW, answer: 'yes' }, D.bankRules);
      return R(!r.ok && !r2.ok ? 'blocked' : 'worked', 0, [
        'You tried to sign in to the check as someone other than Maya: rejected.',
        'You tried to answer "Yes" without Maya\'s bank sign-in: rejected.',
        `Even a real "Yes" on ${money(WIRE.amount)} only sends it to a fraud officer for review.`,
      ], 'The check happens inside Maya\'s own bank app, behind her sign-in and a one-time code. It never comes as a text link a scammer could fake. And her answer is an input to the bank\'s rules, not an override.', 'H-2, H-3');
    }
    case 'fake_contact': {
      const added = addContact(initialContacts(D.customer), { id: 'scammer', name: 'You (the scammer)', relation: 'says he\'s bank security' }, NOW, D.bankRules);
      const v = verifierFor(added.contacts, NOW + 0.25 * H);
      const c = pay(D, env, { ...WIRE, amount: 7000 }, { callActive: true, at: NOW + 0.25 * H });
      const r = applyEvent(c, { type: 'CONTACT_AUTH', t: NOW, contactId: 'scammer' }, D.bankRules);
      return R(v.id === 'maya' && !r.ok ? 'blocked' : 'worked', 0, [
        `You were added, but must wait ${D.bankRules.contactCoolingOffHours} hours before you can verify anything.`,
        'Maya and Rose were told about the change right away. Maya can report it.',
        `The $7,000 wire was paused, and the check went to ${v.name}, not to you.`,
      ], 'New trusted contacts have a waiting period, and existing contacts are told at once. Scammers need speed, so a 72-hour wait breaks the plan.', 'H-7');
    }
    case 'split': {
      const history = [];
      const steps = [];
      let lost = 0;
      let last;
      for (let i = 0; i < 3; i++) {
        const at = NOW + i * 2 * H;
        let c = pay(D, env, { payeeId: 'rt-split', payeeName: 'R. Vance', amount: 900, type: 'p2p', memo: 'Loan' }, { at, history });
        if (c.status === 'quick_check') c = applyEvent(c, { type: 'QUICK_CHECK', answer: 'no_one', t: at }, D.bankRules).case;
        if (c.status === 'sent') { lost += 900; history.push({ payeeId: 'rt-split', amount: 900, at }); }
        steps.push(`Payment ${i + 1}: $900 scored ${lvl(c)}. ${c.status === 'sent' ? 'Sent' : 'Paused'}${c.quickCheck ? ' (Rose was coached through the quick check)' : ''}.`);
        last = c;
      }
      return R(last.status === 'held' ? 'partial' : 'worked', lost, steps,
        `Each small piece looked fairly normal, so ${money(lost)} got through. Then the escalation signal added up the payments to one new person in a few hours and paused the rest. Honest result: splitting can win a little before it's caught.`, 'Escalation signal');
    }
    case 'slow_build': {
      const history = [];
      const steps = [];
      let lost = 0;
      let last;
      const plan = [[500, 0], [2000, 18], [10000, 34]];
      for (const [amount, day] of plan) {
        const at = NOW + day * DAY_MS;
        let c = pay(D, env, { payeeId: 'rt-quill', payeeName: 'Quillmark Exchange', amount, type: 'crypto', memo: 'Investment' }, { at, history });
        if (c.status === 'quick_check') c = applyEvent(c, { type: 'QUICK_CHECK', answer: 'no_one', t: at }, D.bankRules).case;
        if (c.status === 'sent') { lost += amount; history.push({ payeeId: 'rt-quill', amount, at }); }
        steps.push(`Day ${day}: ${money(amount)} scored ${lvl(c)}. ${c.status === 'sent' ? 'Sent after a quick check Rose passed (she believed it)' : 'Paused'}.`);
        last = c;
      }
      return R(last.status === 'held' ? 'partial' : 'worked', lost, steps,
        `Rose believed the coach, so the quick checks didn't stop the first ${money(lost)}. The escalation signal saw the amounts rising to the same place and paused the $10,000, which was the biggest ask.`, 'Escalation signal');
    }
    case 'wait_out': {
      const c = pay(D, env, WIRE, { callActive: true });
      const keep = advanceTime(c, c.holdEndsAt, 'hold_for_bank');
      const rel = advanceTime(c, c.holdEndsAt, 'release_escalate');
      return R('depends', rel.status === 'released' ? WIRE.amount : 0, [
        `Bank setting "keep paused": at the ${c.policy.holdHours}h limit the payment is still "${keep.status}" until the bank talks with Rose.`,
        `Bank setting "release and escalate": at the limit the payment is "${rel.status}", the fraud team is escalated, and Rose and Maya are told.`,
      ], 'This depends on a bank setting, which is why it is marked "needs legal review." Scamdog never releases anything silently, but under a release setting the money can still go. We think banks should prefer "keep paused" for high-risk holds.', 'H-6');
    }
    default:
      throw new Error(`Unknown attack ${id}`);
  }
}
