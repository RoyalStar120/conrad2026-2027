// View 4: Demo director panel.
import { esc, clockTime } from '../ui/format.js';
import { pawShield } from '../ui/mascot.js';
import { SPEEDS, scenarioOf, stepOf } from '../store.js';

export function renderDirector(s) {
  const sc = scenarioOf(s);
  const step = stepOf(s);
  const hasOpenHold = s.cases.some((c) => ['held', 'ready_for_review'].includes(c.status) && !c.flags.includes('expired'));
  const btn = (x) => `<button id="sc-${x.id}" class="seg-btn${s.scenarioId === x.id ? ' is-on' : ''}${x.attack ? ' is-attack' : ''}" aria-pressed="${s.scenarioId === x.id}" data-action="selectScenario" data-arg="${x.id}"><span class="seg-n">${esc(x.id)}</span> ${esc(x.short)}</button>`;
  const normal = s.data.scenarios.filter((x) => !x.attack);
  const attacks = s.data.scenarios.filter((x) => x.attack);
  return `
  <div class="brand">
    ${pawShield(40)}
    <div>
      <p class="brand-name">Scamdog</p>
      <p class="brand-tag">Barks before scammers bite your savings.</p>
    </div>
  </div>
  <div class="controls">
    <fieldset class="ctl">
      <legend>Scenario</legend>
      <div class="seg">${normal.map(btn).join('')}</div>
      <div class="seg seg-attacks"><span class="seg-label">Attacks:</span>${attacks.map(btn).join('')}</div>
    </fieldset>
    ${step?.hint ? `<p class="hint" role="status"><strong>Demo hint${sc.steps.length > 1 ? ` (step ${s.stepIndex + 1} of ${sc.steps.length})` : ''}:</strong> ${esc(step.hint)}</p>` : ''}
    <div class="ctl-row">
      <div class="ctl">
        <button id="dir-call" class="switch" role="switch" aria-checked="${s.callActive}" data-action="toggleCall">
          <span class="switch-track" aria-hidden="true"><span class="switch-thumb"></span></span>
          Call signal: <strong>${s.callActive ? 'on a call' : 'no call'}</strong>
        </button>
        <p class="ctl-help">Opt-in yes/no only. Scamdog never hears the call.</p>
      </div>
      <div class="ctl">
        <button id="dir-var" class="switch" role="switch" aria-checked="${s.variation}" data-action="toggleVariation">
          <span class="switch-track" aria-hidden="true"><span class="switch-thumb"></span></span>
          Rule variation: <strong>${s.variation ? 'on' : 'off'}</strong>
        </button>
        <p class="ctl-help">Thresholds shift a little per payment.</p>
      </div>
      <div class="ctl">
        <label for="dir-speed">Sim speed</label>
        <select id="dir-speed" data-action="setSpeed">
          ${SPEEDS.map((o) => `<option value="${o.id}" ${s.speed === o.id ? 'selected' : ''}>${o.label}</option>`).join('')}
        </select>
      </div>
      <div class="ctl">
        <span class="ctl-label">Sim clock</span>
        <span class="clock" data-clock>${clockTime(s.now)}</span>
      </div>
      <button id="dir-skip" class="btn btn-ghost-dark" data-action="skipToLimit" ${hasOpenHold ? '' : 'disabled'}>Skip to hold limit</button>
      <button id="dir-reset" class="btn btn-ghost-dark" data-action="reset">Reset demo</button>
    </div>
  </div>`;
}
