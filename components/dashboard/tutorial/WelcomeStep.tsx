import React from 'react';
import { Box, Typography, useTheme, useMediaQuery } from '@mui/material';
import WavingHandIcon from '@mui/icons-material/WavingHand';

const WelcomeStep: React.FC = () => {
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
        <WavingHandIcon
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
        Welcome to Curri!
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
        We&apos;re excited to help you create professional, AI-powered CVs that stand out.
        Let&apos;s take a quick tour to get you started!
      </Typography>
    </Box>
  );
};

export default WelcomeStep;
