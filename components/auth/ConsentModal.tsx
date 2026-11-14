'use client';

import { useState } from 'react';
import { useLocale } from 'next-intl';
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
      setError('Failed to save your consent. Please try again.');
      setLoading(false);
    }
  };

  return (
    // No onClose: the terms need a choice, so there is no Close button and Escape and the backdrop do nothing.
    <JobsDialog
      open={open}
      maxWidth="sm"
      fullScreen={false}
      title="Welcome to Curri!"
      subtitle="Before you get started, please review and accept our policies:"
      actions={
        <Button variant="contained" onClick={handleAccept} disabled={!canProceed || loading}>
          {loading ? 'Processing...' : 'Accept and Continue'}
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
              I have read and agree to the{' '}
              <Link href={localePath(locale, '/terms')} target="_blank" rel="noopener" sx={{ fontWeight: 600 }}>
                Terms of Service
              </Link>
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
              I have read and agree to the{' '}
              <Link href={localePath(locale, '/privacy')} target="_blank" rel="noopener" sx={{ fontWeight: 600 }}>
                Privacy Policy
              </Link>
            </Typography>
          }
          sx={{ display: 'flex' }}
        />
      </Box>

      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        By accepting, you acknowledge that your data will be processed on Amazon Web Services (Amazon Bedrock) by AI
        models from Anthropic (Claude) and Z.ai (GLM) to generate CV content, and stored on Google Cloud.
      </Typography>
    </JobsDialog>
  );
}
