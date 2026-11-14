import React from 'react';
import { useTranslations } from 'next-intl';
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
  const t = useTranslations('app.tutorial.noCredit');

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
      title={t('title')}
      subtitle={t('subtitle')}
      actions={
        <>
          <Button onClick={onConfirm} color="inherit">
            {t('continueWithout')}
          </Button>
          <Button onClick={handleGetCredits} variant="contained">
            {t('getCredits')}
          </Button>
        </>
      }
    >
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {t('question')}
      </Typography>
    </JobsDialog>
  );
};

export default NoCreditConfirmDialog;
