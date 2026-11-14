'use client';

import { useState, useEffect } from 'react';
import { useLocale } from 'next-intl';
import {
  Box,
  Button,
  Typography,
  Link,
  IconButton,
  Collapse,
} from '@mui/material';
import { localePath } from '@/lib/i18n/seo';
import CloseIcon from '@mui/icons-material/Close';
import SettingsIcon from '@mui/icons-material/Settings';

const COOKIE_CONSENT_KEY = 'curri_cookie_consent';

interface CookiePreferences {
  necessary: boolean; // Always true
  analytics: boolean;
  timestamp: string;
}

export default function CookieConsent() {
  const locale = useLocale();
  const [showBanner, setShowBanner] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    // Check if user has already made a choice
    const savedConsent = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!savedConsent) {
      // Show banner after a short delay for better UX
      setTimeout(() => setShowBanner(true), 1000);
    } else {
      // Load saved preferences and initialize analytics if accepted
      const preferences: CookiePreferences = JSON.parse(savedConsent);
      if (preferences.analytics) {
        initializeAnalytics();
      }
    }
  }, []);

  const saveConsent = (analytics: boolean) => {
    const preferences: CookiePreferences = {
      necessary: true,
      analytics,
      timestamp: new Date().toISOString(),
    };
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(preferences));
    
    if (analytics) {
      initializeAnalytics();
    }
    
    setShowBanner(false);
  };

  const handleAcceptAll = () => {
    saveConsent(true);
  };

  const handleRejectAll = () => {
    saveConsent(false);
  };

  const initializeAnalytics = () => {
    const GA_TRACKING_ID = process.env.NEXT_PUBLIC_GA_TRACKING_ID;
    if (!GA_TRACKING_ID) return;

    // Dynamically load GA script
    const script1 = document.createElement('script');
    script1.async = true;
    script1.src = `https://www.googletagmanager.com/gtag/js?id=${GA_TRACKING_ID}`;
    document.head.appendChild(script1);

    // Initialize gtag
    const script2 = document.createElement('script');
    script2.innerHTML = `
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('consent', 'default', {
        'analytics_storage': 'granted'
      });
      gtag('js', new Date());
      gtag('config', '${GA_TRACKING_ID}', {
        page_path: window.location.pathname,
      });
    `;
    document.head.appendChild(script2);
  };

  if (!showBanner) return null;

  return (
    <Box
      role="region"
      aria-label="Cookie settings"
      sx={(theme) => ({
        position: 'fixed',
        bottom: 16,
        left: 16,
        zIndex: 9999,
        width: 'calc(100% - 32px)',
        maxWidth: 560,
        maxHeight: 'calc(100vh - 32px)',
        overflow: 'auto',
        p: 3,
        bgcolor: 'background.paper',
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: `${theme.tokens.radius.lg}px`,
        boxShadow: theme.tokens.shadow.lg,
      })}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
        <Typography variant="h6" component="h2">
          Cookie Settings
        </Typography>
        <IconButton
          size="small"
          onClick={handleRejectAll}
          sx={{ mr: -0.5 }}
          aria-label="Reject non-essential cookies"
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        We use cookies to improve your experience on our site. Essential cookies are required for the site to function. 
        Analytics cookies help us understand how you use Curri so we can improve it.
      </Typography>

      <Collapse in={showDetails}>
        <Box
          sx={(theme) => ({
            mt: 2,
            p: 2,
            bgcolor: 'background.alternate',
            borderRadius: `${theme.tokens.radius.md}px`,
          })}
        >
          <Typography variant="subtitle2" gutterBottom>
            Essential Cookies (Always Active)
          </Typography>
          <Typography
            variant="body2"
            sx={{
              color: "text.secondary",
              marginBottom: "16px"
            }}>
            Required for authentication, security, and basic site functionality. These cannot be disabled.
          </Typography>

          <Typography variant="subtitle2" gutterBottom>
            Analytics Cookies (Optional)
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Google Analytics helps us understand how visitors use our site. This data is anonymized and helps us improve Curri.
          </Typography>
        </Box>
      </Collapse>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', mt: 2.5 }}>
        <Button variant="contained" onClick={handleAcceptAll}>
          Accept All
        </Button>

        <Button variant="outlined" onClick={handleRejectAll}>
          Reject Non-Essential
        </Button>

        <Button
          variant="text"
          startIcon={<SettingsIcon />}
          onClick={() => setShowDetails(!showDetails)}
          size="small"
        >
          {showDetails ? 'Hide Details' : 'Cookie Details'}
        </Button>
      </Box>

      <Typography
        variant="caption"
        component="p"
        sx={{
          color: "text.secondary",
          mt: 2,
          mb: 0
        }}>
        Read our{' '}
        <Link href={localePath(locale, '/privacy')} target="_blank" rel="noopener" sx={{ color: 'primary.text' }}>
          Privacy Policy
        </Link>
        {' '}and{' '}
        <Link href={localePath(locale, '/terms')} target="_blank" rel="noopener" sx={{ color: 'primary.text' }}>
          Terms of Service
        </Link>
      </Typography>
    </Box>
  );
}
