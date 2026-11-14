import React from 'react';
import { Button, Typography } from '@mui/material';
import { useRouter } from "@/i18n/navigation";
import JobsDialog from '@/components/jobs/JobsDialog';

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
  const router = useRouter();

  const handleGetCredits = () => {
    onGetCredits();
    router.push('/pricing');
  };

  return (
    <JobsDialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullScreen={false}
      title="Credits Required"
      subtitle="Profile import requires credits to use our AI assistant. Without credits, you won't be able to import your CV."
      actions={
        <>
          <Button onClick={onConfirm} color="inherit">
            Continue Without Credits
          </Button>
          <Button onClick={handleGetCredits} variant="contained">
            Get Credits
          </Button>
        </>
      }
    >
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        Would you like to get credits now, or continue to explore the platform manually?
      </Typography>
    </JobsDialog>
  );
};

export default NoCreditConfirmDialog;
