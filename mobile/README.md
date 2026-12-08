# Partrix Android app

A Capacitor shell around the hosted Partrix web app. The app opens `<PARTRIX_APP_URL>/dashboard`, so every web
release reaches the app immediately, with no Play Store update needed. The native side adds:

- **Downloads**: invoice PDFs and CSV exports go to Android's download manager (`MainActivity.java`), using the
  WebView's sign-in cookie. Files land in *Downloads* (Android 10+) with a notification that opens them.
- **Ads for Free workspaces**: one AdMob interstitial after an invoice download, at most every 5 minutes, after
  Google's consent form where required (`lib/native.ts` in the web app). Pro workspaces never see ads.
- **No upgrade prompts in the app**: Google Play requires Play Billing for digital upgrades bought in an app, so
  the web app hides prices and "Go Pro" prompts when it detects the app (`lib/nativeApp.ts`).
- **Offline screen** (`www/offline.html`), splash screen and the Partrix icon.
- External links (such as Google's ad policies) open in the phone's browser.

## Requirements

- Android Studio (includes the Android SDK and Java). Set `JAVA_HOME` to
  `C:\Program Files\Android\Android Studio\jbr` when you build from a terminal.
- Node.js. Run `npm install` in this folder once.

## Everyday commands (run in `mobile/`)

| Command | What it does |
| --- | --- |
| `npm run sync` | Writes the app URL into the project and syncs plugins. Run after changing `capacitor.config.ts` or plugins. |
| `npm run open` | Opens the project in Android Studio. |
| `npm run assets` | Rebuilds the launcher icon and splash screen from `public/brand`. |

The app URL comes from `PARTRIX_APP_URL` at sync time (default `https://partrix.app`). **Always run
`npm run sync` without it before a release build**, or the release would point at your computer.

## Test on your computer (emulator or a phone on USB)

```bash
# Terminal 1, project root: production build of the web app on port 3012
npm run build
npx next start -p 3012

# Terminal 2, mobile/: forwarder on 3013 that marks requests as HTTPS (the production server needs it)
npm run local-proxy

# Terminal 3, mobile/: point the app at localhost:3013 and open Android Studio
npm run sync:local
npm run open
```

In Android Studio, pick the emulator (or your USB phone) and press **Run**. Then let the device reach
your computer's port 3013:

```bash
adb reverse tcp:3013 tcp:3013     # adb is in %LOCALAPPDATA%AndroidSdkplatform-tools
```

Run `adb reverse` again whenever the emulator restarts or the phone is reconnected. Local builds allow plain
HTTP and Chrome remote debugging (`chrome://inspect`); production builds allow neither.

**When you're done, run `npm run sync`** to point the project back at the production URL.

## Test against the deployed site (any phone, no cable)

```bash
npx cross-env PARTRIX_APP_URL=https://your-site.vercel.app npm run sync     # in mobile/
npm run open
```

In Android Studio choose **Build → Generate App Bundles or APKs → Generate APKs**.

Copy `android/app/build/outputs/apk/debug/app-debug.apk` to the phone (USB, Google Drive or email), open
it and allow "Install unknown apps" when asked.

## Release build (for Google Play)

1. **Create an upload key once** and keep it safe; you need it for every update:
   ```bash
   keytool -genkeypair -v -keystore partrix-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias partrix
   ```
   Put `partrix-upload.jks` in `mobile/android/` and create `mobile/android/keystore.properties`:
   ```properties
   storeFile=partrix-upload.jks
   storePassword=...
   keyAlias=partrix
   keyPassword=...
   ```
   Both files are git-ignored. Back them up somewhere safe outside the repo. With Play App Signing, Google
   holds the real signing key and this is only the upload key, so a lost upload key can be reset through support.
2. **Set your real AdMob IDs** (create the app and an *Interstitial* ad unit in AdMob):
   - App ID → add `ADMOB_APP_ID=ca-app-pub-XXXX~YYYY` to `%USERPROFILE%\.gradle\gradle.properties`.
   - Interstitial unit ID → set `NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID=ca-app-pub-XXXX/ZZZZ` in the **web app's**
     environment (Vercel) and redeploy. Until both are set, the app shows Google's test ads.
   - Never tap your own live ads; add your phone as a test device in AdMob instead.
3. **Bump the version** in `android/app/build.gradle`: `versionCode` (+1 on every upload) and `versionName`.
4. **Build the bundle**:
   ```bash
   npm run sync
   cd android && ./gradlew bundleRelease
   ```
   Upload `android/app/build/outputs/bundle/release/app-release.aab` in Play Console.

The package name `app.partrix.mobile` is permanent once the app is uploaded.

## Play Console checklist

Store text, form answers and images: see [store/LISTING.md](store/LISTING.md) (`node store/build.mjs` rebuilds the images).

- [ ] The web app is live on its final HTTPS domain, and `PARTRIX_APP_URL` (default `https://partrix.app`) matches it.
- [ ] Developer account (US$25 one-time). New personal accounts must run a **closed test with at least 12 testers
      for 14 days in a row** before applying for production. Check the current rule in Play Console.
- [ ] **App access**: give reviewers a working demo login (a demo workspace, never real customer data).
- [ ] **Ads**: answer "Yes, my app contains ads". Declare use of the **advertising ID** (the AdMob SDK adds the `AD_ID` permission).
- [ ] **Data safety**: name, email and business records (app functionality, account management); device or other
      IDs, app interactions and diagnostics (advertising, by AdMob); data encrypted in transit; users can request
      deletion at `/delete-account`.
- [ ] **Privacy policy URL**: `https://<domain>/privacy`. **Account deletion URL**: `https://<domain>/delete-account`.
- [ ] **Target audience**: adults (18+), not designed for children. **Category**: Business.
- [ ] **Content rating** questionnaire.
- [ ] **Store listing**: 512×512 icon (`public/icons/icon-512.png`), 1024×500 feature graphic, at least 2 phone
      screenshots, short and full description.
- [ ] Payments: the app has no purchase buttons. Pro is bought on the website. If you later sell Pro inside the
      app, it must use Google Play Billing.
