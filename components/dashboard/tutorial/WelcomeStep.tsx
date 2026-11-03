import React from 'react';
import { Typography } from '@mui/material';

// The dialog's title already says "Welcome to Curri": this is its sentence.
const WelcomeStep: React.FC = () => (
  <Typography variant="body2" sx={{ color: "text.secondary" }}>
    We&apos;re excited to help you create professional, AI-powered CVs that stand out.
    Let&apos;s take a quick tour to get you started!
  </Typography>
);

export default WelcomeStep;
