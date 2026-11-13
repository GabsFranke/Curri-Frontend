"use client";

import { useRef, useState } from "react";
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

/**
 * The lower plan a subscriber has scheduled for their next renewal, if any: the plan their
 * subscription will renew on (`plan_id`) ranks below the plan they paid for (`tier`).
 */
export function pendingDowngrade(
  subscription: Subscription | null,
  tiers: SubscriptionTierConfig[]
): SubscriptionTierConfig | undefined {
  if (!subscription?.plan_id) return undefined;
  const planned = tiers.find((tier) => tier.variantId === subscription.plan_id);
  return planned && TIER_ORDER.indexOf(planned.tier) < TIER_ORDER.indexOf(subscription.tier) ? planned : undefined;
}

/** "a month", "a quarter", "a year" for a billing interval in months. */
const perPeriod = (months: number) =>
  months === 1 ? "a month" : months === 3 ? "a quarter" : months === 12 ? "a year" : `every ${months} months`;

/** An amount in dollars as dollars and cents. */
const dollars = (amount: number) => formatCurrency(amount * 100);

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
 * Asks before a plan change is sent. An upgrade shows the prorated charge and
 * the credits it brings (estimates: Lemon Squeezy computes the real charge). A
 * downgrade is scheduled for the end of the period and charges nothing now, and
 * picking the paid plan again while one is scheduled cancels it. Nothing is
 * sent until Confirm.
 */
export default function PlanChangeDialog({ variantId, tiers, onClose, onError, now }: PlanChangeDialogProps) {
  const subscription = useBillingStore((state) => state.subscription);
  const { subscribeToPlan } = useBillingActions();
  const { showSnackbar } = useSnackbar();
  const [submitting, setSubmitting] = useState(false);
  // Set at once on the first click: a second click in the same tick sees it before state updates.
  const sent = useRef(false);
  // The plan stays on screen while the dialog fades out.
  const lastTarget = useRef<SubscriptionTierConfig | undefined>(undefined);

  const picked = variantId ? tiers.find((tier) => tier.variantId === variantId) : undefined;
  if (picked) lastTarget.current = picked;
  const target = picked ?? lastTarget.current;
  const current = subscription ? tiers.find((tier) => tier.tier === subscription.tier) : undefined;

  const renewal = subscription?.current_period_end ? formatShortDate(subscription.current_period_end) : null;
  const targetRank = target ? TIER_ORDER.indexOf(target.tier) : -1;
  const currentRank = subscription ? TIER_ORDER.indexOf(subscription.tier) : -1;
  const isUpgrade = !!target && !!subscription && targetRank > currentRank;
  const isKeep = !!target && !!subscription && targetRank === currentRank;
  const scheduled = pendingDowngrade(subscription, tiers);
  const paidName = subscription ? tierName(subscription.tier) : "";
  const renewalText = renewal ?? "your next renewal";

  // Lemon Squeezy prorates by the exact time left in the period, so the share is taken the same way;
  // the whole days are only for the text.
  let payNow: number | null = null;
  let daysLeft = 0;
  if (isUpgrade && target && current && subscription) {
    const start = new Date(subscription.current_period_start).getTime();
    const end = new Date(subscription.current_period_end).getTime();
    const left = Math.min(end - start, Math.max(0, end - (now ?? new Date()).getTime()));
    if (end > start) {
      daysLeft = Math.ceil(left / DAY_MS);
      payNow = ((target.totalPrice - current.totalPrice) * left) / (end - start);
    }
  }
  const creditsNow = payNow !== null && target ? (payNow * target.totalCreditsCents) / 100 / target.totalPrice : null;

  const handleConfirm = async () => {
    if (sent.current || !target) return;
    sent.current = true;
    setSubmitting(true);
    try {
      await subscribeToPlan(target.variantId, target.tier);
      showSnackbar(
        isUpgrade
          ? "Your plan has changed. The added credits appear once the payment goes through."
          : isKeep
            ? `You stay on ${paidName}.`
            : `Your plan switches to ${tierName(target.tier)} on ${renewalText}.`,
        "success"
      );
    } catch (error) {
      logger.error("[PlanChangeDialog] Plan change failed:", error);
      onError(error instanceof Error ? error : new Error("Could not change your plan. Please try again."));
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
            {isKeep ? `Stay on ${paidName}` : `Switch to ${tierName(target.tier)}`}
          </DialogTitle>
          <DialogContent>
            <Box id="plan-change-text" sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              {isKeep ? (
                <Typography variant="body2">
                  {scheduled && `Your switch to ${tierName(scheduled.tier)} on ${renewalText} is cancelled. `}
                  Nothing is charged now.
                </Typography>
              ) : isUpgrade ? (
                <>
                  {payNow !== null && creditsNow !== null ? (
                    <Typography variant="body2">
                      You pay{" "}
                      <Box component="span" sx={(theme) => ({ fontFamily: theme.tokens.font.mono })}>
                        {dollars(payNow)}
                      </Box>{" "}
                      now (the difference for the {daysLeft === 1 ? "1 day" : `${daysLeft} days`} left in this period), plus tax if any, and{" "}
                      <Box component="span" sx={(theme) => ({ fontFamily: theme.tokens.font.mono })}>
                        {dollars(creditsNow)}
                      </Box>{" "}
                      of credits are added once the payment goes through.
                    </Typography>
                  ) : (
                    <Typography variant="body2">
                      You pay the difference for the days left in this period now, plus tax if any, and credits for it are
                      added once the payment goes through.
                    </Typography>
                  )}
                  <Typography variant="body2">
                    {renewal ? `From ${renewal} you` : "From your next renewal you"} pay{" "}
                    <Box component="span" sx={(theme) => ({ fontFamily: theme.tokens.font.mono })}>
                      {dollars(target.totalPrice)}
                    </Box>{" "}
                    {perPeriod(target.billingIntervalMonths)}.
                  </Typography>
                </>
              ) : (
                <Typography variant="body2">
                  You keep {paidName} and your credits until {renewalText}. From then you pay{" "}
                  <Box component="span" sx={(theme) => ({ fontFamily: theme.tokens.font.mono })}>
                    {dollars(target.totalPrice)}
                  </Box>{" "}
                  {perPeriod(target.billingIntervalMonths)}. Nothing is charged now.
                </Typography>
              )}
              {isUpgrade && (
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  Lemon Squeezy makes the final charge and adds tax where it applies, so it can differ by a cent.
                </Typography>
              )}
            </Box>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={handleClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirm}
              disabled={submitting}
              startIcon={submitting ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              Confirm
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
