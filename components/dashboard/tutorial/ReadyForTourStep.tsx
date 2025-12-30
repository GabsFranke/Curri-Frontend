import React from 'react';
import { Box, Typography, useTheme, useMediaQuery } from '@mui/material';
import TourIcon from '@mui/icons-material/Tour';

const TourStep: React.FC = () => {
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
        Take a Quick Tour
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
        Let&apos;s explore the dashboard together! We&apos;ll show you where everything is and how to make the most of Curri&apos;s features.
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

export default TourStep;
