# Publishing ScoreKar

Both are free to start. You need a free Expo account: https://expo.dev/signup
Run every command in a terminal inside the `crease` folder.

## One-time setup
1. Log in to Expo:
   `npx eas-cli@latest login`
2. Link this project to your Expo account (creates the project online and adds its id to app.json — commit that change):
   `npx eas-cli@latest init`

## Website (EAS Hosting)
`npm run deploy:web`
- The first time it asks you to choose a sub-domain, (already set: https://knight-ayush-crease.expo.app). You can rename it in expo.dev → project Settings → Hosting, but only 3 times ever, so wait for the final brand name.
- Run the same command again whenever you want to publish a new version.
- Matches on the website are saved in that browser only (no cloud sync until Phase 2).

## Android app (APK file)
`npm run build:apk`
- The first time it asks to create an Android signing key: answer **Yes** (Expo stores it safely for you).
- The build runs on Expo's servers (about 10–20 minutes on the free plan, sometimes a queue).
- When finished it prints a link and a QR code. Open it on an Android phone, download the .apk and install it
  (Android will ask you to allow "Install unknown apps" for your browser the first time).
- Share the same link with friends to install it.

## Later: Google Play Store
- Needs a Google Play developer account ($25 one-time), a privacy policy and store screenshots.
- Build with `npx eas-cli@latest build --platform android --profile production` (creates an .aab for the store).
- The app id is `com.knightayush.scorekar` (in app.json). It cannot change after the first Play Store upload.

## After every new APK build
Copy the new build link printed by `npm run build:apk` into `androidApkUrl` in `src/brand.ts`,
then run `npm run deploy:web`, so the website's "Get Android app" button points to the newest app.
