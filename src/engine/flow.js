// Payment case state machine (SIMULATED). Pure: applyEvent(case, event, rules) -> { case, ok, message }.
// Authority split:
//   Scamdog            -> scores and explains (never moves money)
//   Bank rules engine  -> holds, releases, cancels
//   Trusted contact    -> gives an INPUT to bank rules, never an override

export const TERMINAL = new Set(['sent', 'released', 'cancelled']);

const HOUR = 3_600_000;

/**
 * policy: { stateId, stateName, holdHours, notify:[{atHours, text}] } from stateRules.json (illustrative)
 * verifier: { id, name } the trusted contact allowed to verify (never a contact in the waiting period)
 * truth: 'legit' | 'scam' (scripted ground truth, known only because this is a simulation)
 */
export function createCase({ id, scenarioId, runId = 0, payment, risk, now, policy, verifier = { id: 'maya', name: 'Maya' }, truth = null }) {
  return {
    id,
    scenarioId,
    runId,
    truth,
    payment,
    risk,
    policy,
    verifier,
    level: risk.level,
    status: 'new',
    createdAt: now,
    holdMs: policy.holdHours * HOUR,
    noticesSent: 0,
    holdEndsAt: null,
    contact: { notifiedAt: null, authed: false, called: false, answer: null, answeredAt: null },
    quickCheck: null,
    flags: [],
    log: [],
    outcome: null,
    resolvedAt: null,
  };
}

const log = (c, t, actor, text, kind = 'info') => ({ ...c, log: [...c.log, { t, actor, text, kind }] });
const flag = (c, f) => (c.flags.includes(f) ? c : { ...c, flags: [...c.flags, f] });
const ok = (c, message = '') => ({ case: c, ok: true, message });
const no = (c, message) => ({ case: c, ok: false, message });
const resolve = (c, t, status, outcome) => ({ ...c, status, outcome, resolvedAt: t });
const money = (n) => '$' + n.toLocaleString('en-US');

function hold(c, t) {
  let n = { ...c, status: 'held', level: 'high', holdEndsAt: t + c.holdMs, contact: { ...c.contact, notifiedAt: t } };
  n = log(n, t, 'Bank rules engine', `Payment paused. The money has not left the account. Time limit: ${c.policy.holdHours}h (${c.policy.stateName}, illustrative).`, 'hold');
  n = log(n, t, 'Scamdog', `${c.verifier.name} (trusted contact) asked to verify, inside the bank app.`, 'info');
  return sendDueNotices(n, t);
}

const OPEN = new Set(['held', 'ready_for_review']);

function sendDueNotices(c, now) {
  let n = c;
  const due = c.policy.notify.filter((x) => c.holdEndsAt - c.holdMs + x.atHours * HOUR <= now);
  for (let i = c.noticesSent; i < due.length; i++) {
    n = log(n, c.holdEndsAt - c.holdMs + due[i].atHours * HOUR, 'Bank rules engine', `Notice (${c.policy.stateName}): ${due[i].text}.`, 'notify');
  }
  return { ...n, noticesSent: Math.max(c.noticesSent, due.length) };
}

/**
 * Move a case forward in time: send scheduled notices, and apply the bank's expiry setting at the time limit.
 * expiry: 'hold_for_bank' | 'release_escalate' (bank-configured, needs legal review). Never a silent release.
 */
export function advanceTime(c, now, expiry) {
  if (!OPEN.has(c.status) || c.holdEndsAt == null) return c;
  let n = sendDueNotices(c, now);
  if (now < c.holdEndsAt || n.flags.includes('expired')) return n;
  const t = c.holdEndsAt;
  n = flag(n, 'expired');
  n = log(n, t, 'Bank rules engine', `Time limit reached (${c.policy.holdHours}h, ${c.policy.stateName}). Rule H-6 applies.`, 'hold');
  if (expiry === 'release_escalate') {
    n = flag(n, 'fraud_team');
    n = log(n, t, 'Bank rules engine', 'Bank setting: release and escalate. Payment released. Fraud team escalated. Customer and trusted contact notified.', 'release');
    return resolve(n, t, 'released', 'released_on_expiry');
  }
  n = flag(n, 'expired_pending_bank');
  n = log(n, t, 'Bank rules engine', 'Bank setting: keep paused. Payment stays unreleased until the bank checks with the customer directly. Customer and trusted contact notified.', 'hold');
  return n;
}

export function applyEvent(c, ev, rules) {
  const t = ev.t;
  if (TERMINAL.has(c.status)) return no(c, `This payment is already ${c.status}.`);

  switch (ev.type) {
    case 'SUBMIT': {
      if (c.status !== 'new') return no(c, 'Already submitted.');
      const r = c.risk;
      let n = log(c, t, 'Rose', `Asked to send ${money(c.payment.amount)} to ${c.payment.payeeName}.`);
      n = log(n, t, 'Scamdog', `Risk score ${r.score} → ${r.level.toUpperCase()}. ${r.reasons.length} red flag(s).`, 'score');
      if (r.level === 'low') {
        n = log(n, t, 'Bank rules engine', 'Low risk. Payment sent normally.', 'release');
        return ok(resolve(n, t, 'sent', 'sent'));
      }
      if (r.level === 'medium') {
        n = log(n, t, 'Bank rules engine', 'Medium risk. Asking the customer one quick question first.');
        return ok({ ...n, status: 'quick_check' });
      }
      return ok(hold(n, t));
    }

    case 'QUICK_CHECK': {
      if (c.status !== 'quick_check') return no(c, 'No quick check is open.');
      const answer = ev.answer;
      let n = { ...c, quickCheck: answer };
      if (answer === 'no_one') {
        n = log(n, t, 'Rose', 'Quick check: "No one asked me. This is my own idea."');
        n = log(n, t, 'Bank rules engine', 'Quick check passed. Payment sent.', 'release');
        return ok(resolve(n, t, 'sent', 'sent_after_quick_check'));
      }
      const said = answer === 'someone' ? 'Someone asked me to send it.' : "I'm not sure.";
      n = log(n, t, 'Rose', `Quick check: "${said}"`);
      n = {
        ...n,
        risk: {
          ...n.risk,
          reasons: [
            ...n.risk.reasons,
            { id: 'quick_check', points: 0, plain: answer === 'someone' ? 'You said someone asked you to send it.' : "You weren't sure who asked for it.", detail: `Quick-check answer: ${answer}. Escalated to HIGH by bank rule.` },
          ],
        },
      };
      return ok(hold(n, t));
    }

    case 'HOLDER_CANCEL': {
      if (!['quick_check', 'held', 'ready_for_review'].includes(c.status)) return no(c, 'Nothing to cancel.');
      let n = log(c, t, 'Rose', 'Cancelled the payment.');
      n = log(n, t, 'Bank rules engine', 'Payment cancelled. The money stayed in the account.', 'cancel');
      return ok(resolve(n, t, 'cancelled', 'cancelled_by_holder'));
    }

    case 'HOLDER_RELEASE': {
      // H-1: account holder alone can never release a HIGH-risk hold.
      if (c.level === 'high') {
        let n = flag(c, 'holder_release_attempt');
        n = log(n, t, 'Rose', 'Tried to send the paused payment without a check.');
        n = log(n, t, 'Bank rules engine', 'Blocked by rule H-1: the account holder alone cannot release a high-risk hold.', 'blocked');
        return no(n, 'Only your bank can send a paused payment, after your trusted contact checks.');
      }
      return no(c, 'Nothing to release.');
    }

    case 'CONTACT_AUTH': {
      if (c.status !== 'held') return no(c, 'No check needed.');
      if (ev.contactId && ev.contactId !== c.verifier.id)
        return no(flag(c, 'wrong_contact_attempt'), 'Rule H-7: only the verified trusted contact can check this payment.');
      let n = { ...c, contact: { ...c.contact, authed: true } };
      return ok(log(n, t, c.verifier.name, 'Signed in to the bank app (MFA passed).'));
    }

    case 'CONTACT_CALLED': {
      if (c.status !== 'held') return no(c, 'No check needed.');
      if (!c.contact.authed) return no(c, 'Sign in first.');
      const called = ev.value !== false;
      let n = { ...c, contact: { ...c.contact, called } };
      return ok(called ? log(n, t, c.verifier.name, "Confirmed they called Rose on Rose's saved number.") : n);
    }

    case 'CONTACT_ANSWER': {
      if (c.status !== 'held') return no(c, 'No check needed.');
      if (!c.contact.authed) return no(flag(c, 'unauthenticated_answer'), 'Rule H-2: the trusted contact must sign in first.');
      const answer = ev.answer;
      if ((answer === 'yes' || answer === 'no') && !c.contact.called)
        return no(c, 'Rule H-2: call Rose on her saved number first.');
      let n = { ...c, contact: { ...c.contact, answer, answeredAt: t } };

      if (answer === 'yes') {
        n = log(n, t, c.verifier.name, 'Answered: "Yes, this payment is real."');
        if (c.payment.amount >= rules.officerReviewAtOrAbove) {
          n = log(n, t, 'Bank rules engine', `Rule H-3: verified by trusted contact. ${money(c.payment.amount)} is ${money(rules.officerReviewAtOrAbove)} or more, so a fraud officer must approve.`, 'review');
          return ok({ ...n, status: 'ready_for_review' });
        }
        n = log(n, t, 'Bank rules engine', 'Rule H-3: verified by trusted contact. Payment released.', 'release');
        return ok(resolve(n, t, 'released', 'released_after_verification'));
      }
      if (answer === 'no') {
        n = log(n, t, c.verifier.name, 'Answered: "No, this looks like a scam."');
        n = flag(n, 'fraud_team');
        n = log(n, t, 'Bank rules engine', 'Rule H-4: payment cancelled and flagged to the fraud team.', 'cancel');
        return ok(resolve(n, t, 'cancelled', 'cancelled_scam_suspected'));
      }
      if (answer === 'unreachable') {
        n = log(n, t, c.verifier.name, 'Could not reach Rose.');
        n = flag(n, 'bank_direct_verification');
        n = log(n, t, 'Bank rules engine', 'Rule H-5: hold stays. The bank will check with Rose directly.', 'hold');
        return ok(n);
      }
      return no(c, 'Unknown answer.');
    }

    case 'OFFICER_APPROVE': {
      const directOk = c.status === 'held' && (c.flags.includes('bank_direct_verification') || c.flags.includes('expired_pending_bank'));
      if (c.status !== 'ready_for_review' && !directOk)
        return no(c, 'Not eligible: bank rules are not met yet.');
      let n = log(c, t, 'Fraud officer', directOk ? 'Verified directly with Rose and approved release.' : 'Reviewed and approved release.');
      n = log(n, t, 'Bank rules engine', 'Payment released.', 'release');
      return ok(resolve(n, t, 'released', 'released_after_verification'));
    }

    case 'OFFICER_CANCEL': {
      if (!['held', 'ready_for_review', 'quick_check'].includes(c.status)) return no(c, 'Nothing to cancel.');
      let n = flag(c, 'fraud_team');
      n = log(n, t, 'Fraud officer', 'Cancelled the payment and opened a fraud case.');
      n = log(n, t, 'Bank rules engine', 'Payment cancelled. The money stayed in the account.', 'cancel');
      return ok(resolve(n, t, 'cancelled', 'cancelled_by_bank'));
    }

    default:
      return no(c, `Unknown event ${ev.type}`);
  }
}
