# FONTROT

A notes PWA where every character you type lands in a different font,
cycling through nine faces in order (1, 2, 3, … 9, 1, 2, 3, …).

## Setup

1. Drop your nine font files into `fonts/`, named `font-1.ttf` through
   `font-9.ttf`. See `fonts/README.md` for details (other formats work too).
2. That's it — no build step, no dependencies. It's plain HTML/CSS/JS.

## Run locally

Open `index.html` directly, or serve the folder so the service worker
and manifest behave (double-clicking the file uses the `file://`
protocol, which some browsers restrict):

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Host on GitHub Pages

1. Create a new repo (or use an existing one) and push this folder's
   contents to it:

   ```bash
   git init
   git add .
   git commit -m "FONTROT: initial commit"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

2. On GitHub: **Settings → Pages → Build and deployment → Source**,
   choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Wait a minute for the first deploy, then visit:

   ```
   https://<your-username>.github.io/<your-repo>/
   ```

4. On a phone or desktop, open that URL in Chrome/Edge/Safari — you
   should see an "install" prompt (or use the browser's own
   "Add to Home Screen" / "Install App" menu item) to add it as a PWA.

## How the font assignment works

`app.js` gives every character in a note its own random font, drawn
from nine faces each time you type — not a repeating 1-2-3 sequence.
Each character's font is locked in once it's typed (so text doesn't
re-shuffle every time you edit elsewhere in the note): when you type,
delete, or paste, the app diffs the old and new text, keeps the fonts
of characters that didn't change, and only rolls new dice for the
characters that actually changed.

Those per-character assignments map to CSS classes `fc-1` … `fc-9`,
which point at `@font-face` families `rot-1` through `rot-9` in
`style.css` — themselves pointing at `fonts/font-1.ttf` through
`fonts/font-9.ttf`.

The editor is a `contenteditable` div, but the DOM is fully rebuilt on
every keystroke so the per-character spans stay correct — caret
position is measured before the rebuild and restored after, so typing
still feels normal. Enter inserts a literal `\n` character rather than
a new block element, which keeps the character-index math simple.

## Notes storage

Notes are saved to the browser's `localStorage` on this device —
there's no server or account. Each note stores its text alongside the
locked-in font choice for every character, so reopening a note won't
reshuffle it. Clearing site data / browser storage will remove
everything, and notes won't sync across devices unless you wire up
your own backend.

## Files

```
index.html    — app shell / markup
style.css     — design tokens, layout, @font-face declarations
app.js        — note CRUD, per-character rendering, PWA wiring
manifest.json — PWA install metadata
sw.js         — offline caching (app shell + runtime font caching)
icons/        — app icons (192, 512, and a maskable 512 variant)
fonts/        — put font-1.ttf … font-9.ttf here
```
