import React from 'react';
import { useLocale, useTranslations } from 'next-intl';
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
  const t = useTranslations('app.tutorial.credits');
  const locale = useLocale();

  const handleGetCredits = () => {
    router.push('/pricing');
  };

  const hasCredits = creditBalance > 0;

  return (
    <>
      <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
        {hasCredits ? t("readyTitle") : t("getTitle")}
      </Typography>

      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {hasCredits 
          ? t("readyBody", { amount: formatCredit(creditBalance, locale) })
          : t("getBody")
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
            {t("available", { amount: formatCredit(creditBalance, locale) })}
          </Typography>
        </Box>
      ) : null}

      <Box>
        <Button variant="outlined" onClick={handleGetCredits} size="small">
          {hasCredits ? t("addMore") : t("viewPricing")}
        </Button>
      </Box>
    </>
  );
};

export default CreditCheckStep;
