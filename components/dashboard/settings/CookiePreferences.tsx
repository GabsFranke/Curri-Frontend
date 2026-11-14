'use client';

import { useState, useEffect } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  Box,
  Button,
  Typography,
  Switch,
  Alert,
} from '@mui/material';
import CookieIcon from '@mui/icons-material/Cookie';
import { SettingRow } from '@/components/ui/SettingsSection';
import { intlLocale } from '@/lib/i18n/format';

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
  const t = useTranslations('app.settings.cookies');
  const locale = useLocale();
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
      title={t('title')}
      description={t('description')}
    >
      {saved && (
        <Alert severity="success" onClose={() => setSaved(false)}>
          {t('saved')}
        </Alert>
      )}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <CookieKind
          title={t('essential.title')}
          description={t('essential.description')}
          checked={preferences.necessary}
          disabled
        />
        <CookieKind
          title={t('analytics.title')}
          description={t('analytics.description')}
          checked={preferences.analytics}
          onChange={(analytics) => setPreferences({ ...preferences, analytics })}
        />
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Button variant="outlined" size="small" startIcon={<CookieIcon />} onClick={handleSave}>
          {t('save')}
        </Button>
        {preferences.timestamp && (
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {t('lastUpdated', { date: new Date(preferences.timestamp).toLocaleString(intlLocale(locale)) })}
          </Typography>
        )}
      </Box>
    </SettingRow>
  );
}
