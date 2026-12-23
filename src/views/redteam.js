// Signature feature 3: "TRY TO SCAM ROSE" red-team mode. Every attempt runs through the real engine.
import { esc, money, SIM } from '../ui/format.js';
import { dog } from '../ui/mascot.js';
import { ATTACKS, runAttack } from '../engine/redteam.js';

const BADGE = {
  blocked: ['✓', 'Blocked', 'ok'],
  partial: ['◐', 'Partly worked', 'warn'],
  depends: ['?', 'Depends on a bank setting', 'hold'],
  worked: ['✗', 'Worked', 'stop'],
};

export function mountRedTeam(el, data) {
  let log = [];

  function render(focusId) {
    const count = (o) => log.filter((x) => x.outcome === o).length;
    el.innerHTML = `
    <section class="feature" aria-labelledby="rt-h">
      <p class="eyebrow">Signature feature · red-team mode</p>
      <h2 id="rt-h" class="feature-title">Try to scam Rose</h2>
      <p class="feature-lead">You play the scammer. Pick a trick. Each one runs through the same rules engine as the live demo, and the attack log explains what happened in plain words. We show the tricks that partly work, too.</p>
      <div class="rt">
        <div class="rt-attacks">
          <h3>Your tricks</h3>
          <ul>${ATTACKS.map((a) => `<li><button id="rt-${a.id}" class="rt-btn" data-rt="${a.id}"><strong>${esc(a.title)}</strong><span>${esc(a.you)}</span></button></li>`).join('')}</ul>
          <div class="rt-row">
            <button id="rt-all" class="btn btn-secondary" data-rt="__all">Try every trick</button>
            <button id="rt-clear" class="btn btn-ghost" data-rt="__clear" ${log.length ? '' : 'disabled'}>Clear log</button>
          </div>
        </div>
        <div class="rt-log">
          <h3>Attack log ${SIM}</h3>
          ${log.length ? `<p class="rt-tally">Blocked: <strong>${count('blocked')}</strong> · Partly worked: <strong>${count('partial')}</strong> · Depends on bank setting: <strong>${count('depends')}</strong></p>` : ''}
          ${log.length ? `<ol class="rt-list">${log.map(entry).join('')}</ol>` : `<div class="empty">${dog({ size: 72 })}<p>Pick a trick on the left.</p></div>`}
        </div>
      </div>
    </section>`;
    if (focusId) el.querySelector('#' + focusId)?.focus();
  }

  function entry(r) {
    const [icon, label, cls] = BADGE[r.outcome];
    return `<li class="rt-entry rt-${cls}">
      <p class="rt-entry-head"><span class="pill pill-${cls}"><span aria-hidden="true">${icon}</span> ${label}</span> <strong>${esc(r.title)}</strong> <span class="muted">· ${esc(r.rule)}</span></p>
      <ol class="rt-steps">${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <p class="rt-why"><strong>Why:</strong> ${esc(r.why)}</p>
      ${r.lost ? `<p class="rt-lost">${r.outcome === 'depends' ? 'Money that could go under the "release" setting' : 'Money that got through before it was caught'}: <strong>${money(r.lost)}</strong> ${SIM}</p>` : ''}
    </li>`;
  }

  function onClick(e) {
    const b = e.target.closest('[data-rt]');
    if (!b || b.disabled) return;
    const id = b.dataset.rt;
    if (id === '__clear') { log = []; return render('rt-all'); }
    if (id === '__all') { log = ATTACKS.map((a) => runAttack(a.id, data)); return render('rt-all'); }
    log = [runAttack(id, data), ...log.filter((x) => x.id !== id)];
    render(b.id);
  }
  el.addEventListener('click', onClick);
  render();
  el.__rt = { runAll: () => el.querySelector('#rt-all').click() };
  return () => el.removeEventListener('click', onClick);
}
