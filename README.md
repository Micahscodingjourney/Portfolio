# unpodimicah.com

Personal portfolio of Micah Fossett. The hero is a playable basketball court:
drag the ball back, aim, and release. Each hoop unlocks a different part of the site.

| Hoop | Unlocks |
|---|---|
| 01 · Who I am (2 pt) | About |
| 02 · What I build (2 pt) | Projects |
| 03 · Where I've been (3 pt) | Experience |
| 04 · Off the court (3 pt, moving) | Life outside work |

Swishes (no rim touched) are worth +1, and a streak of 3+ is "on fire" for another +1.
Press <kbd>Space</kbd> on the court for an auto-aimed practice shot. Best score is saved locally.

## Stack

Plain HTML, CSS and JavaScript, no build step. Hosted on GitHub Pages (see `CNAME`).

- `index.html`: page structure and content
- `styles.css`: design system (ink / paper / orange, Instrument Serif + Inter Tight + JetBrains Mono)
- `game.js`: canvas physics game (sub-stepped collisions, rim/backboard bounces, net animation, WebAudio sounds)
- `script.js`: unlock drawer, scroll reveals, nav, EmailJS contact form
- `assets/`: optimized WebP images and the social share image

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Editing

- Copy lives in `index.html`; the short "unlocked" blurbs live in `SECTIONS` in `script.js`.
- Hoop positions are in `HOOPS_DESKTOP` / `HOOPS_MOBILE` in `game.js` (fractions of the court size).
