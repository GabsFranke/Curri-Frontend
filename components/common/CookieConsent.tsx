'use client';

import { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Typography,
  Link,
  Paper,
  IconButton,
  Collapse,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SettingsIcon from '@mui/icons-material/Settings';

const COOKIE_CONSENT_KEY = 'curri_cookie_consent';

interface CookiePreferences {
  necessary: boolean; // Always true
  analytics: boolean;
  timestamp: string;
}

export default function CookieConsent() {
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
    <Paper
      elevation={8}
      sx={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 9999,
        p: 3,
        borderRadius: 0,
        borderTop: '3px solid',
        borderColor: 'primary.main',
        maxHeight: '90vh',
        overflow: 'auto',
      }}
    >
      <Box sx={{ maxWidth: '1200px', mx: 'auto' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
          <Typography variant="h6" fontWeight={600}>
            🍪 Cookie Settings
          </Typography>
          <IconButton
            size="small"
            onClick={handleRejectAll}
            sx={{ ml: 2 }}
            aria-label="Reject non-essential cookies"
          >
            <CloseIcon />
          </IconButton>
        </Box>

        <Typography variant="body2" color="text.secondary" paragraph>
          We use cookies to improve your experience on our site. Essential cookies are required for the site to function. 
          Analytics cookies help us understand how you use Curri so we can improve it.
        </Typography>

        <Collapse in={showDetails}>
          <Box sx={{ my: 2, p: 2, bgcolor: 'action.hover', borderRadius: 1 }}>
            <Typography variant="subtitle2" fontWeight={600} gutterBottom>
              🔒 Essential Cookies (Always Active)
            </Typography>
            <Typography variant="body2" color="text.secondary" paragraph>
              Required for authentication, security, and basic site functionality. These cannot be disabled.
            </Typography>

            <Typography variant="subtitle2" fontWeight={600} gutterBottom sx={{ mt: 2 }}>
              📊 Analytics Cookies (Optional)
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Google Analytics helps us understand how visitors use our site. This data is anonymized and helps us improve Curri.
            </Typography>
          </Box>
        </Collapse>

        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mt: 2 }}>
          <Button
            variant="contained"
            onClick={handleAcceptAll}
            sx={{
              color: 'common.black',
              '&:hover': {
                color: 'common.black',
              },
            }}
          >
            Accept All
          </Button>
          
          <Button
            variant="outlined"
            onClick={handleRejectAll}
          >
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

          <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>
            Read our{' '}
            <Link href="/privacy" target="_blank" rel="noopener">
              Privacy Policy
            </Link>
            {' '}and{' '}
            <Link href="/terms" target="_blank" rel="noopener">
              Terms of Service
            </Link>
          </Typography>
        </Box>
      </Box>
    </Paper>
  );
}
