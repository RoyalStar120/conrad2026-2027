# Scamdog: simulated prototype

> Scamdog barks before scammers bite your savings. **Pause. Verify. Call the family.**

A clickable **simulation** made for the Conrad Challenge (Cyber-Technology & Security). Every person, payee and amount is made up. It isn't connected to any bank, makes no API calls and has no backend.

## Run it

Browsers block ES modules on `file://`, so serve the folder:

```sh
cd conrad
python3 -m http.server 8000     # landing page: http://localhost:8000  ·  demo: http://localhost:8000/demo/
```

Deploy: see [docs/deploy.md](docs/deploy.md) (GitHub Pages or Netlify, no build step). The landing page is at the root, the demo at `/demo/`.

**Phone demo:** `/phone/` is a pretend bank app for a real phone. It has a fictional scam call, Rose's payment flow, Maya's phone and the bank's view, all on the same engine. `?story=scamcall`, `?story=realcall` (a teammate really calls the phone), `?story=contractor` and `?story=free` jump straight into a story. `/phone/?live` shows Rose, Maya and the bank side by side; with `python3 tools/live_server.py` running, a real phone can join as Rose's phone at `/phone/?live=join` (see docs/deploy.md).

**Useful links** (add them to the demo address, `/demo/`):
- `?tour` starts the guided 90-second tour automatically (good for a summit kiosk)
- `#clock`, `#eye`, `#redteam`, `#tuner`, `#roadmap` open a section directly

## What's in the prototype

| Section | What it shows |
|---|---|
| **Live demo** | Rose's app, Maya's app and the bank console side by side, with scenarios 1–6c, the director panel, state rules and hold expiry |
| **Urgency clock** | The scammer's fake countdown and rising pressure, next to Scamdog's pause draining it. "Scammers need speed. Scamdog takes it away." |
| **Scammer's eye** | A fictional scam script next to what the bank app does at each step. Toggle between points of view |
| **Try to scam Rose** | Eight attacks run through the real engine. The log says Blocked, Partly worked, or Depends on a bank setting, with plain reasons |
| **Friction tuner** | 200 synthetic payments scored by the real engine. Sliders for the question and pause lines, a unit chart, a trade-off line chart with a table view, and a comparison with a plain "pause everything over $X" rule |
| **Roadmap** | How it ships (inside the bank's app), what already exists, and concepts labeled "concept, not built" |
| **▶ 90-second tour** | Autoplay with captions. Esc stops it |

## Documents (Phase 4)

- [docs/video-script.md](docs/video-script.md): a 2-minute video script, shot by shot
- [docs/website-copy.md](docs/website-copy.md): one-page website copy, including the "Is it an app?" FAQ
- [docs/innovation-image-brief.md](docs/innovation-image-brief.md): a brief for the innovation image
- [docs/deploy.md](docs/deploy.md): step-by-step deploy to GitHub Pages or Netlify
- [docs/qa-checklist.md](docs/qa-checklist.md): QA checklist with the latest results; run `python3 tools/qa.py` for the automated part
- [docs/judge-handout.pdf](docs/judge-handout.pdf): one-page judge handout, Attachment 1 (source: `docs/handout/judge-handout.html`)
- [docs/integration-diagram.pdf](docs/integration-diagram.pdf) and [.svg](docs/integration-diagram.svg): illustrative bank integration diagram, Attachment 2
- [docs/usability-kit.md](docs/usability-kit.md): 15-minute think-aloud test kit, with consent script, scoring sheet and results templates

## Test it

```sh
./tests/run.sh
```

The script uses Node if it's installed. Otherwise it uses the JavaScript engine built into macOS (JavaScriptCore). 59 tests. They cover:
- the scoring function, including escalation and split payments
- rule variation
- the bank-rule guards: the holder can't self-release, the contact must sign in and call first, and a contact's YES is an input, not an override
- state hold lengths, scheduled notices, and both expiry settings
- the trusted-contact waiting period
- **every scenario (1–6c) played end to end through the app's store**
- all 8 red-team attacks, with their honest outcomes
- the tuner's synthetic data and trade-off
- the full 90-second tour script

## 10-line plan

1. Plain HTML + ES modules + CSS. There's no build step, because this machine has no Node and the brief allows "plain HTML/JS if simpler".
2. Fictional data lives in JSON: customer, scenarios, risk weights, bank rules (and state rules in Phase 2).
3. Pure risk engine (`scorePayment`): eight explainable signals, each with points and a plain-language reason. `engine/history.js` compares each payment with the customer's own past payments (payee, that payee's usual amount, payment type, repeats).
4. Pure state machine (`applyEvent`) that splits authority: Scamdog scores, the bank rules engine decides, the trusted contact only gives input.
5. Simulated clock with speed control, so 48-hour holds can be demoed in seconds.
6. Four views share one store: Rose's app, Maya's app, the bank console, and the director panel.
7. Phase 1: scenarios 1–3 end to end, MFA, the "I called Rose" gate, officer review, and the audit log.
8. Phase 2: scenarios 4–6, state-rules selector, hold expiry (both bank-configured behaviors), full metrics.
9. Phase 3: urgency clock, scammer's-eye toggle, red-team mode, friction tuner, roadmap panel, polish.
10. Phase 4: 90-second autoplay, video script, website copy, and the innovation-image brief.

## File structure

```
index.html              landing page (Phase 5)
demo/index.html         demo page shell, simulation banner, privacy line
phone/                  phone demo: page, home-screen manifest, offline cache, icons
src/phone/session.js    phone demo logic (DOM-free)                ← unit tested
src/phone/app.js        phone demo page: story guide, menu, side-by-side view, live link
src/call/screens.js     every phone screen (state in, HTML out)    ← shared by /phone/ and /call/
src/ui/app.css          how the simulated phones look              ← shared by /phone/, /demo/ and /call/
call/                   all 24 phone screens on one page (?all), for design work
tools/live_server.py    optional relay for the two-device live demo (presenting only)
assets/mark.svg         dog-ear mark (site icon)
data/
  customer.json         Rose (fictional) + her normal payment history
  scenarios.json        scripted scenarios 1–5 and attacks 6a/6b/6c (multi-step, with time jumps)
  scamScript.json       fictional scam script for the scammer's-eye view
  stateRules.json       EXAMPLE states A/B/C: hold hours + notices (placeholders, not legal advice)
  riskConfig.json       signal weights, thresholds, rule-variation jitter (illustrative)
  bankRules.json        fictional bank rules H-1…H-6, hold length, officer limit, demo MFA code
src/
  main.js               loads JSON, renders, wires events, runs the sim clock
  store.js              state + actions (the only place that calls the engine)
  engine/risk.js        scorePayment(), thresholdsFor()       ← pure, unit tested
  engine/history.js     compareToHistory(): this payment vs past ones ← pure, unit tested
  engine/randompay.js   random normal/odd payments for testing    ← pure, unit tested
  engine/flow.js        createCase(), applyEvent(), advanceTime() ← pure, unit tested
  engine/contacts.js    trusted-contact waiting period (rule H-7) ← pure, unit tested
  engine/metrics.js     SIMULATED session metrics                ← pure, unit tested
  engine/redteam.js     8 attacks run through the real engine     ← pure, unit tested
  engine/synthetic.js   200 synthetic payments for the tuner      ← pure, unit tested
  demo/tour.js          the 90-second tour script (DOM-free)      ← unit tested
  views/urgency.js, eye.js, redteam.js, tuner.js, roadmap.js   Phase 3 sections
  views/customer.js     Rose's app (plus the shared phone frame)
  views/contact.js      Maya's app (notice → MFA → verify)
  views/bank.js         bank console (queue, score breakdown, rules check, audit log)
  views/director.js     demo director panel
  ui/mascot.js          SVG guard dog (ears perk on risk) + paw shield
  ui/format.js          money, time, escaping
  styles.css            navy / amber / off-white, 18px base, reduced-motion support
tests/
  run.sh, harness.js, all.test.js
```

## How the risk engine scores (illustrative values, `data/riskConfig.json`)

| Signal | Points |
|---|---|
| New payee | +25 |
| Amount ≥3× Rose's typical payment / ≥10× | +15 / +30 |
| Payment type: person-to-person / crypto / wire / gift card | +5 / +20 / +25 / +30 |
| Call-active flag (opt-in yes/no only) | +20 |
| Escalation: 2+ rising payments to one place in 60 days, **or** 3+ payments to one new payee within 72h (split); split payments are also judged on their combined total | +45 |

Low < 30 ≤ Medium < 70 ≤ High. With rule variation on, each threshold shifts by up to ±5 per payment. Tests check that this never moves any scenario step to the wrong level.

## Scenarios

| # | What happens | What it shows |
|---|---|---|
| 1 | $84 electric bill → sent instantly | Normal payments aren't slowed down |
| 2 | $600 to someone new → one quick question | Medium friction |
| 3 | $9,500 wire during a call → paused → Maya verifies → bank decides | The core loop |
| 4 | $500 → $2,000 → $10,000 to a crypto exchange over 34 days | Quick checks alone fail when Rose believes the scam. The escalation signal catches step 3 |
| 5 | $12,000 deposit to a real contractor → falsely held → resolved | Honest false holds, with resolution time and false-hold rate |
| 6a | Scammer coaches Rose to tap "Send it anyway" | Blocked by H-1, logged as possible coaching |
| 6b | Scammer gets Rose to add him as a trusted contact | 72h waiting period. Maya is told and can report it. The $7,000 check still goes to Maya |
| 6c | $2,700 split into three $900 payments | Step 2 honestly gets through on its own. Step 3 is caught when the escalation signal adds them up |

Bank console settings: **example state** (A: 48h, B: 120h + an example 24h report, C: 24h + a 12h reminder), and **what happens at the time limit** (keep paused until the bank checks directly, *or* release and escalate to the fraud team). Both are labeled placeholder / needs legal review. "Skip to hold limit" jumps the simulated clock.

## Assumptions

- **Friction tuner data is synthetic.** We wrote the generator, so its mix of real and scam payments reflects our assumptions. It shows the trade-off, not real performance, and the page says so.
- **Tuner chart colors** use the pre-validated blue and orange pair (#257de0, #f47230) from the color-blind-safe reference palette. Scams also have a different shape (ring vs square), so color is never the only cue.

- **Stack:** plain JS instead of React/Vite/Tailwind (no Node on this machine). The engine is framework-free, so it can move into React later without changes.
- **Who releases:** a trusted contact's YES releases payments under $5,000. At $5,000 or more, a (fictional) fraud officer must also approve. Scenario 3 ($9,500) therefore always ends with an officer click. That shows the bank is the authority.
- **Quick check:** if Rose answers "Yes, someone asked me" or "I'm not sure", the payment becomes a HIGH hold. "No" sends it.
- **"Send it anyway"** stays on Rose's pause screen. It never works for a HIGH hold. It explains rule H-1 and is logged as a possible coaching signal. This is the honest version of the "tap yes alone" attack (red-team mode in Phase 3).
- **Contact can't reach Rose:** the hold stays and the bank verifies directly. The officer can then approve.
- **States are made-up examples** (Example State A/B/C), not real states. Putting placeholder numbers next to a real state's name could be screenshotted and passed around as fact. To use real states, research each law and cite it in `data/stateRules.json`.
- **Expiry is a bank setting, not a state setting.** Both behaviors are demoable. Release-on-expiry always notifies Rose and Maya and escalates to the fraud team.
- **False-hold rate** uses each scenario's scripted "truth" (real payment or scam). Only a simulation knows this. Real banks learn it later, so the console says so.
- **Each scenario starts with a clean payment history** (`runId`), so demos give the same result when repeated. The bank queue keeps every payment from the session.
- **New trusted contacts:** after the 72h waiting period they become active, but the longest-standing contact (Maya) stays the one who verifies.
- **Time:** simulated. 1 real second = 1, 10 or 60 sim minutes.
- **"Typical payment"** is the median of Rose's fictional history ($100).
- **Fictional names (checked by web search, Dec 2026):** the first names "Harbor Community Bank" (a real Florida bank) and "Riverbend Electric" (a real electrician) were replaced. The current names are Tidewell Community Bank, Fernvale Power Co., Norvale Account Services, Quillmark Exchange, Thistlewood Home Repair, Gray Finch Gift Cards and D. Price Holdings. No exact match was found for any of them. Phone numbers use the reserved 555-01xx range.

## Sources for the safety tips on screen

| On screen | Source |
|---|---|
| "Your real bank will never ask you to move money to keep it safe." | FTC, [Never move your money to "protect it." That's a scam](https://consumer.ftc.gov/consumer-alerts/2024/03/never-move-your-money-protect-it-thats-scam) |
| "Real companies and agencies don't ask to be paid in gift cards." | FTC, [Avoiding and Reporting Gift Card Scams](https://consumer.ftc.gov/articles/avoiding-and-reporting-gift-card-scams) |
| "Wire transfers are very hard to undo." / "Money sent to crypto is almost impossible to get back." | FTC, [What To Do if You Were Scammed](https://consumer.ftc.gov/articles/what-do-if-you-were-scammed) (wiring money is like sending cash; crypto payments typically are not reversible) |
| "Scammers often stay on the phone while you pay." | FTC, [How To Avoid Imposter Scams](https://consumer.ftc.gov/features/how-avoid-imposter-scams) (being told to stay on the phone is a warning sign) |
| "Scammers send fake links." | FTC, [How To Recognize and Avoid Phishing Scams](https://consumer.ftc.gov/articles/how-recognize-avoid-phishing-scams) |
| "Call them back using the number on the back of your card." | FTC, [Got a call about fraud activity on your bank account?](https://consumer.ftc.gov/consumer-alerts/2024/06/got-call-about-fraud-activity-your-bank-account-it-could-be-scammer) |

The app makes no effectiveness claims. All metrics are counts from the current demo session and labeled SIMULATED.

## Truth rules, and where they're enforced

| Rule | Where |
|---|---|
| Simulation only | Top banner, "(fictional)" labels, README |
| Every number says SIMULATED | Metrics strip, score header, response time |
| No call listening | `callActive` must be `=== true` (tested); director help text; banner |
| Scamdog never moves money | "Who decides?" box; every money action is logged as the **Bank rules engine** |
| Contact answer = input, not override | `CONTACT_ANSWER` routes to the bank rules (H-3/H-4/H-5); tested |
| Holder can't release HIGH | `HOLDER_RELEASE` is blocked by H-1; tested |
| Visible time limit | Countdown on Rose's screen, Maya's screen and the console, plus the hold timeline |
| Never a silent release | `advanceTime` logs notices to Rose, Maya and the fraud team on release-on-expiry; tested |
| State hold lengths from config, "not legal advice" | `data/stateRules.json`; labels in the console |
