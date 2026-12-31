# Sunset Coupe '74 — Realism & Physics Evolution

A single-file 3D retro open-world driving and crash-junction simulation built with plain JavaScript, [Three.js](https://threejs.org/) (`r128` CDN), procedural canvas textures/thumbnails, and the Web Audio API. No external image or audio files required.

**Live:** [https://gangwar-racing.cloud.run](https://gangwar-racing.cloud.run)

## Features

- **4 Open-World Districts:** Seamless 5×5 road grid (25 intersections, traffic lights, streetlamps, and themed blocks) with a live minimap radar across *Golden-Hour Beach*, *Neon Night Bay*, *Red Canyon Highway*, and *Dockyard at Dusk*.
- **8 Crash Junctions:** Aim and launch into flowing cross-traffic (including buses and explosive fuel tankers) for slow-motion chain reactions, Crashbreaker blasts (`Space`), and Bronze/Silver/Gold medals.
- **Advanced Vehicle Physics:** Fixed-timestep (`1/60s`) planar vehicle dynamics with engine torque curve, 5-speed automatic transmission & gear ratios, weight transfer, speed-sensitive steering, understeer/oversteer balance, ABS-inspired braking modulation (`ABS` HUD indicator), independent 4-corner wheel suspension movement, wet-road/off-road grip variation, and damage-induced steering pull / power loss.
- **Crash Physics & Replay:** Mass-based collision impulses, yaw spin on off-center impacts, 4-zone deformation, **8 detachable 3D parts** (front/rear bumpers, hood, wing, left/right doors, left/right side mirrors), directional sparks, glass shards, engine smoke, chassis recovery (`R`), and a **slow-motion crash replay camera** (`V`).
- **Intelligent Traffic AI & Challenges:** Personalities (`cautious`, `normal`, `aggressive`), headway braking with glowing brake lights, emergency braking, red-light yielding, intersection turns, aggressive overtaking, collision knockback, configurable density (`Light` / `Normal` / `Dense`), **Speed Trap gates**, and **Drift Zones (2×)**.
- **5 Camera Modes & Dynamic FOV:** `Chase`, `Close`, `Hood`, `Bumper`, and unobstructed first-person `Cockpit` (with rotating steering wheel overlay) + speed-based FOV (`60° → 74°`).
- **Garage & Telemetry Stats:** 6 retro 1974 paint/stripe liveries (3 unlocked by default, 3 unlockable by drift/speed/crash milestones) + 12 persistent driving & vehicle condition telemetry cards saved in `localStorage`.
- **Dynamic World & Audio:** Day/Night cycle (`T`), Weather system (`Y`: Clear / Rain / Storm with wet road sheen, rain streaks, lightning flashes, thunder), Doppler-inspired passing traffic whoosh, ABS brake pulse, gear shift sounds, tire screech, and glass shatter audio.

## Controls

- **Drive:** Arrow keys or `W`/`A`/`S`/`D` (plus mobile touch controls)
- **Handbrake / Drift:** `Shift` or `Space`, or `Down` + Turn
- **Camera:** `C` (`Chase` / `Close` / `Hood` / `Bumper` / `Cockpit`)
- **Slow-Mo Replay:** `V` (`Esc` to exit)
- **Recover & Repair / Restart:** `R`
- **Time / Weather:** `T` / `Y`
- **Pause:** `Esc` or `P`

## Run Locally & Deploy

- **Local:** Open `index.html` in a browser or run `node server.js` (listens on `PORT`, default `8080`).
- **Cloud Run Deploy:** `gcloud alpha run deploy gangwar-racing --source . --no-build --base-image=nodejs22 --run-upload --region=asia-east1 --allow-unauthenticated --max=1 --no-cpu-boost`
