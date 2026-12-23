# Putting Scamdog online (free, no build step)

The whole site is static files. The landing page is `index.html` at the root, and the demo is in `demo/`. All links are relative, so the site works at any address, including a subfolder like `yourname.github.io/scamdog/`.

**Upload these:** `index.html`, `.nojekyll`, `assets/`, `demo/`, `phone/`, `call/`, `src/`, `data/`.

**You can leave these out:** `docs/`, `tests/`, `tools/` and `README.md`. They do no harm if uploaded, but they aren't needed. Only upload `docs/` if you want judges to be able to read the docs.

Choose **one** of the two hosts below. Both are free and need no custom domain.

---

## Option A: GitHub Pages

You get an address like `https://<github-username>.github.io/scamdog/`.

1. Sign in at github.com. Use a team or school account, not a personal account with your full name if you'd rather keep that private.
2. Click **+** (top right), then **New repository**.
   - Repository name: `scamdog`
   - Choose **Public**. GitHub Pages is free for public repositories.
   - Don't add a README. Click **Create repository**.
3. On the empty repository page, click **uploading an existing file**.
4. Drag in `index.html`, `.nojekyll`, and the folders `assets`, `demo`, `phone`, `src` and `data`. Drag the folders themselves so the paths are kept.
   - `.nojekyll` is hidden in Finder. Press **Cmd + Shift + .** to show hidden files.
5. Click **Commit changes**.
6. Go to **Settings**, then **Pages** (left side).
   - Under **Build and deployment**, set Source to **Deploy from a branch**.
   - Set Branch to `main` and the folder to `/ (root)`, then click **Save**.
7. Wait 1–2 minutes and refresh the Pages settings. It will show **Your site is live at …**.
8. Check these addresses:
   - `https://<github-username>.github.io/scamdog/` should show the landing page.
   - `https://<github-username>.github.io/scamdog/demo/` should show the demo.
   - `https://<github-username>.github.io/scamdog/demo/?tour` should start the 90-second tour.
   - `https://<github-username>.github.io/scamdog/phone/` should open the phone demo. Try it on a phone.

**To update later:** open the repository, click **Add file**, then **Upload files**, drag in the changed files, and commit. The site refreshes in a minute or two.

## Option B: Netlify Drop

You get an address like `https://scamdog-team.netlify.app`.

1. Make a new folder called `scamdog-site`. Copy `index.html`, `.nojekyll`, `assets`, `demo`, `phone`, `src` and `data` into it.
2. Go to **app.netlify.com/drop** and sign up for a free account.
3. Drag the `scamdog-site` folder onto the page. Netlify gives you a random address.
4. Rename it under **Site configuration**, then **Change site name**, for example `scamdog-team`.
5. Check the same three addresses as in step 8 of Option A.

**To update later:** open the site in Netlify, click **Deploys**, and drag the folder in again.

---

## After it's live: 2 small edits

Open `index.html` and change these two lines to full addresses. Then link previews in messages and social posts will show the picture.

```html
<meta property="og:image" content="https://YOUR-ADDRESS/assets/og-image.png">
<meta property="og:url" content="https://YOUR-ADDRESS/">
```

Then upload `index.html` again.

## Phone demo: full screen and offline

On the live `https://` address, the phone demo can be added to a phone's home screen. It then opens full screen like an app and should keep working with no Wi-Fi, which helps at the summit. Offline mode has not been tested on a real phone yet, so do the check below.

- **iPhone (Safari):** open `/phone/`, tap **Share**, then **Add to Home Screen**.
- **Android (Chrome):** open `/phone/`, tap **⋮**, then **Add to Home screen** (or **Install app**).
- **Offline check (do this once):** open the app, play a story, turn on airplane mode, close the app and open it again. It should still work. Offline mode only works on `https://` addresses, not on the home Wi-Fi `http://192.168...` address.

## Live demo: your phone + your laptop (for presenting)

Your phone becomes Rose's phone. The laptop shows Rose, Maya and the bank side by side and updates live as you tap.

1. On the laptop, in the `conrad` folder, run: `python3 tools/live_server.py`
2. On the laptop, open `http://localhost:8765/phone/?live`
3. On the phone (same Wi-Fi), open the address the laptop shows at the top, like `http://192.168.x.x:8765/phone/?live=join`. Tap **Join the live demo**.
4. Turn the phone's sound on. On the laptop, press **Ring Rose's phone**. The phone rings; answer it and follow the caller. Maya and the bank respond on the laptop.

- The relay only passes simulated demo messages between your own laptop and phone. Nothing is stored, and nothing leaves your network.
- If the venue Wi-Fi blocks phones from reaching laptops, turn on the laptop's hotspot (or the phone's) and connect the other device to it.
- Backup: the deployed site's `/phone/?live` runs the whole side-by-side demo on one screen with no relay.
- iPhone will not vibrate for the fake call (Apple blocks it); the ringtone and voice still play once you have tapped Join.

### With a real phone call (no accounts, free)

A teammate really calls your phone and plays the scammer. They read the lines in `data/scamScript.json`.

1. Before the demo, save the teammate's number in your contacts as **Tidewell Bank**. Caller ID will then show "Tidewell Bank", just as a spoofed call would.
2. Set the phone to stay awake (Settings → Display & Brightness → Auto-Lock → Never). Keep Safari open on the joined page.
3. On the laptop, press **Real call**. Then have the teammate call your phone. Answer it, and stay in Safari (or come back to it from the green call bar).
4. The bank app notices "on a call: yes" by itself and shows a green **On a phone call** bar. If it does not, press **Mark: call started** on the laptop (or use the phone's Demo menu).
5. Send the $9,500 wire as the caller says. Maya and the bank respond on the laptop.

How the detector works: when a real call starts, the iPhone pauses sound from web pages. The page plays silence and watches for that pause. It never hears, records or sends the call. Only a yes/no reaches the demo. Tested on the team's iPhone (Dec 23, 2026): the green bar appeared by itself when the real call was answered. Test again on the phone you will present with; if it ever misses, use the Mark button.

## Before you submit

- [ ] Fill in `[TEAM_BLOCK]`, `[TEAM_EMAIL]` and `[VIDEO_LINK]` in `index.html`.
- [ ] Use a team email. Never put personal emails, phone numbers or home addresses on the site.
- [ ] Open the live site on a phone and on a laptop.
- [ ] Go through `docs/qa-checklist.md` once more on the live address.

## Run it on your own computer

You need Python 3:

```
cd path/to/conrad
python3 -m http.server 8000
```

Then open `http://localhost:8000` for the landing page or `http://localhost:8000/demo/` for the demo.

You can't open `index.html` by double-clicking it. The demo loads its data files, and browsers block that for files opened straight from your disk.
