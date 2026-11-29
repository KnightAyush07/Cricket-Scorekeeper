# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Apex Mayhem (bonus racing game)

Two versions:

- `public/apex-mayhem-3d.html` – **3D version**: 8 real-world circuit layouts (Monza, Silverstone, Spa-Francorchamps, Spielberg, Budapest, Zandvoort, São Paulo, Sakhir; unofficial outlines from the MIT-licensed *f1-circuits* dataset by Tomislav Bacinger, flat, named by location), physics in real units (about 800 kg, 580 kW plus battery boost, drag and downforce; about 334 km/h top speed, up to about 6 g braking and 5–6 g in fast corners, 80 km/h pit limit), a computed racing line for the AI, and grids of up to 22 cars from 11 fictional teams. It starts in the T-cam; the camera button cycles T-cam, Onboard, Nose, Chase, Far chase and Driver view (halo, steering wheel), with real-time shadows, sky and distant hills, circuit-specific scenery (Spa pine forest and hills, Monza parkland, Sakhir desert, Zandvoort dunes, São Paulo city, Spielberg mountains), real barrier types (armco rails on posts, red-and-white concrete walls, TecPro blocks at fast corners, tyre walls with belts at slow corners, catch fences), gravel traps or asphalt run-off depending on the circuit (gravel slows the car hard and has little grip), grandstands with thousands of animated spectators at the main straight and the big braking zones, a race control tower, a sponsor bridge, camera towers and sponsor boards (a **Graphics: High/Low** setting turns the heavier effects off), Onboard cam, Nose cam, Chase and Far chase (controller **Y** or D-pad ↑↓, keyboard **C**/**V**), three full-length circuits (about 5.1–5.6 km, laps of roughly 60–90 s) with barriers, split-screen for up to 4 players, start-light gantry, pit garages, grandstands, engine sound and a track map. Needs WebGL and an internet connection (three.js r128 loads from cdnjs). Camera: **Y** on a controller, **C** (keyboard 1) or **,** (keyboard 2).
- `public/apex-mayhem.html` – the original top-down version (lighter, works on older machines).

The 3D version also has **weather** (Dry, Wet, Changing; Intermediate and Wet tyres; rain, spray and a drying track), **breakdowns with yellow flags and a Virtual Safety Car**, **front-wing damage** repaired at pit stops, **sector times** (purple/green/yellow) with gaps to the cars ahead and behind, a **rear-view mirror** in the on-car cameras, **braking boards**, tyre-squeal sound and **team radio** messages. Weather and incidents are lobby settings.

The 3D version uses a **vehicle-dynamics model**: slip-angle tyres with weight transfer, tyre and brake temperatures, an 8-speed gearbox (Auto or Manual), a racing-line guide (Off / Corners / Full; green, yellow and red from your current speed, as in modern racing games), separate driving aids (Brake assist Off / Low / High, ABS On / Off, Traction control Full / Medium / Off, Stability control On / Off), a per-part damage model (front and rear wings, floor, suspension per wheel, punctures; parts break off as debris that stays on the track; a broken suspension ends the race), barriers that stop the whole car body (tyre walls and TecPro blocks give way and absorb the hit, concrete and armco deflect), DRS zones, kerbs and suspension, and fuel mass. See `docs/apex-mayhem-audit.md` for the details, test results and known issues.

Both share the same rules, AI and controls described below.

`public/apex-mayhem.html` is a standalone top-down open-wheel racing game for 1–4 players on one screen, with controller support (Gamepad API).

- Play: open `public/apex-mayhem.html` directly in Chrome, Edge or Firefox, or run `npm run dev` and visit `/apex-mayhem.html`.
- Controllers: press **A** to join, **Start** to race. Left stick steers, **RT** gas, **LT** brake, **RB** battery boost. In the menu, the D-pad picks and changes settings.
- Keyboard: player 1 joins with **Space** (WASD + Left Shift), player 2 with **Right Shift** (arrows + Right Shift or /).
- Each player picks their controls in the lobby: **Keyboard + controller** (WASD and a controller together), **Keyboard WASD**, **Keyboard arrows** or **Controller**, and can change it before the race.
- Features: 3 tracks, AI opponents, qualifying, single races or a 3-round championship, tyre wear, pit stops and slipstream.
- **Real rules mode** (simplified from the real sporting rules): 25-18-15-12-10-8-6-4-2-1 points, qualifying sets the grid, Soft/Medium/Hard tyres with a two-compound rule, track-limits warnings and 5 s penalties, jump-start penalty, battery energy with Overtake Mode, blue flags, and the 90% classification rule. An **Arcade** mode skips these for quick races.
- Tyre choice: **LB** on a controller, **Q** (keyboard 1) or **.** (keyboard 2).

All teams, drivers and tracks are fictional.

### Free to play and share

- **License:** the Apex Mayhem games are free and open source under the MIT License (`public/APEX-MAYHEM-LICENSE.txt`). The license covers the games only, not the cricket scorekeeper app.
- **Website:** `.github/workflows/deploy-games.yml` publishes the games (start page `games/index.html`) to GitHub Pages on every push to `main`. One-time setup: repository **Settings → Pages → Build and deployment → Source: GitHub Actions**. The site address is `https://knightayush07.github.io/Cricket-Scorekeeper/`.
