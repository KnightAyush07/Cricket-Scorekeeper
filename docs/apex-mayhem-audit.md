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
| 5 | Tracks: elevation, kerb types, circuit-specific environments | Environments, barriers, run-off and crowds done (section 6); elevation and kerb types not started |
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

## 6. Milestone 5 (part 1): circuit environments, barriers, run-off and crowds

### What changed
- **Run-off is now a real surface.** Each circuit has a run-off style, simplified from the real venue:
  gravel traps at Monza, Silverstone, Spa, Budapest and Zandvoort; asphalt run-off at Spielberg,
  São Paulo and Sakhir. It is placed on the outside of every corner (both sides for asphalt), and
  `updateTrackPos` sets `c.surfType` (`track`, `pit`, `grass`, `gravel`, `tarmac`).
  - Gravel: grip ×0.36 and a rolling drag that grows with speed (0.07 g when slow, up to 0.45 g from
    about 145 km/h), so a fast car digs in and a slow car can crawl out. It also rumbles harder.
  - Asphalt run-off: grip ×0.88 and normal rolling drag. It still counts as off track for track limits.
- **Barriers follow the collision line** (`wallAt`) and change type by location: concrete walls
  (red-and-white) by the pits and in tight sections, TecPro blocks outside fast corners, tyre walls with
  a belt outside slow corners, two-rail armco on posts elsewhere, and catch-fence posts (High graphics).
- **Crowds.** Grandstands with stepped seating (main straight opposite the pits with a roof; up to 7
  stands, or 4 on Low, outside the big braking zones; open spectator banks at slow corners). They are
  only placed where they do not reach another part of the circuit. Spectators are instanced (about
  3,500–9,500 per circuit, half on Low) in team and other shirt colours; a vertex shader makes about a
  quarter of them jump.
- **Structures.** Two-storey pit building, team motorhomes, a race control tower, a sponsor bridge over
  the longest straight away from the pits, and camera towers.
- **Landscape by circuit.** Ground (grass, dry grass, desert sand, dunes), hill height and colour, and
  tree type and count (pine, deciduous, palms, mixed); São Paulo also gets city buildings.

### Measured (automated tests; no physical hardware)
| Test | Result |
|---|---|
| Coasting 200→50 km/h, no barrier | Gravel 188 m, grass 308 m, asphalt run-off 345 m |
| 0→60 km/h from standing, full throttle | Gravel 8.7 s, grass 4.0 s, asphalt run-off 1.8 s |
| Solo AI laps (3 laps), all 8 circuits | 0–2.7% off track on 7 circuits; Monza varies 0–9% per run (same range as the build before this change, measured side by side) |
| 12-car races, all 8 circuits | All cars finished; 1.4–3.8% off track (Milestone 2: 1.8–3.5%) |
| Scene build time | 33–99 ms per circuit |
| Triangles per view (software renderer count) | High about 450–480k (was about 160k), Low about 170–190k (was about 95k); draw calls about 280–300 (was about 215–230) |

### Problem found and fixed during testing
- With a fixed 0.32 g gravel drag, the AI car got stuck in a Silverstone gravel trap (1 lap in 400 s).
  The speed-dependent drag fixed it (3 laps, 0% off track).

### Known issues
- Frame rate on real graphics cards is still unmeasured; the scene is heavier than before.
- Monza: the AI sometimes leaves the track around 5.0–5.5 km and in some runs loses a lot of time
  (also seen in the previous build).
- The pit-entry problem from Milestone 2 remains (DSQs under the two-compound rule in some races).
- The circuits are still flat; there is no elevation yet.

## 7. Driving aids and barrier collisions

### What changed
- **Separate driving aids** replace the single Assists setting (they apply to all human players; Arcade rules
  switch ABS, traction and stability control on):
  - *Brake assist* Off / Low / High. It compares the car's speed with the speed plan the AI uses (`T.vt`,
    scaled to the tyres' current grip, wetness and distance from the racing line) over the next ~0.15 s.
    High brakes as hard as needed and lifts the throttle; Low adds up to 55% braking when the car is more
    than 6 km/h too fast. The HUD shows "Brake assist" while it acts.
  - *ABS* On / Off; *Traction control* Full / Medium (lets a little wheelspin through) / Off;
    *Stability control* On / Off (yaw control plus the steering limit at the front tyres' peak slip).
- **Barrier collisions use the car's footprint** (front wing to rear wing, wheel to wheel) instead of its
  centre point, so no part of the car goes into a barrier. The contact is a rigid-body impulse at the
  corner that touches, with restitution and friction per barrier type (`BARRIERS`), so off-centre hits
  spin the car. Tyre walls and TecPro blocks are pushed back by hard hits (up to about 1.1 m and 0.7 m)
  and stay deformed for the rest of the race; the tyres, belt and blocks move on screen. Barrier models
  now sit exactly on the collision line. The pit-lane outer wall still uses the car's centre.

### Measured (automated tests; no physical hardware)
| Test | Result |
|---|---|
| Crashes into each barrier type (150 km/h at 30°, 250 km/h at 15°, 120 km/h at 80°) | No part of the car past the barrier face in any case |
| Speed 0.5 s after the hit | Tyre wall 0–2 km/h (car caught); TecPro 22–135; concrete 23–201; armco 30–204 (glancing hits keep speed) |
| Barrier pushed back | Tyre wall 0.54–0.74 m, TecPro 0.30–0.67 m, concrete 0 |
| A driver who steers well but never brakes (lifts only), 2 laps | Off: 9–15 barrier hits, up to 46% damage. Low: 1–5 hits, no damage. High: 0–4 hits, no damage, 0.1% off track at Budapest and São Paulo |
| 12-car races, all 8 circuits | All cars finished; 1.4–3.6% off track except Zandvoort 5.8–6.5% (previous build 4.0%) |
| Solo AI laps | Same as before; the occasional Sakhir hairpin run-wide also happens in the previous build |

### Known issues
- Zandvoort: AI cars spend more time off track than before, because a car that hits a tyre wall now
  stops in the gravel instead of bouncing back onto the track.
- Brake assist follows the AI's speed plan, which is built for the racing line; on a very different line
  it can be slightly early or late. It does not manage the throttle on corner exit.
- Driving aids are one setting for all human players, not per player.

## 8. Racing line guide

### What changed
- New setting **Racing line**: Off / Corners (default) / Full (lobby key F). Each human player sees a line
  on the computed racing line for about 365 m ahead of their own car; in split-screen every view shows only
  its own player's line, and it is hidden in the mirrors and in the pit lane.
- Colour comes from the car's current speed: working back from the end of the line, the fastest speed at
  each point from which the car could still brake (at 90% of its braking grip) for everything after it.
  Red where the car is already faster than that (the braking zone), yellow within 50 km/h of it (lift or get
  ready to brake), green elsewhere. It uses the same speed plan as brake assist, scaled for tyre grip and
  rain. Corners mode hides the green parts on full-throttle straights.

### Measured (automated, Monza, AI driving the player car)
- The start of the red section moved towards the car at the car's speed and reached it at 499–517 m, where
  the AI started braking (515–517 m). While braking, red stayed about 15 m ahead of the car; at the apex
  the line turned yellow and green.
- 2-player split-screen: each view showed its own line; no errors.

### Known issues
- Like brake assist, it follows the AI's speed plan; a human who takes a different line will find it a little
  early or late in places. It has not been tried by a human player yet.

## 9. Per-part damage, debris and AI traffic fixes

### What changed
- **Damage depends on where the car is hit** (`damageAt`): nose hits damage the front wing (and the front
  wheel on that side if the hit is off-centre), rear hits the rear wing, side hits the nearest wheel's
  suspension and the floor. Severity grows from 50 km/h of speed into the barrier (70 km/h relative speed
  between cars) and scales with the barrier type (tyres absorb most).
- **Effects:** front wing up to −45% front downforce; rear wing up to −45% rear downforce, −10% drag and no
  DRS above 30%; floor up to −15% total downforce; bent suspension up to −22% grip on that axle plus a pull
  to that side; a puncture deflates the tyre over about 2.5 s (−30% axle grip per flat tyre, extra drag,
  a strong pull). A suspension at 100% breaks: the wheel comes off and the car retires (yellow flag/VSC as
  for breakdowns).
- **Visuals:** the front wing drops and loses its endplates and then comes off; the rear wing hangs and
  comes off; bent wheels show toe and camber; flat tyres sit low and squashed; a broken wheel comes off.
  Broken parts fly off as debris (up to 160 pieces) that lies on the track; driving over debris can
  puncture a tyre (1.5–3% per piece); marshals clear debris after 90 s. The HUD lists all damage and the
  status line warns about the worst.
- **Pit stops** fix the front wing (+3.5 s), the rear wing (+9 s) and punctures (new tyres). Bent suspension
  and floor damage stay.
- **Car footprint fix:** the barrier footprint used the car model's unscaled size; it now matches the
  drawn car (the model is drawn at 0.75 scale), so cars no longer stop up to about 1 m short of a barrier.
- **AI fixes found while testing damage:**
  - Gaps to other cars were measured with race progress (laps included), so the AI ignored a lapped
    car stopped in front of it; it now uses the distance along the track (`gapAlong`).
  - Following a slower car now uses real braking distance and looks as far ahead as the car needs to stop;
    a very slow or stopped car ahead is passed on the side with more room, even mid-corner.
  - When off track, the AI waits for a car coming up fast behind before rejoining.
  - In a big slide (rear slip over about 9°) the AI lifts the throttle completely.
  - An AI car stopped off the track for 25 s retires ("Stuck in the gravel").
  - The AI drives slower for its damage (`dmgGrip`) and pits for rear wing damage and punctures.

### Measured (automated tests; no physical hardware)
| Test | Result |
|---|---|
| AI lap at Spielberg with damage | None 1:15.3–1:15.7; front wing 80% 1:19.8; floor 60% 1:16.3; suspension FR 60% 1:19.6 (1.1% off); rear wing 80% 1:42.5 (1.7% off); flat rear tyre 1:39.7 (6.9% off) |
| Hands-off pull at 200 km/h over 2 s | Flat rear-left 3.5°; bent front-right suspension 0.5° |
| Barrier crashes (12 cases) | No part of the car past the barrier face; concrete and armco at 120–150 km/h break the front wing and bend suspension; tyre walls do the least damage |
| 12-car races, all 8 circuits (after the AI fixes) | 0.9–4.8% off track; 1–6 damaging car contacts per race (up to 28 before the fixes); 1 car unfinished in 8 races; 1 retirement (stuck in the gravel) |
| Solo AI laps, all 8 circuits | 3 laps everywhere, 0–1.1% off track |

### Known issues
- Disqualifications for not using two tyre compounds still happen when AI cars miss the pit entry
  (0–4 cars per race in these runs).
- Debris is only visual apart from punctures; it does not move cars.
- Not tried by a human player yet; real-hardware frame rates still unmeasured.

## 10. Compact info panel and gap fix

- The driver info card is now a compact side panel by default (150 × 170 px instead of 330 × 220 px):
  position and lap, last lap and gap to the car ahead, penalties, tyre compound and wear, battery, a small
  top-view damage icon with the worst damage, and the status message. Each player can switch to the full
  card and back: **H** (keyboard 1), **Enter** (keyboard 2), **View/Back** (controller), or a click on the panel.
- **Bug fix:** the gap to the car ahead could be negative ("Ahead +-27.1") when that car had overtaken the
  player since the player's last timing point (for example while stuck in gravel). The same function decides
  DRS eligibility, so a negative gap could wrongly count as "within 1 s". The gap is now measured at the next
  timing point in that case and is never negative (checked with three constructed cases).

## 11. Pre-race intro and lights out

- Races now open with an 11-second scene before the start lights (skip with A, B or Start on a controller, or
  Enter, Space or Esc): a high shot over the whole grid with the circuit name, laps and number of cars; a low
  tracking shot down the grid from pole to the back, naming each car's grid position, driver and team; then
  a shot from behind the pole-sitter towards the start gantry. Then the five red lights come on one per second and
  all go out (the on-screen panel now goes dark with "LIGHTS OUT" instead of turning green, as in real racing).
- Qualifying skips the intro. The lights panel moved below the rear-view mirror so they no longer overlap.
- Not included: a formation lap.
