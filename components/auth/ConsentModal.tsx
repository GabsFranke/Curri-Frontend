'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  Button,
  Checkbox,
  FormControlLabel,
  Typography,
  Link,
  Box,
  Alert,
} from '@mui/material';
import JobsDialog from '@/components/jobs/JobsDialog';
import { localePath } from '@/lib/i18n/seo';

interface ConsentModalProps {
  open: boolean;
  onAccept: () => Promise<void>;
}

export default function ConsentModal({ open, onAccept }: ConsentModalProps) {
  const locale = useLocale();
  const t = useTranslations('common');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canProceed = termsAccepted && privacyAccepted;

  const handleAccept = async () => {
    setLoading(true);
    setError(null);
    try {
      await onAccept();
    } catch (error) {
      console.error('Error accepting consent:', error);
      setError(t('consent.saveFailed'));
      setLoading(false);
    }
  };

  return (
    // No onClose: the terms need a choice, so there is no Close button and Escape and the backdrop do nothing.
    <JobsDialog
      open={open}
      maxWidth="sm"
      fullScreen={false}
      title={t('consent.title')}
      subtitle={t('consent.subtitle')}
      actions={
        <Button variant="contained" onClick={handleAccept} disabled={!canProceed || loading}>
          {loading ? t('consent.processing') : t('consent.accept')}
        </Button>
      }
    >
      {error && <Alert severity="error">{error}</Alert>}

      <Box>
        <FormControlLabel
          control={
            <Checkbox
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
            />
          }
          label={
            <Typography variant="body2">
              {t.rich('consent.terms', {
                link: (chunks) => (
                  <Link href={localePath(locale, '/terms')} target="_blank" rel="noopener" sx={{ fontWeight: 600 }}>
                    {chunks}
                  </Link>
                ),
              })}
            </Typography>
          }
          sx={{ display: 'flex' }}
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={privacyAccepted}
              onChange={(e) => setPrivacyAccepted(e.target.checked)}
            />
          }
          label={
            <Typography variant="body2">
              {t.rich('consent.privacy', {
                link: (chunks) => (
                  <Link href={localePath(locale, '/privacy')} target="_blank" rel="noopener" sx={{ fontWeight: 600 }}>
                    {chunks}
                  </Link>
                ),
              })}
            </Typography>
          }
          sx={{ display: 'flex' }}
        />
      </Box>

      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        {t('consent.notice')}
      </Typography>
    </JobsDialog>
  );
}
