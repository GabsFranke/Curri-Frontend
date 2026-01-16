import React from 'react';
import { Box, Typography, Button, useTheme, useMediaQuery } from '@mui/material';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import { useRouter } from 'next/navigation';
import { formatCurrency } from '@/lib/formatters';

interface CreditCheckStepProps {
  creditBalance: number;
  onContinue?: () => void;
}

const CreditCheckStep: React.FC<CreditCheckStepProps> = ({ 
  creditBalance,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const router = useRouter();

  const handleGetCredits = () => {
    router.push('/pricing');
  };

  const hasCredits = creditBalance > 0;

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
        <AccountBalanceWalletIcon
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
        {hasCredits ? "Credits Ready!" : "Get Credits to Start"}
      </Typography>

      <Typography
        variant="body1"
        color="text.secondary"
        sx={{
          mb: isMobile ? 2 : 3,
          maxWidth: isMobile ? '100%' : 400,
          fontSize: isMobile ? '0.875rem' : '1rem',
        }}
      >
        {hasCredits 
          ? `You have ${formatCurrency(creditBalance)} available for AI-powered CV creation and PDF generation. Need more? You can add credits anytime.`
          : "Credits power your AI assistant and PDF generation. Get started with our flexible pricing plans."
        }
      </Typography>

      {hasCredits ? (
        <Box
          sx={{
            p: isMobile ? 1.5 : 2,
            borderRadius: 2,
            backgroundColor: theme.palette.success.main + '15',
            border: `1px solid ${theme.palette.success.main}40`,
            width: '100%',
            mb: 2,
          }}
        >
          <Typography variant="body2" color="success.main" sx={{ fontWeight: 500 }}>
            ✓ {formatCurrency(creditBalance)} available
          </Typography>
        </Box>
      ) : null}
      
      <Button
        variant={hasCredits ? "outlined" : "contained"}
        color="primary"
        onClick={handleGetCredits}
        size="small"
        sx={{
          minHeight: isMobile ? 44 : 36,
          width: isMobile ? '100%' : 'auto',
        }}
      >
        {hasCredits ? "Add More Credits" : "View Pricing"}
      </Button>
    </Box>
  );
};

export default CreditCheckStep;
