// Signature feature 4: FRICTION TUNER on ~200 SYNTHETIC fictional payments.
import { money, SIM } from '../ui/format.js';
import { generateSynthetic, evaluate, curve, amountOnlyRule } from '../engine/synthetic.js';

const C = { real: '#257de0', scam: '#f47230' }; // validated categorical slots 1 & 2 (dataviz reference palette)

export function mountTuner(el, data) {
  const set = generateSynthetic(data.riskConfig);
  const pts = curve(set);
  let medium = data.riskConfig.thresholds.medium;
  let high = data.riskConfig.thresholds.high;

  el.innerHTML = `
  <section class="feature" aria-labelledby="tn-h">
    <p class="eyebrow">Signature feature · ${SIM} synthetic data</p>
    <h2 id="tn-h" class="feature-title">Friction tuner: catch scams without blocking life</h2>
    <p class="feature-lead">200 made-up payments (180 real, 20 scams) scored by the real Scamdog engine. Move the lines and watch the trade-off. A lower line catches more scams, but more real payments wait.</p>
    <div class="tn-controls">
      <div class="tn-slider">
        <label for="tn-med">Quick-question line: <strong id="tn-med-v"></strong></label>
        <input id="tn-med" type="range" min="0" max="130" step="5" value="${medium}">
        <p class="quiet">Scores at or above this get one quick question.</p>
      </div>
      <div class="tn-slider">
        <label for="tn-high">Pause line: <strong id="tn-high-v"></strong></label>
        <input id="tn-high" type="range" min="0" max="130" step="5" value="${high}">
        <p class="quiet">Scores at or above this get paused for the trusted contact.</p>
      </div>
      <button id="tn-reset" class="btn btn-ghost" data-tn="reset">Back to default (${medium} / ${high})</button>
    </div>
    <div id="tn-out" aria-live="polite"></div>
    <div class="tn-chart-wrap">
      <h3>The trade-off as the pause line moves</h3>
      <div class="tn-chart" id="tn-chart"></div>
      <details class="tn-table"><summary>Show as a table</summary><div id="tn-table"></div></details>
    </div>
    <p class="caveat"><strong>${SIM}</strong> We generated this data ourselves with a script. Its mix of real and scam payments reflects our assumptions, so it shows the shape of the trade-off, not how well Scamdog would work in the real world.</p>
  </section>`;

  const $ = (id) => el.querySelector('#' + id);

  function out() {
    const e = evaluate(set, { medium, high });
    const rule = amountOnlyRule(set, e.legit.held);
    const order = { held: 0, checked: 1, clear: 2 };
    const bucket = (p) => (p.score >= high ? 'held' : p.score >= medium ? 'checked' : 'clear');
    const groups = { held: [], checked: [], clear: [] };
    [...set].sort((a, b) => (a.truth === b.truth ? b.score - a.score : a.truth === 'scam' ? -1 : 1)).forEach((p) => groups[bucket(p)].push(p));
    const box = (key, title, sub) => `
      <div class="tn-box">
        <h4>${title} <span class="tn-count">${groups[key].length}</span></h4>
        <p class="quiet">${sub}</p>
        <div class="tn-units" role="img" aria-label="${title}: ${groups[key].filter((p) => p.truth === 'scam').length} scams and ${groups[key].filter((p) => p.truth === 'legit').length} real payments">
          ${groups[key].map((p) => `<span class="u u-${p.truth}" title="${p.truth === 'scam' ? 'Scam' : 'Real payment'}: ${p.kind}, ${money(p.amount)}, score ${p.score}"></span>`).join('')}
        </div>
      </div>`;
    $('tn-med-v').textContent = medium;
    $('tn-high-v').textContent = high;
    $('tn-out').innerHTML = `
      <div class="tn-legend"><span><i class="u u-legit"></i> Real payment</span><span><i class="u u-scam"></i> Scam</span><span class="quiet">Hover a square for details.</span></div>
      <div class="tn-boxes">
        ${box('held', 'Paused', 'Trusted contact verifies')}
        ${box('checked', 'Asked one question', 'One tap to answer')}
        ${box('clear', 'Went straight through', 'No friction')}
      </div>
      <div class="tn-stats">
        <div class="tn-stat"><span class="tn-big">${e.scam.held} of ${e.scam.total}</span><span>scams paused</span><span class="quiet">${e.scam.checked} more got a question only, ${e.scam.clear} went straight through</span></div>
        <div class="tn-stat"><span class="tn-big">${e.legit.held} of ${e.legit.total}</span><span>real payments paused</span><span class="quiet">${e.legit.checked} were asked one question</span></div>
        <div class="tn-stat tn-compare"><span class="tn-big">${rule.scamsHeld} of ${e.scam.total}</span><span>scams a plain “pause everything over ${rule.cutoff === Infinity ? '—' : money(rule.cutoff)}” rule would catch</span><span class="quiet">tuned to pause no more real payments (${rule.legitHeld}). One-size rules ignore who, how and how fast. That's why adaptive friction matters.</span></div>
      </div>`;
    chart();
  }

  function chart() {
    const W = 640, Hh = 260, m = { l: 48, r: 20, t: 16, b: 40 };
    const x = (t) => m.l + (t / 130) * (W - m.l - m.r);
    const y = (p) => m.t + (1 - p) * (Hh - m.t - m.b);
    const path = (k) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p[k]).toFixed(1)}`).join('');
    const cur = pts.find((p) => p.t === high) ?? pts[0];
    const grid = [0, 0.25, 0.5, 0.75, 1].map((g) => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(g)}" y2="${y(g)}" class="tn-grid"/><text x="${m.l - 8}" y="${y(g) + 4}" class="tn-axis" text-anchor="end">${g * 100}%</text>`).join('');
    const xt = [0, 30, 60, 90, 120].map((t) => `<text x="${x(t)}" y="${Hh - m.b + 18}" class="tn-axis" text-anchor="middle">${t}</text>`).join('');
    $('tn-chart').innerHTML = `
      <svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Line chart. As the pause line rises from 0 to 130, the share of scams paused and the share of real payments paused both fall. At ${high}: ${Math.round(cur.scamPct * 100)}% of scams and ${Math.round(cur.legitPct * 100)}% of real payments paused.">
        ${grid}${xt}
        <text x="${(m.l + W - m.r) / 2}" y="${Hh - 4}" class="tn-axis" text-anchor="middle">Pause line (risk score)</text>
        <line x1="${x(high)}" x2="${x(high)}" y1="${m.t}" y2="${Hh - m.b}" class="tn-now"/>
        <text x="${x(high) + 4}" y="${m.t + 10}" class="tn-axis">your line: ${high}</text>
        <path d="${path('legitPct')}" class="tn-line" stroke="${C.real}"/>
        <path d="${path('scamPct')}" class="tn-line" stroke="${C.scam}"/>
        <circle cx="${x(cur.t)}" cy="${y(cur.scamPct)}" r="5" fill="${C.scam}" class="tn-dot"/>
        <circle cx="${x(cur.t)}" cy="${y(cur.legitPct)}" r="5" fill="${C.real}" class="tn-dot"/>
        <text x="${x(12)}" y="${y(pts.find((p) => p.t === 10).scamPct) - 8}" class="tn-label">Scams paused</text>
        <text x="${x(12)}" y="${y(pts.find((p) => p.t === 10).legitPct) + 20}" class="tn-label">Real payments paused</text>
        <g class="tn-hover" id="tn-hover" style="display:none"><line class="tn-cross" y1="${m.t}" y2="${Hh - m.b}"/></g>
        <rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${Hh - m.t - m.b}" fill="transparent" id="tn-hit"/>
      </svg>
      <div class="tn-tip" id="tn-tip" hidden></div>`;
    $('tn-table').innerHTML = `<table class="signals"><thead><tr><th scope="col">Pause line</th><th scope="col">Scams paused</th><th scope="col">Real payments paused</th></tr></thead>
      <tbody>${pts.map((p) => `<tr><td>${p.t}</td><td>${Math.round(p.scamPct * 100)}%</td><td>${Math.round(p.legitPct * 100)}%</td></tr>`).join('')}</tbody></table>`;
    const hit = $('tn-hit'), tip = $('tn-tip'), hov = $('tn-hover'), svg = el.querySelector('#tn-chart svg');
    hit.addEventListener('mousemove', (ev) => {
      const r = svg.getBoundingClientRect();
      const sx = ((ev.clientX - r.left) / r.width) * W;
      const t = Math.max(0, Math.min(130, Math.round((((sx - m.l) / (W - m.l - m.r)) * 130) / 5) * 5));
      const p = pts.find((q) => q.t === t);
      hov.style.display = '';
      hov.firstElementChild.setAttribute('x1', x(t)); hov.firstElementChild.setAttribute('x2', x(t));
      tip.hidden = false;
      tip.innerHTML = `<strong>Pause line ${t}</strong><br><i class="u u-scam"></i> ${Math.round(p.scamPct * 100)}% of scams<br><i class="u u-legit"></i> ${Math.round(p.legitPct * 100)}% of real payments`;
      tip.style.left = `${(x(t) / W) * 100}%`;
    });
    hit.addEventListener('mouseleave', () => { tip.hidden = true; hov.style.display = 'none'; });
  }

  function onInput(e) {
    if (e.target.id === 'tn-med') { medium = Number(e.target.value); if (medium > high) { high = medium; $('tn-high').value = high; } }
    if (e.target.id === 'tn-high') { high = Number(e.target.value); if (high < medium) { medium = high; $('tn-med').value = medium; } }
    out();
  }
  function onClick(e) {
    if (e.target.closest('[data-tn="reset"]')) {
      medium = data.riskConfig.thresholds.medium; high = data.riskConfig.thresholds.high;
      $('tn-med').value = medium; $('tn-high').value = high; out();
    }
  }
  el.addEventListener('input', onInput);
  el.addEventListener('click', onClick);
  out();
  el.__tn = { set: (h) => { high = h; $('tn-high').value = h; if (medium > h) { medium = h; $('tn-med').value = h; } out(); } };
  return () => { el.removeEventListener('input', onInput); el.removeEventListener('click', onClick); };
}
