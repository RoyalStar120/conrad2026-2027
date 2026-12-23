// View 1: Rose's bank app (fictional customer, 72). Large text, calm copy.
// Looks come from src/ui/app.css, shared with the phone demo.
import { esc, money, duration, clockTime } from '../ui/format.js';
import { icon, EARS, statusBar, compareCard } from '../call/screens.js';
import { activeCase, scenarioOf, stepOf, canContinue } from '../store.js';

// ---------- pieces shared with Maya's view ----------
export function phoneFrame({ s, id, heading, sub, key, title = '', callActive = false, body }) {
  return `
  <h2 class="panel-title" id="h-${id}">${heading}</h2>
  <p class="panel-sub">${sub}</p>
  <div class="phone"><div class="screen"><div class="app" data-key="${esc(key)}"><div class="pg">
    ${statusBar(s)}
    ${callActive ? `<p class="callbar">${icon('phone', 20)}<span><b>On a phone call</b>Your bank sees "on a call: yes". Never the call.</span></p>` : ''}
    <div class="hd"><p>${esc(title || s.data.bankRules.bankName)}</p></div>
    <div class="sc" tabindex="0" role="group" aria-label="${heading} screen">${body}</div>
  </div></div></div></div>`;
}
export const rows = (list) => `<dl class="rows">${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
export const flags = (c) => `<ul class="flags">${c.risk.reasons.map((r) => `<li>${icon('info', 20)}<span>${esc(r.plain)}</span></li>`).join('')}</ul>`;
export const verdict = (cls, ic, title, text) => `<section class="verdict ${cls}"><i>${icon(ic, 34)}</i><h3>${title}</h3><p>${text}</p></section>`;
export const act = (id, label, action, arg = '', cls = '', extra = '') => `<button id="${id}" type="button" class="btn ${cls}" data-action="${action}" data-arg="${arg}" ${extra}>${label}</button>`;
export const timeLeft = (c) => `<b data-countdown="${c.holdEndsAt}"></b> <small>(simulated)</small>`;
export const payCard = (c, extra = []) => `<section class="card">${rows([['Amount', `<b class="lg">${money(c.payment.amount)}</b>`], ['To', esc(c.payment.payeeName)], ...extra])}</section>`;

export function renderRose(s) {
  const c = activeCase(s);
  const sc = scenarioOf(s);
  return phoneFrame({
    s,
    id: 'rose',
    heading: 'Customer app',
    sub: 'Rose, 72 · fictional customer',
    key: [s.runId, s.scenarioId, s.stepIndex, s.ui.rose.screen, c?.id, c?.status, s.ui.rose.notice ? 1 : 0].join('|'),
    callActive: s.callActive,
    body: body(s, c, sc),
  });
}

function body(s, c, sc) {
  const cust = s.data.customer;
  const maya = esc(cust.trustedContact.name);

  if (!sc) {
    return `
      <h3 class="h1">Good morning, ${esc(cust.name)}</h3>
      <section class="hero"><p class="big">scamdog</p>${EARS}<div><span><b>On</b><small>Built into your bank's app</small></span></div></section>
      <section class="card line"><i class="tile">${icon('wallet', 26)}</i><span><b>${esc(cust.accountLabel)}</b><small>Fictional account</small></span></section>
      <section class="card line navy"><i class="tile">${icon('user', 26)}</i><span><b>${maya}, your ${esc(cust.trustedContact.relation)}</b><small>Helps check paused payments. The bank decides.</small></span></section>
      <p class="fine">Pick a scenario above to start.</p>`;
  }

  const step = stepOf(s);
  const total = sc.steps.length;
  const progress = total > 1 ? `<div class="prog" style="grid-template-columns:repeat(${total},1fr)" role="img" aria-label="Part ${s.stepIndex + 1} of ${total}">${sc.steps.map((_, i) => `<i class="${i <= s.stepIndex ? 'on' : ''}"></i>`).join('')}</div>` : '';
  const scammer = step.scammerSays ? `<div class="says" role="note"><small>The caller says · fictional script</small><p>“${esc(step.scammerSays)}”</p></div>` : '';
  const cont = canContinue(s)
    ? `<div class="end">${act('rose-next', `Continue story${sc.steps[s.stepIndex + 1].intro ? `: ${esc(sc.steps[s.stepIndex + 1].intro)}` : ''}`, 'nextStep')}</div>`
    : '';
  const story = (label, text) => `<p class="ban">${icon('info', 22)}<span><b>${label}</b> ${text}</span></p>`;

  if (s.ui.rose.screen === 'contactAdded') {
    const added = s.contacts.find((x) => x.id === step.contact.id);
    return `
      ${verdict('amber', 'pause', 'New contact: waiting period', `${esc(step.contact.name)} can't help check payments until <b>${clockTime(added.activeAt)}</b>.`)}
      <section class="card"><h4 class="h2">What we did</h4><ul class="flags">
        <li>${icon('check', 20)}<span>We told ${maya} about this change.</span></li>
        <li>${icon('check', 20)}<span>${maya} still checks any paused payment.</span></li></ul></section>
      <p class="note">If someone on the phone asked you to add this person, it may be a scam. You can call your bank using the number on the back of your card.</p>
      ${cont}`;
  }

  if (s.ui.rose.screen === 'step' || !c) {
    if (step.kind === 'addContact') {
      const ct = step.contact;
      return `
        ${progress}${story(`Scenario ${esc(sc.id)}.`, esc(sc.story))}
        ${scammer}
        <h3 class="h1">Add a trusted contact</h3>
        <section class="card">${rows([['Name', esc(ct.name)], ['Who', esc(ct.relation)], ['Phone', esc(ct.phone)]])}</section>
        <div class="end">${act('rose-addcontact', 'Add trusted contact', 'addContact')}</div>`;
    }
    const p = step.payment;
    return `
      ${progress}${s.stepIndex === 0 ? story(`Scenario ${esc(sc.id)}.`, esc(sc.story)) : story(esc(step.intro ?? 'Later.'), '')}
      ${scammer}
      <section class="card"><h3 class="lbl">You're sending</h3><p class="bal">${money(p.amount)}</p>
        ${rows([['To', esc(p.payeeName)], ['How', esc(s.data.riskConfig.typeLabels[p.type])], ['Note', esc(p.memo)], ['From', esc(cust.accountLabel)]])}</section>
      <div class="end">${act('rose-send', `Send ${money(p.amount)}`, 'sendPayment')}</div>`;
  }

  const p = c.payment;
  const notice = s.ui.rose.notice ? `<p class="err" role="alert">${icon('info', 22)}<span>${esc(s.ui.rose.notice)}</span></p>` : '';

  switch (c.status) {
    case 'sent':
      return verdict('sand', 'check', 'Payment sent', c.outcome === 'sent_after_quick_check' ? 'Thanks for answering.' : 'Scamdog checked this. Nothing unusual.') + payCard(c) + compareCard(c, 'h4') + cont;

    case 'quick_check':
      return `
        ${verdict('sand', 'help', 'One quick question', "Did anyone you don't know ask you to send this money?")}
        <section class="card opts pick">${[['no', 'no_one', 'No, this is my own idea'], ['yes', 'someone', 'Yes, someone asked me'], ['unsure', 'unsure', "I'm not sure"]].map(([k, a, l]) => `<button id="rose-qc-${k}" data-action="roseEvent" data-arg="QUICK_CHECK:${a}"><span><b>${l}</b></span>${icon('chev', 20)}</button>`).join('')}</section>
        <p class="fine">There is no wrong answer. If you say yes or not sure, your bank pauses it so ${maya} can help.</p>
        <details class="card why"><summary>Why am I being asked?</summary>${flags(c)}</details>`;

    case 'held': {
      const expired = c.flags.includes('expired_pending_bank');
      const direct = expired || c.flags.includes('bank_direct_verification');
      const who = esc(c.verifier.name);
      return `
        ${verdict('amber', 'pause', "Woof. Let's double-check.", 'Your bank paused this payment. Your money has <b>not</b> left your account.')}
        ${notice}
        ${payCard(c, expired ? [] : [['Pause ends in', timeLeft(c)]])}
        ${expired ? '<p class="note"><b>The time limit has passed.</b> Your bank is keeping it paused until they talk with you.</p>' : ''}
        <div class="ans">${act('rose-cancel', 'Cancel payment', 'roseEvent', 'HOLDER_CANCEL')}${act('rose-force', 'Send it anyway', 'roseEvent', 'HOLDER_RELEASE', 'line')}</div>
        <section class="card"><h4 class="h2">Why we paused</h4>${flags(c)}</section>
        ${compareCard(c, 'h4')}
        <section class="card"><h4 class="h2">What happens next</h4><ol class="nexts">
          ${direct ? '<li>Your bank will call you on your saved number to check.</li>' : `<li>We asked ${who} to check with you.</li><li>${who} will call you on your saved number.</li>`}
          <li>Your bank makes the final decision.</li></ol></section>
        <p class="note">If someone on the phone is rushing you, it's OK to hang up. Your real bank will never ask you to move money to keep it safe.</p>`;
    }

    case 'ready_for_review':
      return `
        ${verdict('amber', 'pause', 'Almost done', `${esc(c.verifier.name)} checked with you. Your bank is doing a final review.`)}
        ${payCard(c, [['Pause ends in', timeLeft(c)]])}
        <div class="end">${act('rose-cancel', 'Cancel this payment', 'roseEvent', 'HOLDER_CANCEL', 'line')}</div>`;

    case 'released':
      return verdict('sand', 'check', 'Payment sent', c.outcome === 'released_on_expiry'
        ? 'The time limit ended, so your bank sent it. Their fraud team will follow up with you.'
        : `Paused for ${duration(c.resolvedAt - c.createdAt)} (simulated). Thanks for your patience. Pausing is always OK.`) + payCard(c) + cont;

    case 'cancelled': {
      const scam = c.outcome === 'cancelled_scam_suspected' || c.outcome === 'cancelled_by_bank';
      return `
        ${verdict('navy', 'shield', 'Payment cancelled', `${money(p.amount)} stayed in your account.`)}
        ${payCard(c)}
        ${scam
          ? `<p class="note">${esc(c.verifier.name)} and your bank think this may have been a scam. <b>You did nothing wrong.</b> Scammers are very good at what they do.</p>
             <p class="fine">Your bank's fraud team may call you. To be safe, call them back using the number on the back of your card.</p>`
          : '<p class="note">You cancelled it. Good call to pause.</p>'}
        ${cont}`;
    }
    default:
      return '';
  }
}
