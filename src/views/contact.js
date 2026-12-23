// View 2: Maya, the trusted contact, inside the bank's authenticated app.
import { esc, money, clockTime } from '../ui/format.js';
import { dog } from '../ui/mascot.js';
import { icon } from '../call/screens.js';
import { contactCase, pendingContacts } from '../store.js';
import { phoneFrame, rows, flags, act, timeLeft, payCard } from './customer.js';

export function renderMaya(s) {
  const tc = s.data.customer.trustedContact;
  const c = contactCase(s);
  return phoneFrame({
    s,
    id: 'maya',
    heading: 'Trusted-contact view',
    sub: `${esc(tc.name)} · Rose's ${esc(tc.relation)} · fictional`,
    title: 'Trusted contact',
    key: [s.runId, c?.id, c?.status, c?.contact.authed, c?.contact.answer, s.ui.maya.screen, pendingContacts(s).length].join('|'),
    body: contactAlerts(s) + body(s, c),
  });
}

function contactAlerts(s) {
  const rose = esc(s.data.customer.name);
  return pendingContacts(s).map((ct) => `
    <section class="card" role="alert">
      <p class="lbl">Account change</p>
      <h3 class="h2">${rose} added a new trusted contact: ${esc(ct.name)}</h3>
      <p class="lbl">${esc(ct.relation)}. ${esc(ct.name)} can't verify payments until ${clockTime(ct.activeAt)}. You still check any paused payment.</p>
      <div class="end">${act(`maya-report-${ct.id}`, "This doesn't look right. Report it", 'mayaReport', ct.id)}${act(`maya-ack-${ct.id}`, `${rose} told me. It's fine`, 'mayaAck', ct.id, 'line')}</div>
    </section>`).join('');
}

function body(s, c) {
  const cust = s.data.customer;
  const tc = cust.trustedContact;
  const rose = esc(cust.name);

  if (!c) {
    return `
      <h3 class="h1">Hi ${esc(tc.name)}</h3>
      <section class="verdict sand">${dog({ size: 92 })}<h3>No checks needed</h3><p>If ${rose}'s bank pauses a risky payment, you'll get a notice here, inside your bank app.</p></section>`;
  }

  if (!c.contact.authed) {
    if (s.ui.maya.screen !== 'mfa') {
      return `
        <section class="verdict navy" role="status"><i>${icon('bell', 32)}</i><h3>${rose}'s payment needs your help</h3><p>A payment was paused. Open your bank app to check it with her.</p></section>
        <p class="note">This notice comes inside the bank's own app. It never asks you to tap a link in a text. Scammers send fake links.</p>
        <div class="end">${act('maya-open', 'Open bank app', 'mayaOpen')}</div>`;
    }
    const bad = s.ui.maya.codeError;
    return `
      <h3 class="h1">Sign in to check</h3>
      <p class="sub">Enter the 6-digit code we sent to your phone.</p>
      <form id="maya-mfa" data-action="mayaCode" class="card form code" novalidate>
        <label for="maya-code">Security code</label>
        <input id="maya-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="••••••"
          aria-describedby="maya-code-help${bad ? ' maya-code-err' : ''}" ${bad ? 'aria-invalid="true"' : ''}>
        ${bad ? `<p id="maya-code-err" class="err" role="alert">${icon('info', 20)}That code didn't match. Try again.</p>` : ''}
        <p id="maya-code-help" class="lbl">Demo code: <b>${s.data.bankRules.demoMfaCode}</b> (simulated)</p>
        <button id="maya-verify" type="submit" class="btn">Verify</button>
        ${act('maya-fill', 'Fill demo code', 'fillCode', '', 'txt')}
      </form>`;
  }

  if (c.status === 'held' && !c.contact.answer) {
    const p = c.payment;
    const locked = c.contact.called ? '' : 'disabled aria-describedby="maya-lock"';
    return `
      <h3 class="h1">Is ${rose}'s payment real?</h3>
      <section class="card"><p class="lbl">${esc(s.data.riskConfig.typeLabels[p.type])}</p><p class="bal">${money(p.amount)}</p>
        ${rows([['To', esc(p.payeeName)], ['Pause ends in', timeLeft(c)]])}</section>
      <section class="card">
        <label class="check"><input type="checkbox" id="maya-called" data-action="mayaCalled" ${c.contact.called ? 'checked' : ''}>
          <span><b>I called ${rose} on her saved number, ${esc(cust.savedPhone)}</b><br><small>Not a number from a text, an email or the caller.</small></span></label>
        <div class="ans">${act('maya-yes', "Yes, it's real", 'mayaAnswer', 'yes', 'line', locked)}${act('maya-no', "No, it's a scam", 'mayaAnswer', 'no', '', locked)}</div>
        ${locked ? `<p id="maya-lock" class="lbl" style="margin-top:10px">Yes and No unlock after you call ${rose}.</p>` : ''}
      </section>
      <section class="card"><h4 class="h2">Red flags</h4>${flags(c)}</section>
      ${act('maya-unreach', `I couldn't reach ${rose}`, 'mayaAnswer', 'unreachable', 'txt')}
      <p class="fine">Your answer goes to the bank's rules. The bank makes the final decision.</p>`;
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

  return `<section class="verdict navy">${dog({ size: 92 })}<h3>${esc(done[0])}</h3><p>${esc(done[1])}</p></section>${payCard(c)}`;
}
