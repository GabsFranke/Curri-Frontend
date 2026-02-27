'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Checkbox,
  FormControlLabel,
  Typography,
  Link,
  Box,
  Alert,
} from '@mui/material';

interface ConsentModalProps {
  open: boolean;
  onAccept: () => Promise<void>;
}

export default function ConsentModal({ open, onAccept }: ConsentModalProps) {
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
    <Dialog 
      open={open} 
      disableEscapeKeyDown 
      maxWidth="sm" 
      fullWidth
      sx={{
        zIndex: 1400, // Higher than tutorial modal (default 1300)
      }}
    >
      <DialogTitle>
        <Typography variant="h5" fontWeight={600}>
          Welcome to Curri!
        </Typography>
      </DialogTitle>
      <DialogContent>
        <Typography variant="body1" color="text.secondary" paragraph>
          Before you get started, please review and accept our policies:
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        
        <Box sx={{ my: 3 }}>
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
                <Link href="/terms" target="_blank" rel="noopener" sx={{ fontWeight: 600 }}>
                  Terms of Service
                </Link>
              </Typography>
            }
          />
        </Box>

        <Box sx={{ mb: 3 }}>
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
                <Link href="/privacy" target="_blank" rel="noopener" sx={{ fontWeight: 600 }}>
                  Privacy Policy
                </Link>
              </Typography>
            }
          />
        </Box>

        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
          By accepting, you acknowledge that your data will be processed by AI providers 
          (OpenAI, Google Gemini, Anthropic Claude) to generate CV content, and stored on Microsoft Azure.
        </Typography>
      </DialogContent>
      
      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button
          variant="contained"
          onClick={handleAccept}
          disabled={!canProceed || loading}
          fullWidth
          size="large"
          sx={{
            py: 1.5,
            fontSize: '1rem',
            fontWeight: 600,
            color: 'common.black',
            '&:hover': {
              color: 'common.black',
            },
            '&.Mui-disabled': {
              color: 'rgba(0, 0, 0, 0.3)',
            },
          }}
        >
          {loading ? 'Processing...' : 'Accept and Continue'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
