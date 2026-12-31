# Sunset Coupe '74

A single-file 3D retro driving and crash-junction arcade game built with plain JavaScript, [Three.js](https://threejs.org/) (CDN), procedural canvas textures/thumbnails, and the Web Audio API. No external image or audio files required.

## Play

Open `index.html` directly in any modern browser (or serve the folder with any static HTTP server).

## Modes

- **Free Drive (4 Worlds):** Golden-Hour Beach, Neon Night Bay, Red Canyon Highway, and Dockyard at Dusk. Drive through traffic, drift for multipliers, weave near misses, and set a high score in 90-second runs.
- **Crash Junctions (8 Intersections):** Aim your 1974 fastback coupe, launch into oncoming cross-traffic to trigger a slow-motion chain reaction, fire the Crashbreaker blast with `Space`, and earn Bronze, Silver, or Gold medals by total damage.

## Controls

- **Drive:** Arrow keys or `W`/`A`/`S`/`D` (plus on-screen touch controls on mobile)
- **Drift:** `Down` + Left/Right (brake + turn) or `Shift` + Left/Right
- **Launch / Crashbreaker:** `Space` (Crash Junctions)
- **Pause / Restart:** `Esc` or `P` / `R`

Scores, personal bests, and medals are saved locally in the browser via `localStorage`.
