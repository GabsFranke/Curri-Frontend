import React from 'react';
import { useTranslations } from 'next-intl';
import { Typography } from '@mui/material';

// The dialog's title already says "Welcome to Curri": this is its sentence.
const WelcomeStep: React.FC = () => {
  const t = useTranslations('app.tutorial.welcome');
  return (
    <Typography variant="body2" sx={{ color: "text.secondary" }}>
      {t('body')}
    </Typography>
  );
};

export default WelcomeStep;
