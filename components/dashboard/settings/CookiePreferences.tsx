'use client';

import { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Typography,
  Switch,
  Alert,
} from '@mui/material';
import CookieIcon from '@mui/icons-material/Cookie';
import { SettingRow } from '@/components/ui/SettingsSection';

interface CookiePreferences {
  necessary: boolean;
  analytics: boolean;
  timestamp: string;
}

/** One cookie kind: its name and what it does, with its switch. */
function CookieKind({
  title,
  description,
  checked,
  disabled = false,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  return (
    <Box
      component="label"
      sx={(theme) => ({
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 2,
        p: 1.5,
        borderRadius: `${theme.tokens.radius.md}px`,
        border: 1,
        borderColor: 'divider',
        cursor: disabled ? 'default' : 'pointer',
      })}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          {description}
        </Typography>
      </Box>
      <Switch
        checked={checked}
        disabled={disabled}
        onChange={onChange ? (event) => onChange(event.target.checked) : undefined}
      />
    </Box>
  );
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
    <SettingRow
      title="Cookie preferences"
      description="Manage your cookie preferences. Changes will take effect after page reload."
    >
      {saved && (
        <Alert severity="success" onClose={() => setSaved(false)}>
          Cookie preferences saved! Page will reload shortly...
        </Alert>
      )}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <CookieKind
          title="Essential cookies"
          description="Required for authentication and basic site functionality. Cannot be disabled."
          checked={preferences.necessary}
          disabled
        />
        <CookieKind
          title="Analytics cookies"
          description="Help us understand how you use Curri so we can improve it. Uses Google Analytics."
          checked={preferences.analytics}
          onChange={(analytics) => setPreferences({ ...preferences, analytics })}
        />
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Button variant="outlined" size="small" startIcon={<CookieIcon />} onClick={handleSave}>
          Save cookie preferences
        </Button>
        {preferences.timestamp && (
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            Last updated: {new Date(preferences.timestamp).toLocaleString()}
          </Typography>
        )}
      </Box>
    </SettingRow>
  );
}
