import React from 'react';
import { Typography } from '@mui/material';

const TourStep: React.FC = () => (
  <>
    <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
      Take a Quick Tour
    </Typography>

    <Typography variant="body2" sx={{ color: "text.secondary" }}>
      Let&apos;s explore the dashboard together! We&apos;ll show you where everything is and how to make the most of Curri&apos;s features.
    </Typography>

    <Typography variant="caption" sx={{ color: "text.secondary" }}>
      This will only take a minute!
    </Typography>
  </>
);

export default TourStep;
