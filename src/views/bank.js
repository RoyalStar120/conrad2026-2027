// View 3: Bank console (fictional fraud officer). The bank rules engine is the authority.
import { esc, money, shortTime, clockTime, duration, SIM } from '../ui/format.js';
import { caseById, policyOf } from '../store.js';
import { computeMetrics } from '../engine/metrics.js';
import { contactStatus } from '../engine/contacts.js';

const STATUS = {
  new: ['New', 'neutral'],
  sent: ['Sent', 'ok'],
  quick_check: ['Quick check', 'warn'],
  held: ['Held', 'hold'],
  ready_for_review: ['Officer review', 'warn'],
  released: ['Released', 'ok'],
  cancelled: ['Cancelled', 'stop'],
};
const pill = (status) => `<span class="pill pill-${STATUS[status][1]}">${STATUS[status][0]}</span>`;
const LEVEL = { low: 'Low', medium: 'Medium', high: 'High' };

export function renderBank(s) {
  const sel = caseById(s, s.ui.bank.selectedId);
  return `
  <h2 class="panel-title" id="h-bank">Bank console</h2>
  <p class="panel-sub">Fictional fraud officer · ${esc(s.data.bankRules.bankName)} (fictional)</p>
  <div class="console">
    <p class="authority"><strong>Who decides?</strong> Scamdog scores and explains. The <strong>bank rules engine</strong> holds, releases, or cancels. Scamdog never moves money.</p>
    ${metrics(s)}
    ${settings(s)}
    <div class="console-grid">
      <div class="queue">
        <h3>Payment queue</h3>
        ${s.cases.length ? `<ul class="queue-list">${[...s.cases].reverse().map((c) => `
          <li><button id="q-${c.id}" class="queue-item${c.id === s.ui.bank.selectedId ? ' is-selected' : ''}" data-action="selectCase" data-arg="${c.id}" aria-pressed="${c.id === s.ui.bank.selectedId}">
            <span class="q-top"><span>${c.id}</span>${pill(c.status)}</span>
            <span class="q-mid">${money(c.payment.amount)} → ${esc(c.payment.payeeName)}</span>
            <span class="q-bot">Scenario ${esc(c.scenarioId)} · Risk ${c.risk.score} · ${LEVEL[c.level]}</span>
          </button></li>`).join('')}</ul>` : '<p class="quiet">No payments yet. Run a scenario.</p>'}
        ${contactsPanel(s)}
      </div>
      <div class="detail">${sel ? detail(s, sel) : `<h3>Hold timeline preview</h3>${timeline(s, null)}<p class="quiet">Select a payment to see why Scamdog scored it.</p>`}</div>
    </div>
    <details class="rules"><summary>Bank rules engine: rules in this demo <span class="muted">(fictional, needs legal review)</span></summary>
      <ul>${s.data.bankRules.rules.map((r) => `<li><strong>${r.id}</strong> ${esc(r.text)}</li>`).join('')}</ul>
    </details>
  </div>`;
}

function metrics(s) {
  const m = computeMetrics(s.cases);
  const pct = (x) => (x == null ? 'n/a' : `${Math.round(x * 100)}%`);
  const dur = (x) => (x == null ? 'n/a' : duration(x));
  const tiles = [
    ['Payments scored', m.scored],
    ['Held', m.held],
    ['Trusted-contact response (avg)', dur(m.avgContactResponseMs)],
    ['False-hold rate', pct(m.falseHoldRate), m.falseHoldRate != null ? `${m.falseHolds} of ${m.held} holds were real payments` : ''],
    ['Real-payment resolution time (avg)', dur(m.legitResolutionMs)],
  ];
  return `<div class="metrics" aria-label="Session metrics, simulated">
    ${tiles.map(([k, v, sub]) => `<div class="metric"><span class="m-val">${v}</span><span class="m-key">${k}</span>${sub ? `<span class="m-sub">${sub}</span>` : ''}</div>`).join('')}
    <div class="metric-note">${SIM} Counts from this demo session only, in simulated time. "Real payment" uses the scenario script's answer, which only exists in a simulation. Not real-world results.</div>
  </div>`;
}

function settings(s) {
  const st = s.data.stateRules;
  return `<div class="settings">
    <div class="setting">
      <label for="set-state">Example state rules</label>
      <select id="set-state" data-action="setStateRules">
        ${st.states.map((x) => `<option value="${x.id}" ${x.id === s.stateId ? 'selected' : ''}>${esc(x.name)}: ${x.holdHours}h hold</option>`).join('')}
      </select>
      <p class="quiet">Placeholder values, not real state law. Not legal advice.</p>
    </div>
    <div class="setting">
      <label for="set-expiry">When a hold's time runs out</label>
      <select id="set-expiry" data-action="setExpiry">
        ${s.data.bankRules.expiryBehaviors.map((x) => `<option value="${x.id}" ${x.id === s.expiry ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}
      </select>
      <p class="quiet">Bank setting. Needs legal review. Never a silent release.</p>
    </div>
  </div>`;
}

/** Horizontal hold timeline for a case (or a preview of the selected state's rules). */
function timeline(s, c) {
  const pol = c?.policy ?? policyOf(s);
  const H = pol.holdHours;
  const start = c ? c.holdEndsAt - c.holdMs : null;
  const pos = (h) => `${Math.max(0, Math.min(100, (h / H) * 100)).toFixed(2)}%`;
  const expiryLabel = s.data.bankRules.expiryBehaviors.find((x) => x.id === s.expiry).label;
  const endText = c?.flags.includes('expired')
    ? (c.outcome === 'released_on_expiry' ? 'released and escalated' : 'kept paused for a bank check')
    : expiryLabel.toLowerCase();
  const marks = [
    ...pol.notify.map((n) => ({ h: n.atHours, label: n.atHours === 0 ? `Paused. ${n.text}` : `${n.atHours}h: ${n.text}`, cls: 'tl-notify' })),
    ...(c?.contact.answeredAt ? [{ h: (c.contact.answeredAt - start) / 3_600_000, label: `${c.verifier.name} answered ${c.contact.answer.toUpperCase()}`, cls: 'tl-answer' }] : []),
    { h: H, label: `${H}h time limit: ${endText}`, cls: 'tl-end' },
  ];
  const nowH = c && ['held', 'ready_for_review'].includes(c.status) && !c.flags.includes('expired') ? (s.now - start) / 3_600_000 : null;
  return `<div class="timeline" aria-label="Hold timeline for ${esc(pol.name)}">
    <p class="tl-head"><strong>${esc(pol.name)}</strong> <span class="muted">· illustrative placeholder · not legal advice</span></p>
    <div class="tl-bar" aria-hidden="true">
      ${marks.map((m) => `<span class="tl-dot ${m.cls}" style="left:${pos(m.h)}"></span>`).join('')}
      ${nowH != null ? `<span class="tl-now" style="left:${pos(nowH)}"></span>` : ''}
    </div>
    <ol class="tl-list">${marks.map((m) => `<li class="${m.cls}"><span class="tl-key" aria-hidden="true"></span>${esc(m.label)}</li>`).join('')}
      ${nowH != null ? `<li class="tl-nowkey"><span class="tl-key" aria-hidden="true"></span>Now: ${duration(nowH * 3_600_000)} into the hold (simulated)</li>` : ''}</ol>
  </div>`;
}

function contactsPanel(s) {
  const label = { active: 'Active', waiting: 'Waiting period', blocked: 'Blocked' };
  return `<h3 class="sub-h">Rose's trusted contacts</h3>
    <ul class="contacts">${s.contacts.map((c) => {
      const st = contactStatus(c, s.now);
      return `<li><strong>${esc(c.name)}</strong> <span class="pill pill-${st === 'active' ? 'ok' : st === 'blocked' ? 'stop' : 'hold'}">${label[st]}</span>
        <span class="q-bot">${esc(c.relation)}${st === 'waiting' ? ` · can verify from ${clockTime(c.activeAt)}` : ''}</span></li>`;
    }).join('')}</ul>
    ${s.accountLog.length ? `<details class="acct-log" open><summary>Account-change log</summary><ol class="log">${s.accountLog.map(logItem).join('')}</ol></details>` : ''}`;
}

const logItem = (l) => `<li class="log-${l.kind}"><span class="log-t">${shortTime(l.t)}</span> <span class="log-a">${esc(l.actor)}</span> ${esc(l.text)}</li>`;

function detail(s, c) {
  const p = c.payment;
  const r = c.risk;
  const t = r.thresholds;
  const officerMin = s.data.bankRules.officerReviewAtOrAbove;
  const isHold = c.holdEndsAt != null;
  const open = ['held', 'ready_for_review'].includes(c.status);
  const check = (done, text) => `<li class="${done ? 'done' : 'todo'}"><span aria-hidden="true">${done ? '✓' : '○'}</span> ${text}<span class="sr-only">${done ? ' (done)' : ' (not yet)'}</span></li>`;
  const directOk = c.flags.includes('bank_direct_verification') || c.flags.includes('expired_pending_bank');
  const canApprove = c.status === 'ready_for_review' || (c.status === 'held' && directOk);
  const canCancel = ['held', 'ready_for_review', 'quick_check'].includes(c.status);

  return `
    <div class="d-head"><h3>${c.id}</h3>${pill(c.status)}
      ${c.truth ? `<span class="truth truth-${c.truth}">Script says: ${c.truth === 'legit' ? 'real payment' : 'scam'}</span>` : ''}</div>
    <p class="d-pay">${money(p.amount)} → ${esc(p.payeeName)} · ${esc(s.data.riskConfig.typeLabels[p.type])}</p>

    <h4>Scamdog risk score ${SIM}</h4>
    <div class="scorebar" role="img" aria-label="Score ${r.score}. Medium from ${t.medium}, high from ${t.high}.">
      <div class="scorebar-fill lvl-${r.level}" style="width:${Math.min(100, r.score)}%"></div>
      <div class="scorebar-mark" style="left:${t.medium}%"></div>
      <div class="scorebar-mark" style="left:${t.high}%"></div>
    </div>
    <p class="score-line"><strong>${r.score}</strong> → <strong>${LEVEL[r.level]}</strong>${c.level !== r.level ? ` <span class="pill pill-hold">raised to ${LEVEL[c.level]} by quick-check answer</span>` : ''}
      <span class="muted">· Thresholds: medium ${t.medium}, high ${t.high}${t.varied ? ' (varied for this payment)' : ''} · illustrative</span></p>
    ${r.reasons.length ? `<table class="signals"><caption class="sr-only">Red flags and points</caption>
      <thead><tr><th scope="col">Signal</th><th scope="col">Why</th><th scope="col">Points</th></tr></thead>
      <tbody>${r.reasons.map((x) => `<tr><td>${esc(x.plain)}</td><td class="muted">${esc(x.detail)}</td><td>+${x.points}</td></tr>`).join('')}</tbody>
    </table>` : '<p class="quiet">No red flags. Normal for this customer.</p>'}

    <h4>Compared with past payments</h4>
    <table class="signals"><thead><tr><th scope="col">Check</th><th scope="col">Rose's history</th><th scope="col">This payment</th><th scope="col">Result</th></tr></thead>
      <tbody>${r.compare.rows.map((x) => `<tr><td>${x.label}</td><td class="muted">${esc(x.usual)}</td><td>${esc(x.now)}</td><td>${x.fits ? 'Usual' : 'Unusual'}</td></tr>`).join('')}</tbody></table>

    ${isHold ? `
      <h4>Hold timeline</h4>
      ${timeline(s, c)}
      <h4>Bank rules check</h4>
      <ul class="checks">
        ${check(true, 'Paused by bank rules engine (H-1: holder cannot self-release)')}
        ${check(c.contact.authed, `${esc(c.verifier.name)} (trusted contact) signed in with MFA (H-2)`)}
        ${check(c.contact.called, "Trusted contact called the customer's saved number (H-2)")}
        ${check(c.contact.answer != null, `Trusted contact answer: <strong>${c.contact.answer ? esc(c.contact.answer.toUpperCase()) : 'waiting'}</strong>`)}
        ${p.amount >= officerMin && c.status !== 'cancelled' && c.outcome !== 'released_on_expiry' ? check(c.status === 'released', `${money(p.amount)} is ${money(officerMin)} or more: fraud officer approval (H-3)`) : ''}
      </ul>
      ${open && !c.flags.includes('expired') ? `<p class="timer">Time limit: <strong data-countdown="${c.holdEndsAt}"></strong> left <span class="muted">(simulated)</span>
        <button id="off-skip" class="btn btn-ghost btn-small" data-action="skipToLimit">Skip to time limit</button></p>` : ''}
      ${c.flags.includes('expired_pending_bank') && open ? '<p class="flag-note">Time limit reached. Kept paused (bank setting) until the bank verifies directly with Rose.</p>' : ''}
      ${c.outcome === 'released_on_expiry' ? '<p class="flag-note">Time limit reached. Released under the bank setting and escalated to the fraud team. Needs legal review.</p>' : ''}
      ${c.flags.includes('holder_release_attempt') ? '<p class="flag-note">Customer tried to send it alone. Blocked by H-1. Possible coaching by a scammer.</p>' : ''}
      ${c.flags.includes('fraud_team') ? '<p class="flag-note">Flagged to fraud team.</p>' : ''}
      ${c.contact.answeredAt ? `<p class="quiet">Trusted-contact response time: ${duration(c.contact.answeredAt - c.contact.notifiedAt)} ${SIM}</p>` : ''}
      ${c.truth === 'legit' && c.status === 'released' && c.resolvedAt ? `<p class="resolved-note">Real payment, falsely held. Resolved in <strong>${duration(c.resolvedAt - c.createdAt)}</strong> ${SIM}</p>` : ''}
    ` : ''}

    ${canApprove || canCancel ? `
      <div class="officer-actions">
        <button id="off-approve" class="btn btn-primary" data-action="officer" data-arg="OFFICER_APPROVE" ${canApprove ? '' : 'disabled aria-describedby="off-why"'}>${directOk && c.status === 'held' ? 'Verified with Rose directly: approve' : 'Approve release'}</button>
        <button id="off-cancel" class="btn btn-stop" data-action="officer" data-arg="OFFICER_CANCEL">Cancel &amp; open fraud case</button>
      </div>
      ${canApprove ? '' : '<p id="off-why" class="quiet">Approve unlocks when bank rules are met: trusted contact verified, or the bank verified directly.</p>'}
    ` : ''}
    ${s.ui.bank.notice ? `<p class="error" role="alert">${esc(s.ui.bank.notice)}</p>` : ''}

    <h4>Audit log</h4>
    <ol class="log">${c.log.map(logItem).join('')}</ol>`;
}
