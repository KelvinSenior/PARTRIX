import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The Android app loads the hosted Partrix web app, so there is one codebase.
 *
 * PARTRIX_APP_URL is read when you run `npx cap sync`. Leave it unset for the
 * production build. For testing on an emulator against your own computer use
 * http://localhost:<port> together with `adb reverse tcp:<port> tcp:<port>`.
 */
const appUrl = (process.env.PARTRIX_APP_URL || "https://partrix.app").replace(/\/+$/, "");
const isLocal = appUrl.startsWith("http://");

const config: CapacitorConfig = {
  appId: "app.partrix.mobile",
  appName: "Partrix",
  webDir: "www",
  server: {
    url: `${appUrl}/dashboard`,
    cleartext: isLocal,
    // Shown when the site can't be reached, for example with no connection.
    errorPath: "offline.html",
  },
  // Lets the web app recognise the Android app (hides web-only upgrade links, enables ads for Free).
  appendUserAgent: "PartrixAndroid/1",
  backgroundColor: "#050816",
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: isLocal,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: "#050816",
      showSpinner: false,
    },
  },
};

export default config;
