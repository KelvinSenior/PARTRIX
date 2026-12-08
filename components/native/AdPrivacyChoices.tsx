"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { appBtnSecondary, appCard, appSectionTitle, appSubtitle } from "@/lib/appStyles";
import { adPrivacyOptionsRequired, isNativeApp, showAdPrivacyOptions } from "@/lib/native";

/**
 * Lets people change their ad consent in the Android app. Google requires this
 * entry point where its consent rules apply; elsewhere the card stays hidden.
 */
export default function AdPrivacyChoices({ adsEnabled }: { adsEnabled: boolean }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!adsEnabled || !isNativeApp()) return;
    let active = true;
    void adPrivacyOptionsRequired().then((required) => {
      if (active) setVisible(required);
    });
    return () => {
      active = false;
    };
  }, [adsEnabled]);

  if (!visible) return null;

  return (
    <section className={appCard} aria-labelledby="ad-privacy-heading">
      <h2 id="ad-privacy-heading" className={appSectionTitle}>Ad privacy choices</h2>
      <p className={`${appSubtitle} mt-1`}>Review or change how ads in the Partrix app can use your information.</p>
      <button type="button" onClick={() => void showAdPrivacyOptions()} className={`${appBtnSecondary} mt-4`}>
        <ShieldCheck className="h-4 w-4" aria-hidden />
        Manage ad choices
      </button>
    </section>
  );
}
