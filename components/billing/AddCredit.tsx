"use client";

import React, { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import { mutate } from "swr";
import SettingsSection from "@/components/ui/SettingsSection";
import { formatCredit, formatShortDate } from "@/lib/formatters";
import { useBillingActions } from "@/hooks/useBillingActions";
import { useBillingConfig } from "@/hooks/useBillingConfig";
import { subscribeToLemonSqueezyEvent } from "@/lib/lemon-squeezy";
import logger from "@/lib/logger";
import { useBillingStore } from "@/store/billingStore";
import PlanChangeDialog, { tierName } from "./PlanChangeDialog";

/** The one-time amount marked Popular. */
const POPULAR_AMOUNT_CENTS = 2500;

const monoSx = (theme: Theme) => ({ fontFamily: theme.tokens.font.mono });

const softLabelSx = (color: "primary" | "success") => (theme: Theme) => ({
  display: "inline-flex",
  px: 0.75,
  borderRadius: `${theme.tokens.radius.pill}px`,
  border: 1,
  borderColor: `${color}.line`,
  bgcolor: `${color}.soft`,
  color: `${color}.text`,
  typography: "caption",
  fontWeight: 600,
  whiteSpace: "nowrap",
});

/** A plan or top-up card: highlighted when it is the current plan or the one the URL asked for. */
const cardSx = (highlight: "current" | "preselected" | null) => (theme: Theme) => ({
  display: "flex",
  flexDirection: "column",
  gap: 1,
  p: 2,
  minWidth: 0,
  borderRadius: `${theme.tokens.radius.md}px`,
  border: 1,
  borderColor: highlight === "preselected" ? "primary.main" : highlight === "current" ? theme.palette.primary.line : "divider",
  bgcolor: highlight === "current" ? theme.palette.primary.soft : "transparent",
});

/** A label in mono capitals over a group of cards. */
function GroupLabel({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <Typography
      id={id}
      variant="caption"
      component="h3"
      sx={[{
        color: "text.secondary"
      }, (theme) => ({ ...monoSx(theme), letterSpacing: "0.1em", textTransform: "uppercase" })]}>
      {children}
    </Typography>
  );
}

/** The billing interval as the key the period messages select on. */
const billingPeriod = (months: number) => (months === 3 ? "quarter" : months === 12 ? "year" : "month");

export interface AddCreditProps {
  /** A variant from the URL (`?priceId=`): its card is marked. */
  preselectedPriceId?: string;
  onPurchaseSuccess?: () => void;
  onPurchaseError?: (error: Error) => void;
}

/**
 * Plans and one-time top-ups. Buying opens the payment provider's checkout;
 * when it succeeds, the balance, the plan and every SWR list refresh.
 */
export function AddCredit({ preselectedPriceId, onPurchaseSuccess, onPurchaseError }: AddCreditProps) {
  const t = useTranslations("app.billing.addCredit");
  const locale = useLocale();
  const subscription = useBillingStore((state) => state.subscription);
  const { subscribeToPlan, purchaseCredits, isLoading: isActionLoading } = useBillingActions();
  const { config, tiers, isLoading, error } = useBillingConfig({ enabled: true });
  const [changingTo, setChangingTo] = useState<string | null>(null);

  // The checkout overlay reports back here.
  useEffect(() => {
    const handleCheckoutSuccess = async () => {
      logger.info("[AddCredit] Checkout completed successfully");

      // Wait a moment for the webhook to land, then refresh all billing data.
      setTimeout(async () => {
        try {
          await Promise.all([
            useBillingStore.getState().fetchBalance(),
            useBillingStore.getState().fetchSubscription(),
          ]);
          // Refetch every SWR key, the transactions included.
          mutate(() => true);
          logger.info("[AddCredit] Balance, subscription, and transactions refreshed");
        } catch (refreshError) {
          logger.error("[AddCredit] Failed to refresh billing data:", refreshError);
        }
      }, 2000);

      onPurchaseSuccess?.();
    };

    const handleCheckoutClose = () => {
      logger.info("[AddCredit] Checkout closed by user");
    };

    const handleCheckoutError = (data: unknown) => {
      logger.error("[AddCredit] Checkout error:", data);
      let errorMessage = t("checkoutFailed");
      if (data && typeof data === "object" && "message" in data) {
        errorMessage = t("checkoutFailedWith", { message: (data as { message: string }).message });
      }
      onPurchaseError?.(new Error(errorMessage));
    };

    const unsubscribeSuccess = subscribeToLemonSqueezyEvent("Checkout.Success", handleCheckoutSuccess);
    const unsubscribeClose = subscribeToLemonSqueezyEvent("Checkout.Close", handleCheckoutClose);
    const unsubscribeError = subscribeToLemonSqueezyEvent("Checkout.Error", handleCheckoutError);

    return () => {
      unsubscribeSuccess();
      unsubscribeClose();
      unsubscribeError();
    };
  }, [onPurchaseSuccess, onPurchaseError, t]);

  const handlePurchase = async (variantId: string, tier?: string) => {
    // A subscriber's plan change asks first; the dialog sends it on Confirm.
    if (tier && subscription) {
      setChangingTo(variantId);
      return;
    }
    try {
      if (tier) {
        await subscribeToPlan(variantId, tier);
      } else {
        await purchaseCredits(variantId);
      }
    } catch (purchaseError) {
      logger.error("[AddCredit] Purchase failed:", purchaseError);
      onPurchaseError?.(purchaseError instanceof Error ? purchaseError : new Error(t("purchaseFailed")));
    }
  };

  const body = () => {
    if (isLoading) {
      return (
        <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
          <CircularProgress />
        </Box>
      );
    }
    if (error) {
      return <Alert severity="error">{(error as Error)?.message || String(error)}</Alert>;
    }
    if (!tiers.length || !config) {
      return <Alert severity="warning">{t("noOptions")}</Alert>;
    }

    const currentTier = subscription?.tier || "FREE";
    const currentTierIndex = tiers.findIndex((tier) => tier.tier === currentTier);
    // A cancelled plan stays active until the period ends; it can be resumed, and a lower plan waits for the end.
    const cancelling = !!subscription?.cancel_at_period_end;

    return (
      <>
        <Box
          component="section"
          aria-labelledby="add-credit-plans"
          sx={{ display: "flex", flexDirection: "column", gap: 1 }}
        >
          <GroupLabel id="add-credit-plans">{t("plans")}</GroupLabel>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {t("plansHint")}
          </Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 1.5 }}>
            {tiers.map((tier, tierIndex) => {
              const isCurrent = tier.tier === currentTier;
              const isUpgrade = currentTierIndex < tierIndex;
              const isDowngrade = currentTierIndex > tierIndex && currentTierIndex !== -1;
              const waiting = cancelling && isDowngrade;
              const period = billingPeriod(tier.billingIntervalMonths);
              const priceCents = Math.round(tier.totalPrice * 100);
              const bonusCents = tier.totalCreditsCents - priceCents;
              const bonusPercent = priceCents > 0 ? Math.round((bonusCents / priceCents) * 100) : 0;
              const titleId = `plan-${tier.tier}`;
              return (
                <Box
                  key={tier.tier}
                  component="article"
                  aria-labelledby={titleId}
                  data-preselected={tier.variantId === preselectedPriceId}
                  sx={cardSx(isCurrent ? "current" : tier.variantId === preselectedPriceId ? "preselected" : null)}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                    <Typography id={titleId} variant="body1" component="h4" sx={{ fontWeight: 600, mr: "auto" }}>
                      {t("intervalLabel", { period })}
                    </Typography>
                    {bonusPercent > 0 && <Box component="span" sx={softLabelSx("success")}>+{bonusPercent}%</Box>}
                    {isCurrent && <Box component="span" sx={softLabelSx("primary")}>{t("current")}</Box>}
                  </Box>
                  <Typography variant="h5" component="p" sx={(theme) => ({ ...monoSx(theme), fontWeight: 500 })}>
                    {formatCredit(priceCents, locale)}
                    <Typography component="span" variant="body2" sx={{ color: "text.secondary" }}>
                      {t("pricePer", { period })}
                    </Typography>
                  </Typography>
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {bonusCents > 0
                      ? t.rich("creditsPerBonus", {
                          credits: formatCredit(tier.totalCreditsCents, locale),
                          bonus: formatCredit(bonusCents, locale),
                          period,
                          amount: (chunks) => <Box component="span" sx={(theme) => ({ ...monoSx(theme), color: "text.primary" })}>{chunks}</Box>,
                        })
                      : t.rich("creditsPer", {
                          credits: formatCredit(tier.totalCreditsCents, locale),
                          period,
                          amount: (chunks) => <Box component="span" sx={(theme) => ({ ...monoSx(theme), color: "text.primary" })}>{chunks}</Box>,
                        })}
                  </Typography>
                  {isCurrent && !cancelling ? (
                    <Typography
                      variant="body2"
                      sx={{
                        color: "text.secondary",
                        mt: "auto",
                        fontWeight: 600
                      }}>
                      {t("activePlan")}
                    </Typography>
                  ) : (
                    <Button
                      variant="outlined"
                      size="small"
                      disabled={isActionLoading || waiting}
                      onClick={() => handlePurchase(tier.variantId, tier.tier)}
                      sx={{ mt: "auto", alignSelf: "flex-start" }}
                    >
                      {isCurrent
                        ? t("resume", { plan: tierName(tier.tier) })
                        : waiting
                          ? t("from", { date: formatShortDate(subscription?.current_period_end ?? "", locale) })
                          : isUpgrade
                            ? t("upgrade")
                            : isDowngrade
                              ? t("switchPlan")
                              : t("subscribe")}
                    </Button>
                  )}
                </Box>
              );
            })}
          </Box>
        </Box>

        <Box
          component="section"
          aria-labelledby="add-credit-one-time"
          sx={{ display: "flex", flexDirection: "column", gap: 1 }}
        >
          <GroupLabel id="add-credit-one-time">{t("oneTime")}</GroupLabel>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {t("oneTimeHint")}
          </Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 1.5 }}>
            {config.fundingOptions.map((option, index) => {
              const amount = formatCredit(option.amountCents, locale);
              const isPreselected = option.variantId === preselectedPriceId;
              return (
                <Box
                  key={option.variantId || `funding-option-${index}`}
                  data-preselected={isPreselected}
                  sx={cardSx(isPreselected ? "preselected" : null)}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                    <Typography variant="h5" component="p" sx={(theme) => ({ ...monoSx(theme), fontWeight: 500, mr: "auto" })}>
                      {amount}
                    </Typography>
                    {option.amountCents === POPULAR_AMOUNT_CENTS && (
                      <Box component="span" sx={softLabelSx("primary")}>{t("popular")}</Box>
                    )}
                  </Box>
                  <Button
                    variant="outlined"
                    size="small"
                    disabled={isActionLoading}
                    onClick={() => handlePurchase(option.variantId)}
                    aria-label={t("buyAmount", { amount })}
                    sx={{ alignSelf: "flex-start" }}
                  >
                    {t("buy")}
                  </Button>
                </Box>
              );
            })}
          </Box>
        </Box>
      </>
    );
  };

  return (
    <SettingsSection id="add-credit" title={t("title")}>
      {body()}
      <PlanChangeDialog
        variantId={changingTo}
        tiers={tiers}
        onClose={() => setChangingTo(null)}
        onError={(planError) => onPurchaseError?.(planError)}
      />
    </SettingsSection>
  );
}
