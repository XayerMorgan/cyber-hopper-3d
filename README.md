# Cyber Hopper 3D

High-resolution embeddable 3D Frogger arcade game built with **Three.js**, **TypeScript**, and **Vite**. Pilot an angular stainless-steel Cybertruck past waves of marching Blue-Haired Hippies, Flower-Power Tie-Dye Peace Vans, and Kombucha Longboarders, then ride Solar Barges and Submerging Peace-Pods across the Kombucha Canal to dock all 5 trucks at the Tesla Superchargers.

## Quick Start

- **Zero-Server Instant Play**: Open `index.html` directly in any browser (works over `file://` or any static web host — CSS, Three.js, procedural PBR textures, and Web Audio synth effects are bundled into a single self-contained file).
- **Embed Showcase**: Open `embed-demo.html` to preview responsive embedding across Article (`16:10`), Hero (`21:9`), Square (`1:1`), and Mobile/Sidebar (`390px`) containers.

## Development & Build

```bash
npm install
npm run build   # Type-checks, bundles with Vite, and regenerates standalone index.html & dist/
npm run preview
```

## Website Embed Snippet

```html
<div style="position:relative;width:100%;max-width:960px;aspect-ratio:16/10;border-radius:12px;overflow:hidden;box-shadow:0 16px 40px rgba(0,0,0,0.45);">
  <iframe
    src="/path/to/index.html?embed=1"
    title="Cyber Hopper 3D"
    style="width:100%;height:100%;border:0;"
    allow="fullscreen; autoplay"
    loading="lazy"
  ></iframe>
</div>
```

### Optional URL Parameters
- `?embed=1` — Hides the embed-snippet button inside the HUD toolbar
- `?autostart=1` — Skips the title overlay and starts gameplay immediately
- `?muted=1` — Starts with audio muted
- `?cam=arcade|chase|isometric` — Sets the initial 3D camera mode

## Controls
- **Move / Hop**: `WASD` or `Arrow Keys` (or Swipe / Tap / Touch D-Pad on mobile)
- **Cyber-Horn** (startles nearby hippies): `Space` or `H`
- **Switch 3D Camera**: `C`
- **Pause / Mute / Fullscreen**: `P` / `M` / `F`
