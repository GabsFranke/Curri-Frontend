import React from 'react';
import { Box, Typography, Button } from '@mui/material';
import { useRouter } from "@/i18n/navigation";
import { formatCredit } from '@/lib/formatters';

interface CreditCheckStepProps {
  creditBalance: number;
  onContinue?: () => void;
}

const CreditCheckStep: React.FC<CreditCheckStepProps> = ({ 
  creditBalance,
}) => {
  const router = useRouter();

  const handleGetCredits = () => {
    router.push('/pricing');
  };

  const hasCredits = creditBalance > 0;

  return (
    <>
      <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
        {hasCredits ? "Credits Ready!" : "Get Credits to Start"}
      </Typography>

      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {hasCredits 
          ? `You have ${formatCredit(creditBalance)} available for AI-powered CV creation and PDF generation. Need more? You can add credits anytime.`
          : "Credits power your AI assistant and PDF generation. Get started with our flexible pricing plans."
        }
      </Typography>

      {hasCredits ? (
        <Box
          sx={(theme) => ({
            px: 2,
            py: 1.5,
            borderRadius: `${theme.tokens.radius.md}px`,
            bgcolor: 'success.soft',
            border: 1,
            borderColor: 'success.line',
          })}
        >
          <Typography
            variant="body2"
            sx={(theme) => ({ color: 'success.text', fontFamily: theme.tokens.font.mono })}
          >
            {formatCredit(creditBalance)} available
          </Typography>
        </Box>
      ) : null}

      <Box>
        <Button variant="outlined" onClick={handleGetCredits} size="small">
          {hasCredits ? "Add More Credits" : "View Pricing"}
        </Button>
      </Box>
    </>
  );
};

export default CreditCheckStep;
