/**
 * Browser-side bridge to the Partrix Android app (Capacitor). Every function is
 * a safe no-op in a normal browser.
 *
 * Ads: Free workspaces in the Android app may see one AdMob interstitial after
 * downloading an invoice, at most once every few minutes. Consent is collected
 * with Google's UMP form first where the law requires it. Ads never appear on
 * invoices or other documents.
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { isNativeAppUserAgent } from "@/lib/nativeApp";

type ConsentInfo = {
  status: "NOT_REQUIRED" | "OBTAINED" | "REQUIRED" | "UNKNOWN";
  isConsentFormAvailable?: boolean;
  canRequestAds: boolean;
  privacyOptionsRequirementStatus: "NOT_REQUIRED" | "REQUIRED" | "UNKNOWN";
};

interface AdMobPlugin {
  initialize(options?: { initializeForTesting?: boolean }): Promise<void>;
  requestConsentInfo(): Promise<ConsentInfo>;
  showConsentForm(): Promise<ConsentInfo>;
  showPrivacyOptionsForm(): Promise<void>;
  prepareInterstitial(options: { adId: string; isTesting?: boolean }): Promise<unknown>;
  showInterstitial(): Promise<void>;
  addListener(eventName: "interstitialAdDismissed" | "interstitialAdFailedToShow", listener: () => void): Promise<PluginListenerHandle>;
}

const AdMob = registerPlugin<AdMobPlugin>("AdMob");

/** Google's published test interstitial unit. Set NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID for real ads. */
const TEST_INTERSTITIAL_ID = "ca-app-pub-3940256099942544/1033173712";
const configuredId = process.env.NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID?.trim();
const interstitialId = configuredId || TEST_INTERSTITIAL_ID;
const isTesting = !configuredId;

export const AD_COOLDOWN_MS = 5 * 60_000;
const LAST_SHOWN_KEY = "partrix-ad-last-shown";

let adsReady: Promise<boolean> | null = null;
let prepared = false;
let preparing: Promise<void> | null = null;
let lastConsent: ConsentInfo | null = null;

/**
 * True when Partrix runs as an installed app: added to the home screen (iPhone or
 * Android) or inside the Android app. Phones close these in the background often.
 */
export function isInstalledApp() {
  if (typeof window === "undefined") return false;
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standalone || isNativeApp();
}

/** True inside the Partrix Android app. */
export function isNativeApp() {
  if (typeof window === "undefined") return false;
  return Capacitor.isNativePlatform() || isNativeAppUserAgent(window.navigator.userAgent);
}

function adsAvailable() {
  return isNativeApp() && Capacitor.isPluginAvailable("AdMob");
}

function prepare() {
  if (prepared) return Promise.resolve();
  preparing ??= AdMob.prepareInterstitial({ adId: interstitialId, isTesting })
    .then(() => {
      prepared = true;
    })
    .catch(() => {
      prepared = false;
    })
    .finally(() => {
      preparing = null;
    });
  return preparing;
}

async function start(): Promise<boolean> {
  try {
    let consent = await AdMob.requestConsentInfo();
    if (consent.isConsentFormAvailable && consent.status === "REQUIRED") {
      consent = await AdMob.showConsentForm();
    }
    lastConsent = consent;
    if (!consent.canRequestAds) return false;

    await AdMob.initialize();
    const reload = () => {
      prepared = false;
      void prepare();
    };
    await AdMob.addListener("interstitialAdDismissed", reload);
    await AdMob.addListener("interstitialAdFailedToShow", reload);
    void prepare();
    return true;
  } catch {
    return false;
  }
}

/** Asks for ad consent if needed and preloads an ad. Safe to call more than once. */
export function startAds(): Promise<boolean> {
  if (!adsAvailable()) return Promise.resolve(false);
  adsReady ??= start();
  return adsReady;
}

function lastShown() {
  try {
    return Number(window.localStorage.getItem(LAST_SHOWN_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

/** Shows a preloaded interstitial if one is ready and the cooldown has passed. Never waits for an ad to load. */
export async function showInterstitialIfDue() {
  if (!(await startAds())) return false;
  if (Date.now() - lastShown() < AD_COOLDOWN_MS) return false;
  if (!prepared) {
    // Not loaded yet: skip this time rather than showing an ad late and unexpectedly.
    void prepare();
    return false;
  }
  try {
    window.localStorage.setItem(LAST_SHOWN_KEY, String(Date.now()));
  } catch {
    /* storage blocked: still fine */
  }
  prepared = false;
  try {
    await AdMob.showInterstitial();
    return true;
  } catch {
    void prepare();
    return false;
  }
}

/** Whether Google requires a way to change ad consent (shown as "Ad privacy choices"). */
export async function adPrivacyOptionsRequired() {
  if (!(await startAds()) && !lastConsent) return false;
  return lastConsent?.privacyOptionsRequirementStatus === "REQUIRED";
}

export async function showAdPrivacyOptions() {
  if (!adsAvailable()) return;
  try {
    await AdMob.showPrivacyOptionsForm();
    lastConsent = await AdMob.requestConsentInfo();
  } catch {
    /* form unavailable: nothing to do */
  }
}
