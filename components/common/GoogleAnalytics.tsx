"use client";

import Script from "next/script";
import { useEffect, useState } from "react";

export default function GoogleAnalytics() {
  const GA_TRACKING_ID = process.env.NEXT_PUBLIC_GA_TRACKING_ID;
  const [consentGiven, setConsentGiven] = useState(false);

  useEffect(() => {
    // Check if user has given consent for analytics
    const savedConsent = localStorage.getItem('curri_cookie_consent');
    if (savedConsent) {
      const preferences = JSON.parse(savedConsent);
      setConsentGiven(preferences.analytics === true);
    }
  }, []);

  // Don't render if no tracking ID is set or no consent given
  if (!GA_TRACKING_ID || !consentGiven) {
    return null;
  }

  return (
    <>
      <Script
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_TRACKING_ID}`}
      />
      <Script
        id="google-analytics"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            
            // Set default consent to denied
            gtag('consent', 'default', {
              'analytics_storage': 'granted'
            });
            
            gtag('js', new Date());
            gtag('config', '${GA_TRACKING_ID}', {
              page_path: window.location.pathname,
            });
          `,
        }}
      />
    </>
  );
}
