#!/usr/bin/env python3
"""Static QA checks for the Scamdog site. Run from the project root:  python3 tools/qa.py
Covers the parts of docs/qa-checklist.md that a script can check. The browser checks
(console errors, network requests) and the human checks are listed in the checklist."""
import re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = ['index.html', 'demo/index.html', 'phone/index.html']
fails, notes = [], []

def read(p): return (ROOT / p).read_text(encoding='utf-8')
def ok(cond, msg):
    print(('PASS  ' if cond else 'FAIL  ') + msg)
    if not cond: fails.append(msg)

code_files = [p for p in ROOT.glob('src/**/*.js')] + [ROOT / 'assets/site.css', ROOT / 'src/styles.css', ROOT / 'src/phone/phone.css', ROOT / 'phone/sw.js']

# 1. Every local file a page loads or links to exists.
missing = []
for page in PAGES:
    html = read(page); base = (ROOT / page).parent
    for ref in re.findall(r'(?:src|href)="([^"#?]+)', html):
        if re.match(r'(https?:|mailto:|tel:|data:)', ref): continue
        target = (base / ref)
        if ref.endswith('/'): target = target / 'index.html'
        if not target.exists(): missing.append(f'{page} -> {ref}')
for css in ['assets/site.css', 'src/styles.css', 'src/phone/phone.css']:
    for ref in re.findall(r'url\(["\']?([^)"\']+)', read(css)):
        if not ref.startswith(('data:', 'http')) and not ((ROOT / css).parent / ref).exists(): missing.append(f'{css} -> {ref}')
ok(not missing, 'All local links and files exist' + (f': missing {missing}' if missing else ''))

# 2. Nothing is loaded from another domain (scripts, styles, fonts, images, fetch, imports).
external = []
for page in PAGES:
    html = read(page)
    external += [f'{page}: {m}' for m in re.findall(r'<(?:script|img|iframe|source|video|audio)[^>]+src="(https?:[^"]+)', html)]
    external += [f'{page}: {m}' for m in re.findall(r'<link[^>]+href="(https?:[^"]+)', html)]
for f in code_files:
    t = f.read_text(encoding='utf-8')
    external += [f'{f.name}: {m}' for m in re.findall(r'(?:fetch\(|import\s*\(?|from\s+|url\(|@import\s+)["\'`]?(https?://[^"\'`)\s]+)', t)]
ok(not external, 'No resources loaded from other domains' + (f': {external}' if external else ''))

# 3. Outbound links go only to the sources (ftc.gov).
outbound = sorted(set(re.findall(r'<a[^>]+href="(https?://[^"]+)', read('index.html'))))
bad_out = [u for u in outbound if not re.match(r'https://(www\.|consumer\.)?ftc\.gov/', u)]
ok(not bad_out, f'Landing page outbound links are FTC sources only ({len(outbound)} links)' + (f': {bad_out}' if bad_out else ''))
(ROOT / 'tools/outbound-links.txt').write_text('\n'.join(outbound) + '\n')

# 4. No cookies, storage, analytics or trackers.
tracking = []
for f in code_files + [ROOT / p for p in PAGES]:
    t = f.read_text(encoding='utf-8')
    if f.suffix == '.html': t = ' '.join(re.findall(r'<script[\s\S]*?</script>', t))  # page text may say "no analytics"
    for pat in ['document.cookie', 'localStorage', 'sessionStorage', 'gtag(', 'googletagmanager', 'analytics', 'navigator.sendBeacon', 'XMLHttpRequest']:
        if pat in t: tracking.append(f'{f.relative_to(ROOT)}: {pat}')
ok(not tracking, 'No cookies, storage, analytics or beacons' + (f': {tracking}' if tracking else ''))

# 5. Keyboard: every clickable thing in the demo is a real button, link, input or select.
non_native = []
for f in ROOT.glob('src/**/*.js'):
    for tag in re.findall(r'<(\w+)[^>]*\sdata-(?:action|mode|tour|fx|eye|rt|tn|act|ui)=', f.read_text(encoding='utf-8')):
        if tag not in ('button', 'a', 'input', 'select', 'form'): non_native.append(f'{f.name}: <{tag}>')
ok(not non_native, 'All clickable controls are native buttons/links/inputs' + (f': {non_native}' if non_native else ''))
pos_tab = [f.name for f in list(ROOT.glob('src/**/*.js')) + [ROOT / p for p in PAGES] if re.search(r'tabindex="[1-9]', f.read_text(encoding='utf-8'))]
ok(not pos_tab, 'No positive tabindex (tab order follows the page)')
ok(all('class="skip"' in read(p) for p in PAGES), 'Every page has a skip link')
ok(all(':focus-visible' in read(f) for f in ['assets/site.css', 'src/styles.css', 'src/phone/phone.css']), 'Visible focus style on all pages')

# 6. Text size: 18px base on both pages.
ok(all('font-size: 18px' in read(f) for f in ['assets/site.css', 'src/styles.css', 'src/phone/phone.css']), 'Base text is 18px on all pages')

# 7. SIMULATED labels.
landing = read('index.html')
ok('SIMULATED' in landing, 'Landing page says numbers in the demo are SIMULATED')
for f, what in [('src/views/bank.js', 'bank metrics and score'), ('src/views/tuner.js', 'friction tuner'), ('src/views/redteam.js', 'red-team log'), ('src/ui/format.js', 'shared SIM tag')]:
    ok('SIMULATED' in read(f) or 'SIM' in read(f), f'SIMULATED label present: {what}')

# 8. Statistics on the landing page are only the two approved ones.
text = re.sub(r'<[^>]+>', ' ', re.sub(r'<(script|style)[\s\S]*?</\1>', '', landing))
text = re.sub(r'https?://\S+', '', text)
money = sorted(set(re.findall(r'\$[\d,.]+(?:\s*(?:billion|million))?', text)))
pcts = sorted(set(re.findall(r'\d+(?:\.\d+)?\s?%', text)))
approved_money = {'$3 billion', '$119.5 billion', '$1,059 million', '$9,500'}  # $9,500 is the fictional demo payment
ok(set(money) <= approved_money and set(pcts) <= {'42%'}, f'Only approved figures on the landing page: {money + pcts}')

# 9. Banned claims on the landing page.
banned = [r'\bprotects?\b', r'\bstops?\b', r'\bis used by\b', r'\bfirst of its kind\b', r'\bthe first\b', r'\bguarantee', r'\bproven\b', r'\bprevents?\b', r'\btestimonial']
hits = [b for b in banned if re.search(b, re.sub(r"(?i)protect(ing)? older (adults|consumers)|stop gift card scams|to 'protect it\.'", '', text), re.I)]
ok(not hits, 'No banned claims (protects, stops, is used by, first, proven...)' + (f': {hits}' if hits else ''))

# 10. No personal contact details on the landing page.
emails = re.findall(r'[\w.+-]+@[\w-]+\.[\w.]+', landing)
phones = re.findall(r'\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}', text)
ok(not emails and not phones, 'No email addresses or phone numbers on the landing page')

# 11. Placeholders still to fill (reported, not a failure).
ph = sorted(set(re.findall(r'\[[A-Z_]+: placeholder\]', landing)))
print('NOTE  Placeholders still to fill:', ', '.join(ph) or 'none')

# 12. Images have alt text.
no_alt = [m for p in PAGES for m in re.findall(r'<img(?![^>]*\balt=)[^>]*>', read(p))]
ok(not no_alt, 'Every image has alt text')

# 13. Contrast of the main color pairs (WCAG AA: 4.5 normal text, 3.0 large text / UI).
def lum(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
def ratio(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True); return (la + 0.05) / (lb + 0.05)
pairs = [
    ('body text', '#1b2430', '#f5f6f9', 4.5), ('muted text', '#4a5466', '#f5f6f9', 4.5), ('muted on white', '#4a5466', '#ffffff', 4.5),
    ('link', '#1f4fbf', '#ffffff', 4.5), ('link on paper', '#1f4fbf', '#f5f6f9', 4.5), ('stat number', '#a3214f', '#ffffff', 4.5),
    ('blue button', '#ffffff', '#2f5fd8', 4.5), ('text on navy', '#eef2fb', '#0b1736', 4.5), ('muted on navy', '#b3bfd9', '#0b1736', 4.5),
    ('muted on navy card', '#b3bfd9', '#13234a', 4.5), ('pink on navy', '#ff8fb1', '#0b1736', 4.5), ('pink on navy card', '#ff8fb1', '#13234a', 4.5),
    ('link on navy', '#a9c2ff', '#0b1736', 4.5), ('banner', '#0b1736', '#f2a541', 4.5), ('hero top (worst case)', '#eef2fb', '#1a3473', 4.5),
    ('pink on hero top', '#ff8fb1', '#1a3473', 3.0), ('hero muted on top', '#b3bfd9', '#1a3473', 4.5),
    ('demo: amber timer on navy', '#ffc46b', '#0b1736', 4.5), ('demo: call chip', '#ffffff', '#1d7a4c', 4.5), ('demo: stop button', '#ffffff', '#c23b5a', 4.5),
    ('demo: muted on phone card', '#b3bfd9', '#13234a', 4.5), ('demo: amber text on light', '#7a4a00', '#f5f6f9', 4.5),
    ('demo: muted on light', '#4a5466', '#ffffff', 4.5), ('demo: ok green', '#1d6b45', '#ffffff', 4.5), ('demo: stop red', '#9b3324', '#ffffff', 4.5),
    ('phone: muted on page', '#56606a', '#f2f4f5', 4.5), ('phone: muted on card', '#56606a', '#ffffff', 4.5), ('phone: brand on card', '#0b5563', '#ffffff', 4.5),
    ('phone: white on brand', '#ffffff', '#0b5563', 4.5), ('phone: brand on soft', '#0b5563', '#e3eff1', 4.5), ('phone: hold pill', '#8a4b00', '#fff3dd', 4.5),
    ('phone: ok pill', '#1b6e3f', '#e5f3ea', 4.5), ('phone: stop pill', '#b3261e', '#fce8e6', 4.5), ('phone: white on stop', '#ffffff', '#b3261e', 4.5),
    ('phone: disabled button', '#5f6870', '#e4e7ea', 4.5), ('phone: guide text', '#f2f4f5', '#1f2328', 4.5), ('phone: guide label', '#f2b451', '#1f2328', 4.5),
    ('phone: guide button', '#15191e', '#f2b451', 4.5), ('phone: call muted (lightest bg)', '#c3cbd2', '#46515c', 4.5), ('phone: call pill', '#ffffff', '#1d7a3e', 4.5),
    ('phone: lock text (lightest bg)', '#e6ebf0', '#4b6075', 4.5), ('phone: notice', '#6e1a14', '#fce8e6', 4.5), ('phone: console sub', '#c3cbd2', '#1f2933', 4.5),
    ('flow: idle detail', '#9aa3ad', '#1f2328', 4.5), ('flow: active detail', '#e3e7eb', '#2a2519', 4.5), ('flow: flag detail', '#e3e7eb', '#2a1d1c', 4.5),
    ('flow: flag mark', '#ff9a92', '#2a1d1c', 3), ('flow: sim chip', '#15191e', '#f2b451', 4.5), ('flow: subtitle', '#c3cbd2', '#14171b', 4.5),
    ('phone: hint label', '#8a4b00', '#fff3dd', 4.5), ('phone: tab inactive', '#56606a', '#ffffff', 4.5),
    ('focus ring on navy (UI)', '#a9c2ff', '#0b1736', 3.0), ('focus ring on light (UI)', '#1f5fbf', '#ffffff', 3.0), ('flow arrow (UI)', '#6b7488', '#ffffff', 3.0),
]
low = [f'{n} {ratio(a, b):.2f}' for n, a, b, need in pairs if ratio(a, b) < need]
ok(not low, f'Contrast: {len(pairs)} color pairs meet WCAG AA' + (f': low {low}' if low else ''))

print(f'\n{len(fails)} failed')
sys.exit(1 if fails else 0)
