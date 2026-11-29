# Apex Mayhem: technical audit and roadmap

This is Milestone 1 of the simulator upgrade. It was written after reading the whole 3D game file
(`public/apex-mayhem-3d.html`), the top-down game (`public/apex-mayhem.html`), the start page
(`games/index.html`) and the GitHub Pages workflow (`.github/workflows/deploy-games.yml`).
Branch: `claude/upbeat-ride-3hafb9` (not yet merged into `main`).

## 1. Architecture map (3D game)

Everything lives in one HTML file: markup, CSS and one classic `<script>`. three.js r128 loads from cdnjs.

| Area | Where (function names) | How it works |
|---|---|---|
| Main loop | `frame()` | `requestAnimationFrame`; the simulation runs in a fixed 1/120 s step through an accumulator (`acc`), and rendering runs once per frame without interpolation. |
| Simulation step | `step()` | `raceControl` (weather, breakdowns, VSC) → `computeFlags` (tow, blue and yellow flags) → per car input (`readInput` for humans, `aiInput` for AI) → `physics` → `collide` → `updateTrackPos` + `walls`. |
| Track model | `buildTrack()` | The circuit outline (from the f1-circuits dataset) is resampled every 8 units (1.52 m) and smoothed. It stores the centre line, tangent angle, normal, curvature, a minimum-curvature racing line (`rl`, `rk`), an AI speed profile (`vt`), clearance to neighbouring sections, the pit-lane polyline and pit-box indices. The circuit is flat with a constant half-width `HW`. |
| Track position | `updateTrackPos()` | Nearest centre-line sample within ±24 samples, giving progress, lap, sector and mini-sector timing, lateral offset, on-track/pit-lane flags, track limits and the lap/finish logic. |
| Car physics (before this upgrade) | `physics()` | A point mass. Heading changes directly at `steer × omegaMax(speed, μ)`, and lateral velocity decays exponentially. Longitudinal force is power/traction limited, with drag and braking. There is no yaw inertia, no slip angles, no weight transfer, no gearbox, no tyre or brake temperature. |
| Collisions | `collide()`, `walls()` | Circle-versus-circle impulses between cars and lateral clamps at the barriers. Heavy impacts add front-wing damage. |
| AI | `aiInput()` | Pure-pursuit steering towards a point on the racing line, a speed plan from `T.vt`, a lane offset to overtake or let a leader through, and pit, weather and VSC decisions. Driver skill is one scalar. |
| Rendering | `buildScene()`, `makeCarMesh()`, `syncCars()`, `render()` | three.js meshes for the track, scenery and cars. Each split-screen viewport renders the scene separately (plus a rear-view mirror pass and a shadow-map update). |
| Input | `readInput*()`, `pollPads()`, `keydown` | Keyboard sets A/B, gamepads, and "keyboard + controller" players. Menus are edge-triggered. |
| UI | `renderLobby()`, `buildHud()`, `updateHud()`, `showResults()` | HTML overlays; the HUD and timing tower are rebuilt on timers (0.08 s and 0.25 s). |
| Audio | `beep()`, `updateEngines()` | WebAudio oscillators. |

## 2. Feature inventory (all retained)

Eight circuits; single race, championship, Real and Arcade rules; qualifying; up to 22 cars and 4 local
players in split-screen; keyboard, controller and mixed input; rumble; six cameras with a mirror; weather
(dry, wet, changing) with five tyre compounds; tyre wear; battery boost and Overtake Mode; pit stops;
penalties (track limits, jump start, VSC speeding); breakdowns, yellow flags and VSC; front-wing damage;
sector timing and gaps; minimap; timing tower; team radio; Graphics High/Low.

## 3. Findings

### Physics approximations (highest-impact)
1. Steering rotates the heading directly and is capped at the grip limit, so the car can never exceed its
   grip: there is no real understeer, oversteer or spin, and no yaw inertia.
2. Grip is one number per car: no front/rear split, no weight transfer, no load sensitivity.
3. No tyre temperature; tyre wear is one percentage.
4. No gearbox: the displayed gear and the engine sound are derived from speed.
5. Brakes have no temperature, lock-up or balance.
6. Kerbs are visual only; there is no suspension.
7. Slipstream is on/off rather than distance based, and dirty air is not modelled.

### Bugs
- **Tyre-wear multipliers commented out.** In `physics()`, a comment absorbed `if(deploy) w*=1.4; if(grass) w*=1.5;`,
  so battery deployment and driving on grass did not add wear. (Fixed in Milestone 2: `c.wearBoost`.)

### AI limitations
- One skill number per driver: no aggression, consistency, wet skill or defending.
- At lights out every AI car applies full throttle on the same frame.
- Overtaking is a lane offset; there is no deliberate defending and there are no mistakes.

### Rendering and performance
- The shadow map is re-rendered for every viewport and the scene is drawn again for each mirror: with
  4 players that is up to 8 scene renders and 4 shadow renders per frame.
- The HUD and timing tower are rebuilt with `innerHTML` on timers.
- `computeFlags` and `collide` are O(n²) per step (about 58,000 pair checks per second with 22 cars):
  acceptable, but they could use the track index to skip far-apart cars.
- No measurements yet on a real graphics card: the development machine has software rendering only
  (about 6–10 frames per second).

### Duplicate or hardcoded logic
- The top-down game is an older copy of the same rules code; it shares nothing with the 3D game.
- Many tuning numbers are inline; the new physics puts its parameters in one `VEH` object.

## 4. Roadmap

| Milestone | Scope | Status |
|---|---|---|
| 1 | This audit | Done |
| 2 | Vehicle dynamics: bicycle model with slip angles and yaw inertia, Pacejka-style tyre curve, weight transfer, load sensitivity, combined grip, engine/RPM/8-speed gearbox (auto and manual), brakes with temperature, fade, lock-up and ABS, assists, kerbs and suspension, aero with DRS zones and dirty air, fuel mass, tyre temperature and wear coupled to grip | Done (see section 5) |
| 3 | Tyres and weather: tyre pressure, a drying racing line, light/heavy rain types | Next |
| 4 | AI: driver attributes, defending, side-by-side racing, contextual mistakes, strategy (undercut and overcut) | Planned |
| 5 | Tracks: elevation, kerb types, circuit-specific environments | Planned |
| 6 | Race weekend: practice, formation lap, results and podium | Planned |
| 7 | Pit crew animation, the wider damage model | Planned |
| 8 | Car detail, cockpit, HUD and menu polish, audio | Planned |
| 9 | Multiplayer and performance work, measured on real hardware | Planned |
| 10 | Final QA | Planned |

## 5. Milestone 2 results: vehicle dynamics

### What changed (all functional, all affect driving)
- **Model.** `vehicleStep()` is a bicycle model with yaw inertia, run in four sub-steps per 1/120 s step
  (480 Hz) for stability. Front and rear axle forces come from their own slip angles through a Pacejka-style
  curve (peak at about 6°, about 80% grip when sliding). Loads include the static split (45.8% front),
  downforce with a 42% front aero balance, longitudinal weight transfer, and lateral transfer split 58/42
  front/rear with tyre load sensitivity. Combined grip uses a friction ellipse. Below walking pace the
  model blends into kinematic steering. Parameters live in `VEH`.
- **Engine and gearbox.** Power curve, 8 gears, rev limiter, engine braking. Automatic (default) or
  Manual (D-pad, E/Z, ]/[). The HUD gear, RPM bar, shift lights and engine sound come from the real RPM.
- **Brakes.** 58% front balance, temperature with cold-brake and fade effects, lock-ups and flat spots.
  ABS (assists) works within the grip the cornering load leaves.
- **Assists.** Full: ABS, traction control, stability control and a steering assist that stops at the
  front tyres' peak slip. Medium: ABS and traction control. Off: none. Arcade mode always uses Full.
- **Tyres.** Surface and core temperatures per axle, heated by sliding power and rolling, cooled by
  airflow and water. Grip follows mostly core temperature (optimum: Soft 92, Medium 100, Hard 108,
  Inter 65, Wet 55 °C). Wear per axle comes from distance and sliding, with overheating adding wear.
  Tyres are fitted from blankets at 70 °C (55 °C for wet tyres).
- **Aero.** DRS zones on the longest flat-out straights, with a detection point; eligibility is within
  1 s from lap 3 in races, never in the wet or under VSC, and braking closes the wing. A continuous tow
  cuts drag up to 22% and dirty air cuts downforce up to 12%. Front-wing damage now removes front downforce.
- **Kerbs and suspension.** Kerbs reduce grip and add yaw disturbance. Chassis pitch, roll and heave
  follow acceleration, aero squat and kerbs through spring–dampers and are shown on the car model.
- **Fuel.** Starting fuel is sized to the race; consumption follows throttle and RPM and adds mass.
- **Collisions.** Off-centre car contact and barrier hits now produce yaw.
- **AI.** It plans corner and braking speeds from the model's own grip (`latCapacity`, `brakeCapacity`,
  `cornerSpeedM`, with combined braking-and-cornering grip). It uses a path-tracking controller
  (curvature feed-forward plus heading and lateral error, with yaw damping) and keeps the front tyres
  near peak slip. It trail-brakes, eases the throttle progressively, keeps a following distance, leaves
  room side by side, only changes line when not cornering hard, slows for dirty air, uses DRS, has
  individual reaction times at the start, recovers from going off (slow rejoin, reversing out), and
  plans pit entries.

### Measured (automated tests; no physical hardware)
| Test | Result |
|---|---|
| 0–100 / 0–200 km/h | 2.4 s / 4.8 s |
| Top speed | 330 km/h, 343 km/h with battery deploy |
| Braking 300→0 km/h | 98 m with ABS (peak about 5.7 g), 117 m without ABS (lock-ups) |
| Cornering capacity (model) | 2.3 g at 80 km/h, 3.8 g at 200 km/h, 5.6 g at 300 km/h |
| Corner speed by radius | 15 m: 64 km/h; 30 m: 96 km/h; 60 m: 154 km/h |
| Traction control off, full throttle mid-corner at 90 km/h | Wheelspin and rear slip (power oversteer) |
| Solo AI laps (3 laps, Hard), latest run | 0–0.8% off-track on 5 circuits; 6–11% on Monza, Silverstone and Budapest (varies by run) |
| AI best laps vs real poles | About 7–24% slower (for example São Paulo 1:19.0, Spielberg 1:15.4, Monza 1:24.3) |
| 12-car races | Monza 1.9%, Sakhir 1.8%, Silverstone and Zandvoort about 3.5% off-track; all cars finished |
| 22-car race (Spielberg) | 5.1% off-track; all cars finished |
| Changing weather, 12 cars (São Paulo) | 2.8% off-track; 1–3 stops per car |

### Known issues after Milestone 2
- Some AI cars miss the pit entry when several cars pit on the same lap; if they never pit, the
  two-compound rule disqualifies them (1–5 cars in some races).
- AI is slower than real pole times by about 7–24% and still has occasional off-track moments at specific
  corners (for example Monza 5.0–5.5 km and Budapest 3.6 km).
- Keyboard driving with Assists Off is very hard (on/off throttle spins the rear). The simulated keyboard
  driver used for testing is crude; **no human has test-driven the new model yet**.
- Measured on software rendering only; real-hardware frame rates are still unmeasured.
- The top-down game does not have the new physics.
