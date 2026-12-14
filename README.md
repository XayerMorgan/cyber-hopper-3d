# Cyber Hopper 3D

[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8.svg)](./LICENSE)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL%203D-0b1324.svg)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6.svg)](https://www.typescriptlang.org/)
[![Zero Server](https://img.shields.io/badge/Standalone-Single--File%20HTML-4ade80.svg)](./index.html)

**Cyber Hopper 3D** is a high-resolution, embeddable 3D Frogger arcade game built with **Three.js**, **TypeScript**, and **Vite**. Pilot a cold-rolled stainless-steel **Cybertruck** across a 5-lane Protest Boulevard swarming with marching **Blue-Haired Hippies**, **Flower-Power Tie-Dye Peace Vans**, and **Kombucha Longboarders**, then ride **Driftwood Solar Barges** and **Submerging Peace-Pods** across the Sparkling Kombucha Canal to dock all 5 Cybertrucks at the **Tesla Superchargers**.

---

## Screenshots

### Title & Showroom Orbit
![Cyber Hopper 3D Title Screen](./docs/screenshots/title-screen.png)

### Arcade 3D Gameplay & Behind-the-Truck Chase Camera
| Classic 3D Arcade View | Over-the-Shoulder Chase Cam (`C`) |
| :---: | :---: |
| ![Arcade 3D Gameplay](./docs/screenshots/arcade-gameplay.png) | ![Chase Camera View](./docs/screenshots/chase-camera.png) |

### Responsive Website Embed Showcase (`embed-demo.html`)
![Responsive Website Embed Demo](./docs/screenshots/embed-showcase.png)

---

## Features

- **Zero-Server Single-File HTML (`index.html`)**: Compiled into a single self-contained HTML bundle with inlined CSS, Three.js WebGL engine, procedural PBR textures, and Web Audio synthesizer—works immediately over `file://` (double-click in Finder/Explorer) or dropped onto any static host, CMS, or `<iframe>`.
- **High-Resolution 3D Graphics & Post-Processing**:
  - Faceted 30X brushed stainless-steel exoskeleton with procedural micro-grain bump/roughness maps and custom PMREM sunset-studio reflections.
  - Armor Glass, animated 4-foot single Giga-Wiper, rotating octagonal aero Cyber-wheels, forward spotlight beams, and `UnrealBloomPass` glowing front/rear LED lightbars.
- **Animated Blue-Haired Hippie Hazards & Canal Mechanics**:
  - **Rows 1–5 (Protest Boulevard)**: Marching hippie clusters (4 vivid blue hairstyles: electric-blue afro with flower headband, neon-cyan mohawk, cobalt twin braids, sky-blue man-bun + rose-tinted glasses + tie-dye vests + protest placards), retro Tie-Dye Peace Microbuses, and fast Kombucha Longboarders.
  - **Row 6 (Organic Median)**: Raised safe-zone breather strip.
  - **Rows 7–11 (Sparkling Kombucha Canal)**: Ride moving Driftwood Solar Barges and Submerging Peace-Pods (which flash amber/red warning rings before diving underwater).
  - **Row 12 (5 Tesla Supercharger Bays)**: Dock a Cybertruck into all 5 stalls—collecting rotating **48V Megapack** bonus pickups along the way—to clear the wave and ramp up traffic speed.
- **Procedural Synthwave Web Audio**: Zero external audio files required; synthesizes electric torque hops, dual-oscillator Cyber-horn blasts, acoustic guitar/tambourine collisions, water splashes, Supercharger chords, and an optional electro-bassline loop.
- **Size-Aware Container-Query HUD**: Uses CSS `@container` queries + `ResizeObserver` + dynamic camera FOV scaling so the UI and all 13 columns remain framed inside narrow mobile sidebars (`390px`), square cards, `16:10` article embeds, or `21:9` hero banners.

---

## Quick Start (Play Instantly)

1. **No server needed**: Clone or download this repository and open [`index.html`](./index.html) directly in any modern browser.
2. **Test responsive website embedding**: Open [`embed-demo.html`](./embed-demo.html) to preview live container presets (`Article 16:10`, `Hero 21:9`, `Square 1:1`, and `Sidebar 390px`).

---

## Controls & Help Guide

| Action | Desktop Keyboard | Mobile / Touch |
| :--- | :--- | :--- |
| **Hop Forward / Back / Left / Right** | `W A S D` or `Arrow Keys` | Swipe in any direction, Quick-Tap (forward), or use on-screen D-Pad |
| **Cyber-Horn** *(startles & briefly slows nearby hippies)* | `Space` or `H` | Tap `HORN` button (3-second cooldown) |
| **Cycle 3D Camera** (`Arcade` → `Chase` → `Isometric`) | `C` | Click `🎥 ARCADE` button in HUD |
| **Pause / Resume** | `P` | Click `⏸` button in HUD |
| **Mute / Unmute Audio** | `M` | Click `🔊` button in HUD |
| **Toggle Fullscreen** | `F` | Click `⛶` button in HUD |
| **Start / Reboot Game** | `Enter` or `Space` | Tap `LAUNCH CYBERTRUCK` / `PLAY AGAIN` |

### Scoring & Rules
- **Forward Progress**: `+25 pts` for each new row advanced per truck.
- **Supercharger Dock**: `+250 pts` + `5 × remaining 48V battery seconds`.
- **48V Megapack Pickup**: `+300 pts` when docking into a bay displaying the spinning golden octahedron.
- **Wave Supercharged (All 5 Stalls Filled)**: `+1,000 pts` fleet bonus and advances to the next wave with faster lane speeds.
- **Lives**: You start with **3 Cybertrucks** (`▲▲▲`). Touching a hippie/van, falling into the canal, crashing into the flower hedges between stalls, or draining your **48V battery bar** costs 1 truck.

---

## Embedding Into Any Website

Host [`index.html`](./index.html) (or `dist/index.html` after building) anywhere and drop this responsive snippet into your HTML, Markdown, WordPress Custom HTML block, Webflow, or React/Vue page:

```html
<div style="position:relative;width:100%;max-width:960px;aspect-ratio:16/10;border-radius:12px;overflow:hidden;box-shadow:0 16px 40px rgba(0,0,0,0.45);">
  <iframe
    src="https://your-domain.com/path/to/index.html?embed=1"
    title="Cyber Hopper 3D"
    style="width:100%;height:100%;border:0;"
    allow="fullscreen; autoplay"
    loading="lazy"
  ></iframe>
</div>
```

*(Tip: You can also click the **`</> EMBED`** button in the top-right HUD of the game to copy a ready-made snippet.)*

### URL Query Parameters

Customize embedded behavior via URL query flags on `index.html`:

| Parameter | Values | Default | Description |
| :--- | :--- | :--- | :--- |
| `embed` | `1` | `0` | Hides the `</> EMBED` button inside the HUD toolbar (auto-enabled when inside an `<iframe>`). |
| `autostart` | `1` | `0` | Skips the title screen overlay and launches straight into Wave 1. |
| `muted` | `1` | `0` | Boots the game with sound effects and synth bassline muted. |
| `cam` | `arcade`, `chase`, `isometric` | `arcade` | Selects the starting 3D camera perspective. |

Example: `index.html?embed=1&autostart=1&muted=1&cam=chase`

### Programmatic JavaScript API

When mounted directly or accessed via same-origin `iframe.contentWindow.CyberHopper.game`, the game exposes:

```js
const { game } = window.CyberHopper;

game.startNewGame();          // Reset score/lives and start Wave 1
game.togglePause();           // Pause or resume simulation
game.cycleCameraMode();       // Cycle 'arcade' | 'chase' | 'isometric'
game.triggerHorn();           // Fire Cyber-Horn shockwave
game.audio.setMuted(true);    // Mute or unmute Web Audio engine
game.destroy();               // Dispose WebGL context, ResizeObserver, and AudioContext
```

---

## Development & Building From Source

### Prerequisites
- **Node.js** `18+` and **npm** `9+`

### Commands

```bash
# Install dependencies (Three.js, TypeScript, Vite)
npm install

# Type-check TypeScript, bundle with Vite, and rebuild standalone index.html + dist/
npm run build

# Start local Vite dev server
npm run dev
```

### Project Structure

```text
.
├── index.html                  # Self-contained single-file 3D game (ready for file:// or hosting)
├── embed-demo.html             # Multi-size responsive website embed test harness
├── scripts/
│   └── build-standalone.mjs    # Inlines minified Vite CSS + IIFE JS bundle into index.html & dist/
├── docs/
│   └── screenshots/            # Gameplay, camera angle, and embed showcase screenshots
├── src/
│   ├── template.html           # Clean HTML template used by build-standalone.mjs
│   ├── style.css               # Container-query HUD, responsive clamp() typography, native <dialog>
│   ├── main.ts                 # DOM bindings, keyboard/touch/swipe handlers, URL param parser
│   ├── game.ts                 # Core Frogger loop, lane spawning, physics, bloom composer, cameras
│   ├── audio.ts                # Procedural Web Audio API sound effects & electro-bassline synth
│   ├── textures.ts             # Procedural brushed steel PBR maps, asphalt, tie-dye, protest signs, PMREM sky
│   ├── particles.ts            # Pooled 3D particle bursts (tie-dye petals, water splash, 48V sparks, horn ring)
│   └── models/
│       ├── cybertruck.ts       # Custom planar exoskeleton geometry, Armor Glass, Giga-Wiper, wheels, LEDs
│       ├── hippies.ts          # 4 blue-haired hippie rigs, Tie-Dye Peace Vans, skaters, rafts, diving pods
│       └── world.ts            # Plaza, 5-lane road, median, animated water canal, 5 Supercharger bays
├── LICENSE                     # MIT License
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## License

Released under the [MIT License](./LICENSE).
