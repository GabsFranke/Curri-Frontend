import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { useRouter } from 'next/navigation';

interface NoCreditConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onGetCredits: () => void;
}

const NoCreditConfirmDialog: React.FC<NoCreditConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  onGetCredits,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const router = useRouter();

  const handleGetCredits = () => {
    onGetCredits();
    router.push('/pricing');
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      fullScreen={isMobile}
      PaperProps={{
        sx: {
          borderRadius: isMobile ? 0 : 2,
        },
      }}
    >
      <DialogTitle sx={{ pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <WarningAmberIcon color="warning" />
          <Typography variant="h6" component="span">
            Credits Required
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Profile import requires credits to use our AI assistant. Without credits, you won&apos;t be able to import your CV.
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Would you like to get credits now, or continue to explore the platform manually?
        </Typography>
      </DialogContent>

      <DialogActions
        sx={{
          flexDirection: isMobile ? 'column' : 'row',
          gap: isMobile ? 1 : 1,
          p: 2,
          '& > button': {
            width: isMobile ? '100%' : 'auto',
            minHeight: isMobile ? 44 : 36,
          },
        }}
      >
        <Button onClick={onConfirm} variant="text" color="inherit">
          Continue Without Credits
        </Button>
        <Button onClick={handleGetCredits} variant="contained" color="primary">
          Get Credits
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default NoCreditConfirmDialog;
