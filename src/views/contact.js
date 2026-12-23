// View 2: Maya, the trusted contact, inside the bank's authenticated app.
import { esc, money, clockTime } from '../ui/format.js';
import { dog } from '../ui/mascot.js';
import { contactCase, pendingContacts } from '../store.js';
import { phoneFrame } from './customer.js';

export function renderMaya(s) {
  const tc = s.data.customer.trustedContact;
  return phoneFrame({
    id: 'maya',
    heading: 'Trusted-contact view',
    sub: `${esc(tc.name)} · Rose's ${esc(tc.relation)} · fictional`,
    bank: s.data.bankRules.bankName,
    body: contactAlerts(s) + body(s, contactCase(s)),
  });
}

function contactAlerts(s) {
  return pendingContacts(s).map((ct) => `
    <div class="alert-card" role="alert">
      <p class="push-from">${esc(s.data.bankRules.bankName)} · account change</p>
      <p><strong>${esc(s.data.customer.name)} added a new trusted contact: ${esc(ct.name)}</strong> (${esc(ct.relation)}).</p>
      <p class="quiet">${esc(ct.name)} can't verify payments until ${clockTime(ct.activeAt)}. You still check any paused payment.</p>
      <div class="stack">
        <button id="maya-report-${ct.id}" class="btn btn-stop btn-block" data-action="mayaReport" data-arg="${ct.id}">This doesn't look right. Report it</button>
        <button id="maya-ack-${ct.id}" class="btn btn-ghost btn-block" data-action="mayaAck" data-arg="${ct.id}">Rose told me about this. It's fine</button>
      </div>
    </div>`).join('');
}

function body(s, c) {
  const cust = s.data.customer;
  const tc = cust.trustedContact;

  if (!c) {
    return `
      <p class="greet">Hi ${esc(tc.name)}</p>
      <div class="empty">
        ${dog({ size: 80 })}
        <p>No checks needed right now.</p>
        <p class="quiet">If ${esc(cust.name)}'s bank pauses a risky payment, you'll get a notice here, inside your bank app.</p>
      </div>`;
  }

  const p = c.payment;

  if (!c.contact.authed) {
    if (s.ui.maya.screen !== 'mfa') {
      return `
        <div class="push" role="status">
          <p class="push-from">${esc(s.data.bankRules.bankName)} · now</p>
          <p><strong>${esc(cust.name)}'s payment needs your help.</strong> Open your bank app to check it.</p>
        </div>
        <p class="quiet">This notice comes inside the bank's own app. It never asks you to tap a link in a text. Scammers send fake links.</p>
        <button id="maya-open" class="btn btn-primary btn-block" data-action="mayaOpen">Open bank app</button>`;
    }
    const code = s.data.bankRules.demoMfaCode;
    return `
      <h3 class="screen-title">Sign in to check</h3>
      <p>Step 2 of 2: enter the 6-digit code we sent to your phone.</p>
      <form id="maya-mfa" data-action="mayaCode" class="mfa" novalidate>
        <label for="maya-code">Security code</label>
        <input id="maya-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}"
          aria-describedby="maya-code-help${s.ui.maya.codeError ? ' maya-code-err' : ''}" ${s.ui.maya.codeError ? 'aria-invalid="true"' : ''}>
        <p id="maya-code-help" class="quiet">Demo code: <strong>${code}</strong> (simulated MFA)</p>
        ${s.ui.maya.codeError ? '<p id="maya-code-err" class="error">That code didn\'t match. Try again.</p>' : ''}
        <button id="maya-fill" type="button" class="btn btn-ghost btn-block" data-action="fillCode">Fill demo code</button>
        <button id="maya-verify" type="submit" class="btn btn-primary btn-block">Verify</button>
      </form>`;
  }

  const reasons = c.risk.reasons.map((r) => `<li>${esc(r.plain)}</li>`).join('');

  if (c.status === 'held' && !c.contact.answer) {
    const locked = !c.contact.called;
    return `
      <h3 class="screen-title">Is this payment real?</h3>
      <dl class="pay-form compact">
        <div><dt>From</dt><dd>${esc(cust.name)} · ${esc(cust.accountLabel)}</dd></div>
        <div><dt>To</dt><dd>${esc(p.payeeName)}</dd></div>
        <div><dt>Amount</dt><dd class="amount">${money(p.amount)}</dd></div>
        <div><dt>How</dt><dd>${esc(s.data.riskConfig.typeLabels[p.type])}</dd></div>
      </dl>
      <div class="card"><h4>Red flags Scamdog found</h4><ul class="flags">${reasons}</ul></div>
      <p class="timer">Pause ends in <strong data-countdown="${c.holdEndsAt}"></strong> <span class="muted">(simulated)</span></p>

      <div class="card step">
        <h4>Step 1 (required)</h4>
        <label class="check">
          <input type="checkbox" id="maya-called" data-action="mayaCalled" ${c.contact.called ? 'checked' : ''}>
          <span>I called ${esc(cust.name)} on her saved number, <strong>${esc(cust.savedPhone)}</strong></span>
        </label>
        <p class="quiet">Use this saved number only, not a number from a text, an email, or the caller.</p>
      </div>

      <div class="card step">
        <h4>Step 2</h4>
        <div class="stack">
          <button id="maya-yes" class="btn btn-primary btn-block" data-action="mayaAnswer" data-arg="yes" ${locked ? 'disabled aria-describedby="maya-lock"' : ''}>Yes, ${esc(cust.name)} means to send this</button>
          <button id="maya-no" class="btn btn-stop btn-block" data-action="mayaAnswer" data-arg="no" ${locked ? 'disabled aria-describedby="maya-lock"' : ''}>No, this looks like a scam</button>
        </div>
        ${locked ? '<p id="maya-lock" class="quiet">Yes and No unlock after Step 1.</p>' : ''}
        <button id="maya-unreach" class="btn btn-ghost btn-block" data-action="mayaAnswer" data-arg="unreachable">I couldn't reach ${esc(cust.name)}</button>
      </div>
      <p class="quiet">Your answer goes to the bank's rules. <strong>The bank makes the final decision.</strong></p>`;
  }

  const expired = c.flags.includes('expired');
  const done = {
    held: expired
      ? ['Time limit reached', `The bank is keeping the payment paused until it checks with ${cust.name} directly.`]
      : ['The bank will check directly', `You couldn't reach ${cust.name}. The payment stays paused while the bank calls her on her saved number.`],
    ready_for_review: ['Thanks. Sent to the bank', `You confirmed the payment is real. Because it is ${money(s.data.bankRules.officerReviewAtOrAbove)} or more, a bank fraud officer will review it.`],
    released: c.outcome === 'released_on_expiry'
      ? ['Released at the time limit', 'The bank\'s setting released it when time ran out, and its fraud team is following up.']
      : ['Payment released by the bank', 'Your answer met the bank\'s release rules.'],
    cancelled: c.outcome === 'cancelled_by_holder'
      ? [`${cust.name} cancelled the payment`, 'No action needed.']
      : ['Payment cancelled', `The bank stopped it and flagged it to its fraud team. Check in on ${cust.name}: scams are upsetting, and it's never her fault.`],
    sent: ['No action needed', ''],
  }[c.status] ?? ['Done', ''];

  return `
    <div class="result">
      ${dog({ size: 80 })}
      <h3 class="screen-title">${esc(done[0])}</h3>
      <p>${esc(done[1])}</p>
      <p class="pay-line">${money(p.amount)} to ${esc(p.payeeName)}</p>
    </div>`;
}
