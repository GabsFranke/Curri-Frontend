'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Box,
  Button,
  Typography,
  Alert,
  TextField,
} from '@mui/material';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import { useApiClient } from '@/hooks/useApiClient';
import { SettingRow } from '@/components/ui/SettingsSection';
import InlineConfirm from '@/components/ui/InlineConfirm';
import { clearSignedInStorage } from '@/lib/signedInStorage';

export default function AccountDeletion() {
  const t = useTranslations('app.settings.accountDeletion');
  const confirmWord = t('confirmWord');
  const { deleteUserAccount } = useApiClient();
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const handleOpen = () => setOpen(true);
  const handleClose = () => {
    setOpen(false);
    setConfirmText('');
    setError(null);
  };

  const handleDelete = async () => {
    if (confirmText !== confirmWord) {
      setError(t('typeToConfirmError', { word: confirmWord }));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await deleteUserAccount();

      // Redirect to logout
      clearSignedInStorage();
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- the Auth0 /auth routes are handled by the proxy, not App Router pages, so they need a full page load
      window.location.href = '/auth/logout';
    } catch (err) {
      console.error('Error deleting account:', err);
      setError(t('failed'));
      setLoading(false);
    }
  };

  return (
    <SettingRow
      title={<Box component="span" sx={{ color: 'error.text' }}>{t('title')}</Box>}
      description={t('description')}
      control={
        !open && (
          <Button
            ref={triggerRef}
            variant="outlined"
            color="error"
            size="small"
            startIcon={<DeleteForeverIcon />}
            onClick={handleOpen}
          >
            {t('open')}
          </Button>
        )
      }
    >
      {open && (
        <InlineConfirm
          label={t('title')}
          tone="error"
          onClose={() => !loading && handleClose()}
          returnFocusRef={triggerRef}
          actions={
            <>
              <Button
                onClick={handleDelete}
                color="error"
                variant="outlined"
                size="small"
                disabled={loading || confirmText !== confirmWord}
              >
                {loading ? t('deleting') : t('confirm')}
              </Button>
              <Button onClick={handleClose} size="small" disabled={loading}>
                {t('cancel')}
              </Button>
            </>
          }
        >
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {t('permanent')}
            </Typography>
            <Typography variant="body2">
              {t('willDelete')}
            </Typography>
            <Box component="ul" sx={{ my: 1, pl: 2.5, typography: 'body2' }}>
              <li>{t('items.profile')}</li>
              <li>{t('items.cvs')}</li>
              <li>{t('items.chats')}</li>
              <li>{t('items.subscription')}</li>
            </Box>
          </Box>

          {error && <Alert severity="error">{error}</Alert>}

          <Box>
            <Typography variant="body2" component="label" htmlFor="delete-account-confirm">
              {t.rich('typeToConfirm', { word: confirmWord, strong: (chunks) => <strong>{chunks}</strong> })}
            </Typography>
            <TextField
              id="delete-account-confirm"
              fullWidth
              size="small"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={confirmWord}
              autoComplete="off"
              sx={{ mt: 1, maxWidth: 360 }}
            />
          </Box>
        </InlineConfirm>
      )}
    </SettingRow>
  );
}
