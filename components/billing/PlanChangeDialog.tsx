"use client";

import { useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Typography from "@mui/material/Typography";
import type { Subscription, SubscriptionTier, SubscriptionTierConfig } from "@/types/billing.types";
import { formatCurrency, formatShortDate } from "@/lib/formatters";
import logger from "@/lib/logger";
import { useBillingActions } from "@/hooks/useBillingActions";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useBillingStore } from "@/store/billingStore";

const DAY_MS = 24 * 60 * 60 * 1000;

/** "PREMIUM" as "Premium". */
export const tierName = (tier: string) => tier.charAt(0) + tier.slice(1).toLowerCase();

/** The tier order the backend uses; a plan's rank, not its price, says whether a change is an upgrade. */
const TIER_ORDER: SubscriptionTier[] = ["FREE", "BASIC", "STANDARD", "PREMIUM", "PRO"];

/** A billing interval in months as the values the period phrase in the messages selects on. */
const periodValues = (months: number) => ({
  period: months === 1 ? "month" : months === 3 ? "quarter" : months === 12 ? "year" : "other",
  months,
});

/** The date some months on; a day the target month lacks becomes its last day, as Lemon Squeezy bills. */
function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return result;
}

/** An amount in dollars as dollars and cents. */
const dollars = (amount: number, locale: string) => formatCurrency(amount * 100, locale);

export interface PlanChangeDialogProps {
  /** The plan's variant the user picked; null keeps the dialog closed. */
  variantId: string | null;
  /** Every plan the page sells: the prices and credits come from here. */
  tiers: SubscriptionTierConfig[];
  onClose: () => void;
  /** The change failed; the page reports it. */
  onError: (error: Error) => void;
  /** The current time; tests fix it. */
  now?: Date;
}

/**
 * Asks before a plan action is sent, in three cases picked by the plan's rank
 * against the subscriber's. A higher plan shows the prorated charge and the
 * credits it brings (estimates: Lemon Squeezy computes the real charge) and
 * resumes a cancelled plan with it. A lower plan cancels the current one, which
 * stays active until the period ends; the user subscribes to the lower plan
 * after that. The current plan while cancelled is resumed. Nothing is sent
 * until Confirm.
 */
export default function PlanChangeDialog({ variantId, tiers, onClose, onError, now }: PlanChangeDialogProps) {
  const t = useTranslations("app.billing.planChange");
  const locale = useLocale();
  const liveSubscription = useBillingStore((state) => state.subscription);
  const { subscribeToPlan, cancelSubscription, reactivateSubscription } = useBillingActions();
  const { showSnackbar } = useSnackbar();
  const [submitting, setSubmitting] = useState(false);
  // Set at once on the first click: a second click in the same tick sees it before state updates.
  const sent = useRef(false);
  // The plan, and the subscription as it was before Confirm, stay on screen while the dialog fades
  // out: the change reloads the subscription first, and the text would turn into another case.
  const lastTarget = useRef<SubscriptionTierConfig | undefined>(undefined);
  const shownSubscription = useRef<Subscription | null>(null);

  const picked = variantId ? tiers.find((tier) => tier.variantId === variantId) : undefined;
  if (picked) lastTarget.current = picked;
  if (picked && !submitting) shownSubscription.current = liveSubscription;
  const target = picked ?? lastTarget.current;
  const subscription = shownSubscription.current;
  const current = subscription ? tiers.find((tier) => tier.tier === subscription.tier) : undefined;

  const renewal = subscription?.current_period_end ? formatShortDate(subscription.current_period_end, locale) : null;
  const targetRank = target ? TIER_ORDER.indexOf(target.tier) : -1;
  const currentRank = subscription ? TIER_ORDER.indexOf(subscription.tier) : -1;
  const isUpgrade = !!target && !!subscription && targetRank > currentRank;
  const isDowngrade = !!target && !!subscription && targetRank < currentRank;
  const cancelling = !!subscription?.cancel_at_period_end;
  const currentName = subscription ? tierName(subscription.tier) : "";
  // The messages name the renewal by its date, or "your next renewal" when there is none.
  const when = { hasDate: renewal ? "yes" : "no", date: renewal ?? "" };
  const changesInterval = !!target && !!current && target.billingIntervalMonths !== current.billingIntervalMonths;

  // Lemon Squeezy prorates by the exact time left in the period, so the share is taken the same way;
  // the whole days are only for the text. Across intervals it credits the old plan's unused time against
  // the new plan's whole price and starts a new period now.
  let payNow: number | null = null;
  let daysLeft = 0;
  let newRenewal: string | null = null;
  if (isUpgrade && target && current && subscription) {
    const today = now ?? new Date();
    const start = new Date(subscription.current_period_start).getTime();
    const end = new Date(subscription.current_period_end).getTime();
    const left = Math.min(end - start, Math.max(0, end - today.getTime()));
    if (end > start) {
      daysLeft = Math.ceil(left / DAY_MS);
      payNow = changesInterval
        ? target.totalPrice - (current.totalPrice * left) / (end - start)
        : ((target.totalPrice - current.totalPrice) * left) / (end - start);
    }
    newRenewal = formatShortDate(addMonths(today, target.billingIntervalMonths).toISOString(), locale);
  }
  const creditsNow = payNow !== null && target ? (payNow * target.totalCreditsCents) / 100 / target.totalPrice : null;
  const price = (chunks: ReactNode) => (
    <Box component="span" sx={(theme) => ({ fontFamily: theme.tokens.font.mono })}>
      {chunks}
    </Box>
  );

  const handleConfirm = async () => {
    if (sent.current || !target) return;
    sent.current = true;
    setSubmitting(true);
    try {
      if (isUpgrade) {
        await subscribeToPlan(target.variantId, target.tier);
        showSnackbar(t("upgraded"), "success");
      } else if (isDowngrade) {
        await cancelSubscription();
        showSnackbar(t("endsOn", { current: currentName, target: tierName(target.tier), ...when }), "success");
      } else {
        await reactivateSubscription();
        showSnackbar(t("renewsOn", { current: currentName, ...when }), "success");
      }
    } catch (error) {
      logger.error("[PlanChangeDialog] Plan change failed:", error);
      onError(error instanceof Error ? error : new Error(t("changeFailed")));
    } finally {
      sent.current = false;
      setSubmitting(false);
      onClose();
    }
  };

  const handleClose = () => {
    if (!submitting) onClose();
  };

  return (
    <Dialog
      open={!!picked}
      onClose={handleClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="plan-change-title"
      aria-describedby="plan-change-text"
      sx={{
        "& .MuiDialog-paper": (theme) => ({
          bgcolor: "background.paper",
          backgroundImage: "none",
          border: 1,
          borderColor: "divider",
          borderRadius: `${theme.tokens.radius.xl}px`,
          boxShadow: theme.tokens.shadow.lg,
        }),
      }}
    >
      {target && (
        <>
          <DialogTitle id="plan-change-title">
            {isUpgrade || isDowngrade ? t("switchTitle", { plan: tierName(target.tier) }) : t("resumeTitle", { plan: currentName })}
          </DialogTitle>
          <DialogContent>
            <Box id="plan-change-text" sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              {isUpgrade ? (
                <>
                  {payNow !== null && creditsNow !== null ? (
                    <Typography variant="body2">
                      {t.rich(changesInterval ? "payNowChangedInterval" : "payNowSameInterval", {
                        amount: dollars(payNow, locale),
                        credits: dollars(creditsNow, locale),
                        plan: tierName(target.tier),
                        current: currentName,
                        days: daysLeft,
                        price,
                      })}
                    </Typography>
                  ) : (
                    <Typography variant="body2">
                      {changesInterval
                        ? t("payUnknownChangedInterval", { plan: tierName(target.tier), current: currentName })
                        : t("payUnknownSameInterval")}
                    </Typography>
                  )}
                  <Typography variant="body2">
                    {t.rich(changesInterval && newRenewal ? "newPeriod" : "fromRenewal", {
                      date: changesInterval && newRenewal ? newRenewal : (renewal ?? ""),
                      hasDate: changesInterval && newRenewal ? "yes" : renewal ? "yes" : "no",
                      amount: dollars(target.totalPrice, locale),
                      ...periodValues(target.billingIntervalMonths),
                      price,
                    })}
                  </Typography>
                  {cancelling && (
                    <Typography variant="body2">
                      {t("alsoResumes", when)}
                    </Typography>
                  )}
                </>
              ) : isDowngrade ? (
                <Typography variant="body2">
                  {t("downgradeBody", { current: currentName, target: tierName(target.tier), ...when })}
                </Typography>
              ) : (
                <Typography variant="body2">
                  {t.rich("resumeBody", {
                    current: currentName,
                    amount: dollars(target.totalPrice, locale),
                    ...when,
                    ...periodValues(target.billingIntervalMonths),
                    price,
                  })}
                </Typography>
              )}
              {isUpgrade && (
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  {t("finalCharge")}
                </Typography>
              )}
            </Box>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={handleClose} disabled={submitting}>
              {t("cancel")}
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirm}
              disabled={submitting}
              startIcon={submitting ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {t("confirm")}
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
