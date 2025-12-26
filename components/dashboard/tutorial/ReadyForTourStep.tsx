import React from 'react';
import { Box, Typography, useTheme, useMediaQuery } from '@mui/material';
import TourIcon from '@mui/icons-material/Tour';

interface ReadyForTourStepProps {
  isImporting?: boolean;
}

const ReadyForTourStep: React.FC<ReadyForTourStepProps> = ({ isImporting = false }) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        py: isMobile ? 2 : 3,
      }}
    >
      <Box
        sx={{
          width: isMobile ? 64 : 80,
          height: isMobile ? 64 : 80,
          borderRadius: '50%',
          backgroundColor: theme.palette.primary.main + '15',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          mb: isMobile ? 2 : 3,
        }}
      >
        <TourIcon
          sx={{
            fontSize: isMobile ? 32 : 40,
            color: theme.palette.primary.main,
          }}
        />
      </Box>

      <Typography
        variant={isMobile ? 'h6' : 'h5'}
        sx={{ mb: isMobile ? 1.5 : 2, fontWeight: 600 }}
      >
        Ready to Explore?
      </Typography>

      <Typography
        variant="body1"
        color="text.secondary"
        sx={{
          mb: isMobile ? 2 : 2.5,
          maxWidth: isMobile ? '100%' : 500,
          fontSize: isMobile ? '0.875rem' : '1rem',
          lineHeight: 1.6,
        }}
      >
        {isImporting 
          ? "While our AI agent imports your profile, let's take a quick tour of the dashboard to help you get familiar with the platform."
          : "Let's take a quick tour of the dashboard to help you get familiar with the platform."}
      </Typography>

      <Typography
        variant="body2"
        color="text.secondary"
        sx={{
          fontSize: isMobile ? '0.8rem' : '0.875rem',
        }}
      >
        This will only take a minute!
      </Typography>
    </Box>
  );
};

export default ReadyForTourStep;
