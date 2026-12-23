// Signature feature 6: ROADMAP + "how it ships" + honest landscape.
import { pawShield } from '../ui/mascot.js';

export function mountRoadmap(el) {
  el.innerHTML = `
  <section class="feature" aria-labelledby="rm-h">
    <p class="eyebrow">Where this goes</p>
    <h2 id="rm-h" class="feature-title">Roadmap</h2>

    <div class="rm-ships">
      ${pawShield(44)}
      <div>
        <h3>Not another app to download</h3>
        <p>Scamdog is a safety layer that a bank builds <strong>into the app its customers already use</strong>. Rose never installs anything. Maya checks from her own bank app. The bank's fraud team sees the console. Scamdog can't stand alone, because only the bank can see a payment before it leaves and only the bank can pause it.</p>
      </div>
    </div>

    <ol class="rm-steps">
      <li class="rm-now"><span class="rm-tag rm-tag-built">Built</span>
        <h3>This prototype</h3>
        <p>A clickable simulation with fictional people and money: risk scoring, bank-run pauses, trusted-contact checks, state example rules, and attack tests.</p></li>
      <li><span class="rm-tag">Concept, not built</span>
        <h3>Shared scam network across banks</h3>
        <p>When one bank confirms a scam, other banks could learn that the receiving account is risky. They would share risk signals only, not customer names or balances. This needs privacy and legal work first.</p></li>
      <li><span class="rm-tag">Concept, not built</span>
        <h3>Ship through digital banking platforms</h3>
        <p>Many small banks and credit unions get their apps from a few platform companies. Offering Scamdog as a feature there could reach many banks at once.</p></li>
      <li><span class="rm-tag">Concept, not built</span>
        <h3>Pilot and measure</h3>
        <p>Test with a real bank on real (consented) data to learn the true false-hold rate and how fast trusted contacts answer. Today every number here is simulated.</p></li>
    </ol>

    <div class="rm-grid">
      <div class="card">
        <h3>What already exists</h3>
        <ul class="flags">
          <li>Bank warning screens before risky payments</li>
          <li>Behavior-based fraud detection (BioCatch-style)</li>
          <li>Family alert services like Carefull and EverSafe</li>
          <li>Manual holds that some state laws allow banks to place</li>
        </ul>
        <p class="quiet">We are not the first to fight elder scams. These tools inspired us.</p>
      </div>
      <div class="card">
        <h3>What Scamdog puts together</h3>
        <ul class="flags">
          <li>A risk score that explains itself in plain words</li>
          <li>Friction that fits the risk: nothing, one question, or a pause</li>
          <li>A trusted contact who verifies inside the bank's app</li>
          <li>The bank's rules make the final call, with time limits</li>
        </ul>
      </div>
      <div class="card">
        <h3>Open questions we still need to answer</h3>
        <ul class="flags">
          <li>Which state laws allow which holds? (Needs legal review.)</li>
          <li>How many real payments would get paused?</li>
          <li>What if a customer has no trusted contact?</li>
          <li>How do we protect against a trusted contact who is the abuser?</li>
        </ul>
      </div>
    </div>
  </section>`;
  return () => {};
}
