'use client';

import { useRef, useState } from 'react';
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
    if (confirmText !== 'DELETE') {
      setError('Please type DELETE to confirm');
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
      setError('Failed to delete account. Please contact support.');
      setLoading(false);
    }
  };

  return (
    <SettingRow
      title={<Box component="span" sx={{ color: 'error.text' }}>Delete account</Box>}
      description="Permanently delete your account and all associated data. This action cannot be undone."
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
            Delete my account
          </Button>
        )
      }
    >
      {open && (
        <InlineConfirm
          label="Delete account"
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
                disabled={loading || confirmText !== 'DELETE'}
              >
                {loading ? 'Deleting...' : 'Delete account'}
              </Button>
              <Button onClick={handleClose} size="small" disabled={loading}>
                Cancel
              </Button>
            </>
          }
        >
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              This action is permanent and cannot be undone!
            </Typography>
            <Typography variant="body2">
              All your data will be permanently deleted including:
            </Typography>
            <Box component="ul" sx={{ my: 1, pl: 2.5, typography: 'body2' }}>
              <li>Profile information</li>
              <li>All CVs and templates</li>
              <li>Chat history</li>
              <li>Subscription (will be cancelled)</li>
            </Box>
          </Box>

          {error && <Alert severity="error">{error}</Alert>}

          <Box>
            <Typography variant="body2" component="label" htmlFor="delete-account-confirm">
              Type <strong>DELETE</strong> to confirm:
            </Typography>
            <TextField
              id="delete-account-confirm"
              fullWidth
              size="small"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              autoComplete="off"
              sx={{ mt: 1, maxWidth: 360 }}
            />
          </Box>
        </InlineConfirm>
      )}
    </SettingRow>
  );
}
