'use client';

import { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Typography,
  Switch,
  FormControlLabel,
  Alert,
  Paper,
} from '@mui/material';
import CookieIcon from '@mui/icons-material/Cookie';

interface CookiePreferences {
  necessary: boolean;
  analytics: boolean;
  timestamp: string;
}

export default function CookiePreferences() {
  const [preferences, setPreferences] = useState<CookiePreferences>({
    necessary: true,
    analytics: false,
    timestamp: new Date().toISOString(),
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    // Load saved preferences
    const savedConsent = localStorage.getItem('curri_cookie_consent');
    if (savedConsent) {
      setPreferences(JSON.parse(savedConsent));
    }
  }, []);

  const handleSave = () => {
    const newPreferences = {
      ...preferences,
      timestamp: new Date().toISOString(),
    };
    localStorage.setItem('curri_cookie_consent', JSON.stringify(newPreferences));
    setPreferences(newPreferences);
    setSaved(true);

    // Update Google Analytics consent
    if (typeof window !== 'undefined') {
      const windowWithGtag = window as Window & { gtag?: (...args: unknown[]) => void };
      if (typeof windowWithGtag.gtag === 'function') {
        windowWithGtag.gtag('consent', 'update', {
          analytics_storage: preferences.analytics ? 'granted' : 'denied',
        });
      }
    }

    // Reload page to apply changes
    setTimeout(() => {
      window.location.reload();
    }, 1500);
  };

  return (
    <Box>
      <Typography variant="subtitle1" fontWeight={600} gutterBottom>
        Cookie Preferences
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Manage your cookie preferences. Changes will take effect after page reload.
      </Typography>

      {saved && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSaved(false)}>
          Cookie preferences saved! Page will reload shortly...
        </Alert>
      )}

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <FormControlLabel
          control={
            <Switch
              checked={preferences.necessary}
              disabled
            />
          }
          label={
            <Box>
              <Typography variant="body2" fontWeight={600}>
                Essential Cookies
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Required for authentication and basic site functionality. Cannot be disabled.
              </Typography>
            </Box>
          }
        />
      </Paper>

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <FormControlLabel
          control={
            <Switch
              checked={preferences.analytics}
              onChange={(e) => setPreferences({ ...preferences, analytics: e.target.checked })}
            />
          }
          label={
            <Box>
              <Typography variant="body2" fontWeight={600}>
                Analytics Cookies
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Help us understand how you use Curri so we can improve it. Uses Google Analytics.
              </Typography>
            </Box>
          }
        />
      </Paper>

      <Button
        variant="outlined"
        startIcon={<CookieIcon />}
        onClick={handleSave}
      >
        Save Cookie Preferences
      </Button>

      {preferences.timestamp && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
          Last updated: {new Date(preferences.timestamp).toLocaleString()}
        </Typography>
      )}
    </Box>
  );
}
