// Signature feature 2: SCAMMER'S-EYE / SCAMDOG'S-EYE toggle.
import { esc } from '../ui/format.js';

export function mountEye(el, data) {
  const script = data.scamScript;
  let view = 'both';

  function render() {
    el.innerHTML = `
    <section class="feature" aria-labelledby="eye-h">
      <p class="eyebrow">Signature feature · fictional scam script</p>
      <h2 id="eye-h" class="feature-title">Same call. Two points of view.</h2>
      <p class="feature-lead">${esc(script.title)}. Flip between what the scammer is doing and what the bank app does at each moment.</p>
      <div class="eye-toggle" role="group" aria-label="Point of view">
        ${[['scammer', "Scammer's eye"], ['both', 'Side by side'], ['dog', "Scamdog's eye"]].map(([id, label]) =>
          `<button class="seg-light${view === id ? ' is-on' : ''}" aria-pressed="${view === id}" data-eye="${id}">${label}</button>`).join('')}
      </div>
      <ol class="eye eye-${view}">
        <li class="eye-head" aria-hidden="true"><span></span><span class="eye-col-s">The scammer says</span><span class="eye-col-d">The bank app does</span></li>
        ${script.rows.map((r) => `
          <li class="eye-row${r.key ? ' is-key' : ''}">
            <span class="eye-t">${esc(r.t)}</span>
            <div class="eye-s"><span class="sr-only">Scammer: </span>“${esc(r.scammer)}”</div>
            <div class="eye-d"><span class="sr-only">Bank app: </span>${esc(r.app)}</div>
          </li>`).join('')}
      </ol>
      <p class="quiet center">${esc(script._note)}</p>
    </section>`;
  }
  function onClick(e) {
    const b = e.target.closest('[data-eye]');
    if (!b) return;
    view = b.dataset.eye;
    render();
    el.querySelector(`[data-eye="${view}"]`).focus();
  }
  el.addEventListener('click', onClick);
  render();
  return () => el.removeEventListener('click', onClick);
}
