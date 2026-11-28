# ScoreKar — multi-sport scoring app

## What this is
A free scoring app for grassroots sports in rural and urban India (local, college, corporate, turf, gully matches).
Cricket first (similar in purpose to CricHeroes), then Kabaddi, Volleyball, Football — added ONE sport at a time,
each with correct rules and tests. Strategy: depth per sport, simple rural-friendly UI, offline, WhatsApp sharing.
Long-term money model: organizers pay per tournament + sponsor branding. Players score for free.
The brand name lives in `src/brand.ts` (+ "name" in app.json). Internal ids still say "crease" (Expo slug, storage keys) on purpose.

## About me (the developer)
I am a beginner and still learning. For every step:
1. Explain what we are building and why, in simple language.
2. Show the folder structure when it changes.
3. Build ONE feature at a time. Never create many files at once without explaining them.
4. Explain the important parts of the code.
5. Run it / test it, and fix errors before moving on.
6. Tell me exactly what to type or click to see it working on my phone.
Ask me before big decisions (new libraries, paid services, changing the data model).

## Tech stack (decided)
- Expo (React Native) + TypeScript — one codebase for Android, iOS and web.
- Expo Router for navigation.
- Local storage on the phone first (AsyncStorage). Cloud comes later.
- Later phases: Supabase (Postgres database, login, realtime live scores).
Do not add other libraries without asking and explaining why.

## The scoring engine (most important rule)
`reference/engine.js` is a tested scoring engine from the prototype. `reference/test.js` has 15 passing tests.
- Port it to TypeScript as `src/engine/` with the SAME logic and keep all tests passing (use Jest).
- Design: every ball is stored as an EVENT. The score is never stored; it is rebuilt by replaying events.
  Undo = remove the last event and replay. Keep this design — it makes undo and offline sync reliable.
- Cricket rules must stay correct (wides, no-balls, byes, leg byes, strike rotation, overs, maidens,
  no consecutive overs by one bowler, dismissal rules on wides/no-balls, all out at players-1 wickets,
  targets, results, ties). If you change a rule, add a test for it.

`reference/prototype.html` is the working web prototype. Use it as the reference for screens,
flow and design. Open it in a browser to see how it behaves.

## Design
- Look: a ground scoreboard, Indian feel. Navy #0f2557 board, saffron #ff9933 accent (buttons, highlights; #c45c00 for saffron text on white), white text, red #d7263d only for wickets/errors/Live. All colours live in src/theme.ts.
- Logo: white "SK" + saffron bar + saffron dot on navy. Brand kit (profile, banner, logos) in assets/brand/. Never use the Indian flag, tricolour or Ashoka Chakra in branding (protected national symbols).
- Fonts: Barlow Condensed for numbers/headings, Inter for text.
- Big tap targets (at least 44px; scoring keys about 64px tall) — people score standing at the ground.
- Support light and dark mode. Clean and simple: no gradients, no clutter.

## Security and quality
- Validate all input. Never hardcode secrets or API keys — use environment variables (.env, not committed).
- Handle errors with clear messages for the user.
- Keep code small, modular and readable.

## Roadmap
Phase 1 (done): Expo app that does everything the prototype does, saved on the phone.
Phase 1b (now): multi-sport structure (`src/sports.ts`). Kabaddi done. Next: Volleyball, Football; Hindi language; kabaddi player names.
Phase 2: Login + cloud sync (Supabase), live public scorecard link anyone can open in a browser.
Phase 3: Tournaments (fixtures, points table, leaderboards), organizer branding, payments.

## Decision log
Record important decisions at the bottom of this file with a date.
- 2026-11-28: Event-sourced scoring engine. Expo + Supabase stack. Organizer-pays model.
- 2026-11-28: The Expo app lives in the `crease/` folder of the Cricket-Scorekeeper repo (the old React/Vite web app stays at the repo root, untouched). Expo SDK 58, default template (TypeScript + Expo Router, routes in `src/app/`).
- 2026-11-28: Engine ported to `src/engine/` (types.ts + engine.ts), tests in `src/engine/__tests__/` with Jest via `jest-expo` (Expo's official test preset). Run with `npm test`.
- 2026-11-28: Built all of Phase 1's screens in one round (user's choice): Home, New match, Match (Scoring + Scorecard tabs), sheets for openers / wicket / new batter / new bowler / more. Matches saved with AsyncStorage (key `crease.v1`, same shape as the prototype's localStorage). Added libraries: `@react-native-async-storage/async-storage`, `@expo-google-fonts/barlow-condensed`, `@expo-google-fonts/inter` (approved). Share uses React Native's built-in Share sheet instead of the prototype's copy box.
- 2026-11-28: Crease logo (stumps + red bails on board green) generated as app icon, Android adaptive icon, splash and favicon. Team logos added (user approved): `expo-image-picker` + `expo-image-manipulator` (crop to square, 192px JPEG). Each logo is stored under its own AsyncStorage key `crease.logo.<id>`; matches store only logo ids (`StoredMatch.logos`), and the last logo per team name is remembered (`teamLogos`).
- 2026-11-28: Deployment: website via EAS Hosting (`npm run deploy:web`, web output "single"), Android APK via EAS Build (`npm run build:apk`, eas.json "preview" profile). App id `com.knightayush.crease`. Steps in DEPLOY.md.
- 2026-11-28: Renamed to ScoreKaro and went multi-sport (user's decision after research: one app, sport by sport; Kabaddi next). New "SK" logo. Matches now have `sport` (missing = cricket). App id changed to `com.knightayush.scorekar` before the first APK. Expo slug stays `crease` (linked EAS project @knight_ayush/crease) and storage keys stay `crease.*` so saved matches are kept. Website subdomain not renamed yet (only 3 renames allowed) — wait for the final name.
- 2026-11-28: Final name ScoreKar (ScoreKaro was taken). App id `com.knightayush.scorekar` (set before the first APK).
- 2026-11-28: Colours changed to navy + saffron (user chose option A of 3 for an India-friendly look). Logo and brand kit regenerated. Primary buttons are saffron with dark text; the Out key and Delete use red ('danger').
- 2026-11-28: Kabaddi added (standard rules, team-level scoring, no player names yet): engine `src/sports/kabaddi/engine.ts` (event-sourced like cricket, 13 tests), screen `src/components/kabaddi/KabaddiMatch.tsx`. Rules: touch points + revival, bonus only with 6+ defenders, tackle +1, super tackle +2 at 3 or fewer defenders, all out +2 with full revival, do-or-die (setting), line outs, 2 halves with start/pause clock. `StoredMatch` is now a union (`CricketStored | KabaddiStored`, check `isKabaddi(m)`); store has `kabaddiAct`.
- 2026-11-28: Website home-screen icon: custom public/index.html (from `npx expo customize public/index.html`) links public/manifest.json and SK icons in public/icons (192, 512, maskable 512, apple-touch 180), so "Add to Home screen" shows the SK icon and the name ScoreKar.
- 2026-11-28: Website install banner on every visit (src/components/InstallBanner.tsx, web only, hidden once installed; 'Not now' hides until next visit). Chrome's install popup needs a user tap, so the banner's Install button calls the saved beforeinstallprompt (captured early in public/index.html). Service worker public/sw.js (network first, cache fallback) makes the site installable and usable offline. iPhone gets Share → Add to Home Screen instructions; other Android browsers get a link to the APK (BRAND.androidApkUrl in src/brand.ts — update after each APK build).
