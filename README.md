<div align="center">

# 🏀 unpodimicah.com

**A portfolio you don't just scroll. You shoot it.**

<sub>Drag the ball back, aim, release. Every hoop unlocks a different part of me.</sub>

<br />

<img src="docs/readme/gameplay.gif" alt="Gameplay: shooting the ball into hoops that unlock sections of the portfolio" width="100%" />

<br />

<a href="https://unpodimicah.com"><img alt="Live site" src="https://img.shields.io/badge/play%20it-unpodimicah.com-e8622a?style=flat-square&labelColor=0d0c0a" /></a>
<img alt="No frameworks" src="https://img.shields.io/badge/frameworks-zero-f2ede3?style=flat-square&labelColor=0d0c0a" />
<img alt="Canvas physics" src="https://img.shields.io/badge/physics-hand%20written-f2ede3?style=flat-square&labelColor=0d0c0a" />
<img alt="Build step" src="https://img.shields.io/badge/build%20step-none-f2ede3?style=flat-square&labelColor=0d0c0a" />

</div>

<br />

## 🎯 The court

The hero is a side-view night court with four hoops hanging from the rafters. Each one is a chapter.

| | Hoop | Points | What it unlocks |
|---|---|:---:|---|
| 01 | **Who I am** | 2 | UVA CS with Distinction, what I care about, how I like to build |
| 02 | **What I build** | 2 | Genealogy Record Auditor, Lingua, open source, and more |
| 03 | **Where I've been** | 3 | Microsoft OSS, Morgan Stanley, PwC, AT&T, Bain |
| 04 | **Off the court** | 3 · *it moves* | Siena, Kotor, soul jazz, books, food |

**Scoring**

- 🟠 **Bucket**: the hoop's points
- 🫧 **Swish** (nothing but net): +1
- 🔥 **On fire** (3+ in a row): +1
- 🏆 Your best score is saved in your browser and shown in the footer

**Pro tips:** the dotted line only shows the *first half* of your arc, so you still need touch. Press <kbd>Space</kbd> for an auto-aimed practice shot. Sound can be muted from the scoreboard.

<table>
  <tr>
    <td width="66%"><img src="docs/readme/unlock.jpg" alt="Scoring a hoop opens an unlock card" /></td>
    <td width="34%"><img src="docs/readme/mobile.jpg" alt="The game on a phone" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Sink one and a card slides in with that chapter</sub></td>
    <td align="center"><sub>Fully playable on a phone</sub></td>
  </tr>
</table>

> **Just here to hire?** No shame. There's a *skip the game* link, a button for every section, and the page scrolls like any other site.

<br />

## 🧪 Under the hood

Everything is hand-written: plain HTML, CSS and JavaScript, with no libraries for the game.

- **Physics.** 6 sub-steps per frame, gravity scaled to the screen, circle-vs-point collisions for the rims, a segment collider for each backboard, floor bounces with spin and friction, and a gentle "shooter's touch" that nudges a ball that's already dropping toward the rim.
- **Fair on every screen.** Shot power scales with court size, and a sweep of about 13,000 simulated shots per viewport checks that every hoop can be scored on desktop and mobile.
- **Juice.** Swaying nets, particles, screen shake, motion trail, floating score text, and sounds synthesized live with the Web Audio API (no audio files).
- **Polite.** The loop pauses when the court is off-screen. Touch only takes over near the ball, so phones still scroll. `prefers-reduced-motion` is respected.
- **Light.** Images are WebP, about 0.44 MB in total.

<br />

## 🎨 Design

<table>
  <tr>
    <td><img src="docs/readme/work.jpg" alt="Work section" /></td>
    <td><img src="docs/readme/offcourt.jpg" alt="Off the court section" /></td>
  </tr>
</table>

A night-court editorial look: **ink** `#0d0c0a`, **paper** `#f2ede3`, and one loud **basketball orange** `#e8622a`.
The type is *Instrument Serif* for headlines, **Inter Tight** for body text, and `JetBrains Mono` for the scoreboard. There's film grain on top, scroll reveals, a skills marquee, and a bento grid for life off the court.

<br />

## 🗂 Project map

```
index.html     page structure and copy
styles.css     design system and layout
game.js        the court: physics, rendering, sound, scoring
script.js      unlock cards, scroll reveals, nav, contact form (EmailJS)
assets/        optimized images and the social share card
docs/readme/   the images on this page
CNAME          unpodimicah.com on GitHub Pages
```

<br />

## 🏃 Run it locally

```bash
git clone https://github.com/Micahscodingjourney/Portfolio.git
cd Portfolio
python3 -m http.server 8000
# open http://localhost:8000 and take a shot
```

Pushing to `main` deploys to GitHub Pages.

<br />

## ✏️ Make it yours

| Want to change... | Edit |
|---|---|
| Page copy | `index.html` |
| The blurb on an unlock card | `SECTIONS` in `script.js` |
| Where the hoops hang | `HOOPS_DESKTOP` / `HOOPS_MOBILE` in `game.js` (fractions of the court) |
| How hard it is | `R` (rim size), `MAXV` (shot power) and the shooter's-touch nudge in `game.js` |
| Colours and fonts | the `:root` variables in `styles.css` |

<br />

<div align="center">

**Micah Fossett** · UVA CS ’26 · [LinkedIn](https://www.linkedin.com/in/micahfossett/) · [GitHub](https://github.com/Micahscodingjourney)

<sub>Nothing but net. 🏀</sub>

</div>
