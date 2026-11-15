import React from 'react';
import { useTranslations } from 'next-intl';
import { Typography } from '@mui/material';

const TourStep: React.FC = () => {
  const t = useTranslations('app.tutorial.tour');
  return (
  <>
    <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
      {t('title')}
    </Typography>

    <Typography variant="body2" sx={{ color: "text.secondary" }}>
      {t('body')}
    </Typography>

    <Typography variant="caption" sx={{ color: "text.secondary" }}>
      {t('hint')}
    </Typography>
  </>
  );
};

export default TourStep;
