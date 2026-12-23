// View 1: Rose's bank app (fictional customer, 72). Large text, calm copy.
import { esc, money, duration, clockTime } from '../ui/format.js';
import { dog, pawShield } from '../ui/mascot.js';
import { activeCase, scenarioOf, stepOf, canContinue } from '../store.js';

export function phoneFrame({ id, heading, sub, callActive = false, body, bank }) {
  return `
  <h2 class="panel-title" id="h-${id}">${heading}</h2>
  <p class="panel-sub">${sub}</p>
  <div class="phone">
    <div class="phone-status" aria-hidden="true">
      <span>9:41</span>
      ${callActive ? '<span class="call-chip">On a phone call</span>' : '<span></span>'}
      <span>▮▮▮</span>
    </div>
    <div class="app-bar">
      <span class="bank-name">${esc(bank)} <small>(fictional)</small></span>
      <span class="protected">${pawShield(20)} Scamdog</span>
    </div>
    <div class="app-body">${body}</div>
  </div>`;
}

export function renderRose(s) {
  const c = activeCase(s);
  const sc = scenarioOf(s);
  return phoneFrame({
    id: 'rose',
    heading: 'Customer app',
    sub: 'Rose, 72 · fictional customer',
    callActive: s.callActive,
    bank: s.data.bankRules.bankName,
    body: body(s, c, sc),
  });
}

function body(s, c, sc) {
  const cust = s.data.customer;
  const notice = s.ui.rose.notice ? `<div class="notice" role="alert">${dog({ size: 40, label: 'Scamdog' })}<p>${esc(s.ui.rose.notice)}</p></div>` : '';

  if (!sc) {
    return `
      <p class="greet">Good morning, ${esc(cust.name)}</p>
      <div class="acct"><span>${esc(cust.accountLabel)}</span><span class="muted">Fictional account</span></div>
      <div class="empty">
        ${dog({ size: 88 })}
        <p>Pick a scenario in the demo panel above to start.</p>
      </div>`;
  }

  const step = stepOf(s);
  const total = sc.steps.length;
  const progress = total > 1 ? `<p class="progress">Step ${s.stepIndex + 1} of ${total}</p>` : '';
  const scammer = step.scammerSays
    ? `<div class="scammer" role="note"><p class="scammer-who">The caller says <span class="muted">(fictional scam script)</span></p><p>“${esc(step.scammerSays)}”</p></div>`
    : '';
  const cont = canContinue(s)
    ? `<button id="rose-next" class="btn btn-secondary btn-block" data-action="nextStep">Continue story${sc.steps[s.stepIndex + 1].intro ? `: ${esc(sc.steps[s.stepIndex + 1].intro)}` : ''} →</button>`
    : '';

  if (s.ui.rose.screen === 'contactAdded') {
    const added = s.contacts.find((x) => x.id === step.contact.id);
    return `
      <div class="pause">
        ${dog({ alert: true, size: 80 })}
        <h3 class="screen-title">New trusted contact: waiting period</h3>
        <p class="lead">${esc(step.contact.name)} can't help check payments until <strong>${clockTime(added.activeAt)}</strong>.</p>
        <div class="card"><h4>What we did</h4><ul class="flags">
          <li>We told ${esc(cust.trustedContact.name)} about this change.</li>
          <li>${esc(cust.trustedContact.name)} still checks any paused payment.</li>
        </ul></div>
        <p class="calm">If someone on the phone asked you to add this person, it may be a scam. You can call your bank using the number on the back of your card.</p>
        ${cont}
      </div>`;
  }

  if (s.ui.rose.screen === 'step' || !c) {
    if (step.kind === 'addContact') {
      const ct = step.contact;
      return `
        ${progress}
        <p class="story"><strong>Scenario ${esc(sc.id)}.</strong> ${esc(sc.story)}</p>
        ${scammer}
        <h3 class="screen-title">Add a trusted contact</h3>
        <dl class="pay-form">
          <div><dt>Name</dt><dd>${esc(ct.name)}</dd></div>
          <div><dt>Who</dt><dd>${esc(ct.relation)}</dd></div>
          <div><dt>Phone</dt><dd>${esc(ct.phone)}</dd></div>
        </dl>
        <button id="rose-addcontact" class="btn btn-primary btn-block" data-action="addContact">Add trusted contact</button>`;
    }
    const p = step.payment;
    const typeLabel = s.data.riskConfig.typeLabels[p.type];
    return `
      ${progress}
      ${s.stepIndex === 0 ? `<p class="story"><strong>Scenario ${esc(sc.id)}.</strong> ${esc(sc.story)}</p>` : `<p class="story"><strong>${esc(step.intro ?? 'Later.')}</strong></p>`}
      ${scammer}
      <h3 class="screen-title">Send money</h3>
      <dl class="pay-form">
        <div><dt>To</dt><dd>${esc(p.payeeName)}</dd></div>
        <div><dt>Amount</dt><dd class="amount">${money(p.amount)}</dd></div>
        <div><dt>How</dt><dd>${esc(typeLabel)}</dd></div>
        <div><dt>Note</dt><dd>${esc(p.memo)}</dd></div>
        <div><dt>From</dt><dd>${esc(cust.accountLabel)}</dd></div>
      </dl>
      <button id="rose-send" class="btn btn-primary btn-block" data-action="sendPayment">Send ${money(p.amount)}</button>`;
  }

  const p = c.payment;
  const reasons = c.risk.reasons.length
    ? `<ul class="flags">${c.risk.reasons.map((r) => `<li>${esc(r.plain)}</li>`).join('')}</ul>`
    : '';

  switch (c.status) {
    case 'sent':
      return `
        <div class="result ok">
          <div class="big-check" aria-hidden="true">✓</div>
          <h3 class="screen-title">Payment sent</h3>
          <p>${money(p.amount)} to ${esc(p.payeeName)}.</p>
          <p class="quiet">${pawShield(18)} ${c.outcome === 'sent_after_quick_check' ? 'Thanks for answering.' : 'Scamdog checked this. Nothing unusual.'}</p>
        </div>
        ${cont}`;

    case 'quick_check':
      return `
        <div class="pause">
          ${dog({ alert: true, size: 80 })}
          <h3 class="screen-title">Quick check</h3>
          <p class="lead">Did anyone you don't know ask you to send this money?</p>
          <details class="why"><summary>Why am I being asked?</summary>${reasons}</details>
          <div class="stack">
            <button id="rose-qc-no" class="btn btn-primary btn-block" data-action="roseEvent" data-arg="QUICK_CHECK:no_one">No, this is my own idea</button>
            <button id="rose-qc-yes" class="btn btn-secondary btn-block" data-action="roseEvent" data-arg="QUICK_CHECK:someone">Yes, someone asked me</button>
            <button id="rose-qc-unsure" class="btn btn-secondary btn-block" data-action="roseEvent" data-arg="QUICK_CHECK:unsure">I'm not sure</button>
          </div>
          <p class="quiet">There is no wrong answer. If you say yes or not sure, your bank pauses it so ${esc(s.data.customer.trustedContact.name)} can help.</p>
        </div>`;

    case 'held':
      return `
        ${notice}
        <div class="pause">
          ${dog({ alert: true, size: 88 })}
          <h3 class="screen-title">Woof. Let's double-check that.</h3>
          <p class="lead">Your bank paused this payment. Your money has <strong>not</strong> left your account.</p>
          <p class="pay-line">${money(p.amount)} to ${esc(p.payeeName)}</p>
          <div class="card"><h4>Why we paused</h4>${reasons}</div>
          <div class="card"><h4>What happens next</h4>
            <ol class="steps">
              ${c.flags.includes('bank_direct_verification') || c.flags.includes('expired_pending_bank')
                ? '<li>Your bank will call you on your saved number to check.</li>'
                : `<li>We asked ${esc(c.verifier.name)} to check with you.</li><li>${esc(c.verifier.name)} will call you on your saved number.</li>`}
              <li>Your bank makes the final decision.</li>
            </ol>
          </div>
          ${c.flags.includes('expired_pending_bank')
            ? '<p class="timer"><strong>The time limit has passed.</strong> Your bank is keeping it paused until they talk with you.</p>'
            : `<p class="timer">Pause ends in <strong data-countdown="${c.holdEndsAt}"></strong> <span class="muted">(simulated time)</span></p>`}
          <p class="calm">If someone on the phone is rushing you, it's OK to hang up. Your real bank will never ask you to move money to keep it safe.</p>
          <div class="stack">
            <button id="rose-cancel" class="btn btn-primary btn-block" data-action="roseEvent" data-arg="HOLDER_CANCEL">Cancel this payment</button>
            <button id="rose-force" class="btn btn-ghost btn-block" data-action="roseEvent" data-arg="HOLDER_RELEASE">Send it anyway</button>
          </div>
        </div>`;

    case 'ready_for_review':
      return `
        <div class="pause">
          ${dog({ size: 80 })}
          <h3 class="screen-title">Almost done</h3>
          <p class="lead">${esc(c.verifier.name)} checked with you. Your bank is doing a final review.</p>
          <p class="pay-line">${money(p.amount)} to ${esc(p.payeeName)}</p>
          <p class="timer">Pause ends in <strong data-countdown="${c.holdEndsAt}"></strong> <span class="muted">(simulated time)</span></p>
          <button id="rose-cancel" class="btn btn-secondary btn-block" data-action="roseEvent" data-arg="HOLDER_CANCEL">Cancel this payment</button>
        </div>`;

    case 'released':
      return `
        <div class="result ok">
          <div class="big-check" aria-hidden="true">✓</div>
          <h3 class="screen-title">Payment sent</h3>
          <p>${money(p.amount)} to ${esc(p.payeeName)}, after a check.</p>
          ${c.outcome === 'released_on_expiry'
            ? `<p class="quiet">The time limit ended, so your bank sent it. Their fraud team will follow up with you.</p>`
            : `<p class="quiet">${pawShield(18)} Paused for ${duration(c.resolvedAt - c.createdAt)} <span class="muted">(simulated)</span>. Thanks for your patience. Pausing is always OK.</p>`}
        </div>
        ${cont}`;

    case 'cancelled': {
      const scam = c.outcome === 'cancelled_scam_suspected' || c.outcome === 'cancelled_by_bank';
      return `
        <div class="result stop">
          ${dog({ size: 80 })}
          <h3 class="screen-title">Payment cancelled</h3>
          <p class="lead">Your money stayed in your account.</p>
          ${scam
            ? `<p>${esc(c.verifier.name)} and your bank think this may have been a scam. <strong>You did nothing wrong.</strong> Scammers are very good at what they do.</p>
               <p class="quiet">Your bank's fraud team may call you. To be safe, call them back using the number on the back of your card.</p>`
            : '<p>You cancelled it. Good call to pause.</p>'}
        </div>
        ${cont}`;
    }
    default:
      return '';
  }
}
