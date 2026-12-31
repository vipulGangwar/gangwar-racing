# Sunset Coupe '74

A single-file 3D retro driving and crash-junction arcade game built with plain JavaScript, [Three.js](https://threejs.org/) (CDN), procedural canvas textures/thumbnails, and the Web Audio API. No external image or audio files required.

**Live:** [https://gangwar-racing.cloud.run](https://gangwar-racing.cloud.run)

## Milestone 1 — Open World & Advanced Vehicle Physics

- **Open-World Driving (4 Districts):** Seamless 5×5 road grid (25 intersections, traffic lights, streetlamps, sidewalks, and themed blocks) with a live minimap radar across *Golden-Hour Beach*, *Neon Night Bay*, *Red Canyon Highway*, and *Dockyard at Dusk*.
- **Advanced Vehicle Physics:** Fixed-timestep (`1/60s`) planar bicycle physics with torque curve, 5-speed automatic transmission, weight transfer (pitch/squat/roll), tire grip & slip angle, wet-road grip loss, 4-corner spring-damper suspension visuals, tire smoke, and pooled asphalt skidmarks.
- **Crash Physics:** Front/rear/side impact deformation, detachable bumpers/hood/spoiler as tumbling 3D debris, directional sparks, shimmering glass shards, engine smoke when damaged, chassis integrity gauge, and one-key recovery/repair (`R`).
- **World Simulation:** Traffic AI (headway car-following with glowing brake lights, red-light yielding, intersection turns), dynamic Day/Night cycle (`Auto` / `Dawn` / `Day` / `Golden Hour` / `Dusk` / `Night`), Weather system (`Clear` / `Rain` / `Storm` with rain streaks, wet road sheen, lightning flashes, and procedural rain/thunder audio), and dynamic headlights/streetlamps.
- **Performance & Settings:** Quality presets (`Auto` / `Low` / `Medium` / `High`), live FPS readout toggle, and pooled FX saved in `localStorage`.
- **Crash Junctions (8 Intersections):** Slow-motion chain reactions with tankers, buses, Crashbreaker blast (`Space`), and Bronze/Silver/Gold medals.

## Controls

- **Drive:** Arrow keys or `W`/`A`/`S`/`D` (plus on-screen touch controls on mobile)
- **Handbrake / Drift:** `Shift` or `Space`, or `Down` + Left/Right
- **Recover & Repair / Restart:** `R` (Free Drive recovers onto nearest avenue; Crash Junctions restarts)
- **Time / Weather / Camera:** `T` / `Y` / `C`
- **Pause:** `Esc` or `P`
