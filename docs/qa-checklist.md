# QA checklist

Run this before every deploy, and once more on the live address.

- **Automated:** `python3 tools/qa.py` checks the files, links, text and contrast. The unit tests (see the README) check the engine.
- **By hand:** the keyboard and screen-reader passes below need a person.

**Last run: December 20, 2026, on a local copy (`python3 -m http.server`).**
- ✅ = checked and passed
- 🔧 = bug found and fixed in this run
- ⬜ = still needs a person to do it

---

## 1. Automated checks (`python3 tools/qa.py`)

| Check | Result |
|---|---|
| Every local file and link exists (both pages, CSS) | ✅ |
| Nothing is loaded from another domain (no outside scripts, fonts, styles, images or fetch calls) | ✅ |
| The only outbound links are the FTC sources | ✅ 8 links |
| No cookies, storage, analytics or beacons | ✅ |
| Every clickable control is a real button, link, input or form | ✅ |
| No positive `tabindex`; skip link on both pages; visible focus style | ✅ |
| Base text is 18px on both pages | ✅ |
| SIMULATED labels in the bank metrics, risk score, friction tuner, red-team log and on the landing page | ✅ |
| Landing page uses only the approved figures ($3 billion, $119.5 billion, $1,059 million, 42%, plus the fictional $9,500 demo payment) | ✅ |
| No banned claims ("protects", "stops", "is used by", "first", "proven", "prevents", testimonials) | ✅ 🔧 see fixes |
| No email addresses or phone numbers on the landing page | ✅ |
| Every image has alt text | ✅ |
| Color contrast: 28 text and UI color pairs on both pages meet WCAG AA | ✅ lowest text pair is 5.2:1 |
| Unit tests | ✅ 59 of 59 pass |

## 2. Browser checks (run in headless Chrome)

| Check | How it was checked | Result |
|---|---|---|
| No console errors | Loaded the landing page, the demo, all 5 demo sections, the full 90-second tour and all 8 scenarios, while recording the console. A test page with a deliberate error confirmed that errors do get recorded. | ✅ none |
| No network requests to other domains | Loaded every page above under a strict "this site only" security policy, which blocks and logs any outside request. | ✅ nothing blocked |
| Demo works offline once loaded | After the demo loaded, made every network request fail, then played all 8 scenarios and opened every section. | ✅ 0 requests, 0 errors |
| All links work | All 8 FTC links opened as real pages. The FTC blocks scripted checks, so a page-fetching tool was used. | ✅ 🔧 one source swapped, see fixes |
| Desktop layout (1440px) | Screenshots of the landing page and demo | ✅ |
| Mobile layout (375px) | Screenshots of the landing page and demo | ✅ 🔧 see fixes |

## 3. Keyboard-only pass (⬜ needs a person)

Don't touch the mouse or trackpad. On a Mac, first turn on **System Settings → Keyboard → Keyboard navigation**. In Safari, also turn on **Settings → Advanced → Press Tab to highlight each item**.

**Landing page:**
- [ ] Press **Tab** once. "Skip to content" appears. Press **Enter** and focus jumps to the main content.
- [ ] Tab through the whole page. Every link and button shows a clear outline, and the order follows the page top to bottom.
- [ ] "Try the demo" opens the demo. "Watch the video" jumps to the video section.

**Demo:**
- [ ] Tab to a scenario button and press **Enter** or **Space**. Rose's screen changes.
- [ ] Finish scenario 3 with the keyboard only:
  1. Send the payment.
  2. Open Maya's app.
  3. Fill in the demo code.
  4. Tick "I called Rose".
  5. Answer No.
  6. Tab to the bank console.
- [ ] Turn the call switch on and off with **Space**.
- [ ] Change the sim speed and the state rules with the arrow keys.
- [ ] Open every section in the top menu (Urgency clock, Scammer's eye, Try to scam Rose, Friction tuner, Roadmap) and use its controls. Move the tuner sliders with the arrow keys.
- [ ] Start the 90-second tour, then press **Esc**. The tour stops.
- [ ] Focus is never lost, meaning it never jumps back to the top after a click.

## 4. Screen-reader pass (⬜ needs a person)

### VoiceOver (Mac)

- Turn it on and off with **Cmd + F5**.
- Read the next item with **Ctrl + Option + →**.
- Open the rotor (headings and links) with **Ctrl + Option + U**.

- [ ] Landing page: the rotor's Headings list shows one H1 and then the sections in order (The problem, How it works, See it in action, What Scamdog does not do, Where it stands, Team, References, Contact).
- [ ] The two statistics are read with their source links.
- [ ] "How it works" is read as a list of 4 items, in order.
- [ ] Each screenshot's description is read, and it makes sense without seeing the image.
- [ ] Demo: after you send a payment in scenario 3, VoiceOver announces the change. This comes from the hidden live announcer.
- [ ] The tour's captions are read out as they change.
- [ ] Buttons say what they do. None is read as just "button".

### NVDA (Windows, free from nvaccess.org)

- Read the next item with **↓**.
- Jump between headings with **H**.
- Open the list of elements with **Insert + F7**.
- Switch between browse and focus mode with **Insert + Space**.

- [ ] Do the same checks as for VoiceOver, in Chrome or Firefox.
- [ ] In the demo, switch to focus mode and work the code box and the checkbox.

**Write down:** anything read in a confusing order, any unlabeled control, and any change that isn't announced. Then fix only those bugs.

## 5. Content truth check (person, 5 minutes)

- [ ] Every number in the demo says SIMULATED.
- [ ] Both statistics match the FTC wording, and each has its link.
- [ ] Nothing says Scamdog "protects", "stops" or "is used by" anyone. It's "concept stage", "designed for integration" and "prototype".
- [ ] No fake people, logos, quotes or user counts.
- [ ] The placeholders `[TEAM_BLOCK]`, `[TEAM_EMAIL]` and `[VIDEO_LINK]` are filled in, or still clearly marked as placeholders.

---

## Bugs found and fixed in this run (no new features)

1. **The demo's menu, scenarios and view tabs were hidden on phones.**
   - At 375px, these rows scrolled sideways with no hint. Only "Live demo" and the first two scenarios were visible.
   - Fix: on screens 700px or narrower, they now wrap onto more lines, and the top menu no longer sticks to the top of the screen.
   - File: [src/styles.css](../src/styles.css), at the end.
2. **The wrong FTC source for the gift-card tip.**
   - "Stop Gift Card Scams" is a toolkit for retailers. It doesn't say that real companies never ask for gift cards.
   - Fix: switched to the FTC's consumer guide "Avoiding and Reporting Gift Card Scams" on the landing page and in the README.
3. **Wording that made Scamdog sound like it pauses or stops payments.**
   - Urgency clock: "Scamdog pauses" became "bank pauses", and "Scamdog paused the payment" became "The bank paused the payment".
   - Rose's cancelled screen: "Payment stopped" became "Payment cancelled".
   - The website copy doc and the image brief got the same kind of fix.
4. **The dog's ears were invisible on the new dark phone screens.** They were dark navy. They're now a darker amber that shows on both light and dark backgrounds.
