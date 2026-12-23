// Signature feature 1: URGENCY CLOCK. "Scammers need speed. Scamdog takes it away."
// Self-contained: owns its DOM and timer; returns an unmount function.
import { dog } from '../ui/mascot.js';

const SCAM_LINES = [
  [5, 'This is your bank\'s fraud team.'],
  [20, 'Your savings are at risk.'],
  [35, 'Move it to a safe account.'],
  [50, 'Don\'t hang up. Don\'t tell anyone.'],
  [65, 'Hurry! The hacker is moving your money!'],
  [80, 'Do it NOW.'],
];
const CALM_LINES = [
  [0, 'Payment paused. Your money has not left your account.'],
  [2.5, 'Maya will call you on your saved number.'],
  [5, 'Take your time. It\'s OK to hang up.'],
  [7.5, 'Your bank decides, not the caller.'],
];

export function mountUrgency(el) {
  el.innerHTML = `
  <section class="feature" aria-labelledby="uc-h">
    <p class="eyebrow">Signature feature · fictional scam call</p>
    <h2 id="uc-h" class="feature-title">Scammers need speed. Scamdog takes it away.</h2>
    <p class="feature-lead">A scam call works by rushing you. Watch the pressure rise, then tap the button when Rose sends the money.</p>
    <div class="uc">
      <div class="uc-side uc-scam" aria-label="The scammer's clock">
        <h3>The scammer's clock</h3>
        <p class="uc-time" id="uc-scam-time" aria-hidden="true">5:00</p>
        <p class="uc-sub">Fake deadline</p>
        ${meter('uc-scam-meter', 'Pressure on Rose')}
        <ul class="uc-lines" id="uc-scam-lines"></ul>
        <p class="uc-note" id="uc-scam-note" hidden>The deadline was fake. When it hits zero, nothing happens.</p>
      </div>
      <div class="uc-side uc-dog" aria-label="Scamdog's pause">
        <h3>Scamdog's pause</h3>
        <div id="uc-dog-art">${dog({ size: 64 })}</div>
        <p class="uc-time" id="uc-dog-time" aria-hidden="true">—</p>
        <p class="uc-sub" id="uc-dog-sub">Waiting for Rose to tap Send…</p>
        ${meter('uc-dog-meter', 'Pressure on Rose')}
        <ul class="uc-lines" id="uc-dog-lines"></ul>
      </div>
    </div>
    <div class="uc-controls">
      <button id="uc-play" class="btn btn-primary" data-fx="play">Start the call</button>
      <button id="uc-pause" class="btn btn-amber" data-fx="pause" disabled>Rose taps Send → bank pauses</button>
      <button id="uc-reset" class="btn btn-ghost" data-fx="reset">Reset</button>
    </div>
    <p id="uc-live" class="sr-only" aria-live="polite"></p>
    <p class="quiet center">Fictional script. Pressure levels are illustrative. Time is sped up.</p>
  </section>`;

  const $ = (id) => el.querySelector('#' + id);
  let t = 0, pausedAt = null, timer = null;

  function meter(id, label) {
    return `<div class="uc-meter"><span class="uc-meter-label">${label}</span>
      <div class="uc-meter-track" role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="${id}"><div class="uc-meter-fill"></div></div></div>`;
  }
  function setMeter(id, v) {
    const m = $(id);
    m.setAttribute('aria-valuenow', Math.round(v));
    m.firstElementChild.style.width = `${v}%`;
  }
  function lines(id, list, upTo, muted = false) {
    $(id).innerHTML = list.filter(([at]) => at <= upTo).map(([, txt]) => `<li${muted ? ' class="muted-line"' : ''}>${txt}</li>`).join('');
  }
  const scamPressure = () => Math.min(100, t * 5);

  function frame() {
    t += 0.1;
    const left = Math.max(0, 300 - t * 15); // fake 5:00 deadline, sped up 15x
    $('uc-scam-time').textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    setMeter('uc-scam-meter', scamPressure());
    lines('uc-scam-lines', SCAM_LINES, scamPressure(), pausedAt != null);
    if (pausedAt == null) {
      setMeter('uc-dog-meter', scamPressure());
      if (scamPressure() >= 20) $('uc-pause').disabled = false;
    } else {
      const since = t - pausedAt;
      const start = Math.min(100, pausedAt * 5);
      setMeter('uc-dog-meter', Math.max(0, start * (1 - since / 6)));
      const hold = 48 * 3600 - since * 600; // calm, slow countdown
      const h = Math.floor(hold / 3600), m = Math.floor((hold % 3600) / 60);
      $('uc-dog-time').textContent = `${h}h ${String(m).padStart(2, '0')}m`;
      lines('uc-dog-lines', CALM_LINES, since);
    }
    if (left === 0) {
      $('uc-scam-note').hidden = false;
      if (pausedAt != null && t - pausedAt > 9) stop();
    }
    if (left === 0 && pausedAt == null) {
      $('uc-scam-note').hidden = false;
      $('uc-scam-note').textContent = 'Without a pause, Rose sent the money before the fake deadline. Try again and tap the pause.';
      $('uc-pause').disabled = true;
      stop();
    }
  }
  function stop() { clearInterval(timer); timer = null; $('uc-play').disabled = false; }

  function reset() {
    stop(); t = 0; pausedAt = null;
    $('uc-scam-time').textContent = '5:00';
    $('uc-dog-time').textContent = '—';
    $('uc-dog-sub').textContent = 'Waiting for Rose to tap Send…';
    $('uc-dog-art').innerHTML = dog({ size: 64 });
    $('uc-scam-note').hidden = true;
    $('uc-scam-note').textContent = 'The deadline was fake. When it hits zero, nothing happens.';
    ['uc-scam-lines', 'uc-dog-lines'].forEach((id) => { $(id).innerHTML = ''; });
    setMeter('uc-scam-meter', 0); setMeter('uc-dog-meter', 0);
    $('uc-pause').disabled = true;
    el.querySelector('.uc').classList.remove('is-paused');
  }

  function onClick(e) {
    const b = e.target.closest('[data-fx]');
    if (!b || b.disabled) return;
    if (b.dataset.fx === 'play') { reset(); $('uc-play').disabled = true; timer = setInterval(frame, 100); $('uc-live').textContent = 'The scam call has started. Pressure is rising.'; }
    if (b.dataset.fx === 'pause' && pausedAt == null) {
      pausedAt = t;
      b.disabled = true;
      el.querySelector('.uc').classList.add('is-paused');
      $('uc-dog-art').innerHTML = dog({ size: 64, alert: true });
      $('uc-dog-sub').textContent = 'Time limit on the pause (simulated)';
      $('uc-live').textContent = 'The bank paused the payment. The pressure drains away.';
    }
    if (b.dataset.fx === 'reset') reset();
  }
  el.addEventListener('click', onClick);
  reset();
  // Allow the guided tour to drive it.
  el.__uc = { play: () => el.querySelector('[data-fx="play"]').click(), pause: () => el.querySelector('[data-fx="pause"]').click() };
  return () => { stop(); el.removeEventListener('click', onClick); };
}
