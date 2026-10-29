"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { NARROW, START_FREE_HREF } from "@/components/public";
import { useBillingActions } from "@/hooks/useBillingActions";
import { useBillingConfig } from "@/hooks/useBillingConfig";
import { useBillingStore } from "@/store/billingStore";
import { MONTHLY_PLAN, SIGNUP_CREDIT, cvsFor, formatMoney, type PricedModel } from "@/lib/pricing";
import logger from "@/lib/logger";
import Segmented from "./Segmented";

/** The credit the one-time card counts CVs against. */
const PER_TOP_UP = 10;

export interface PlanCardsProps {
  model: PricedModel;
  /** A variant from the URL (`?priceId=`): its card is marked and its amount chosen. */
  preselectedPriceId?: string;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  onError: (message: string) => void;
}

/** Log in, then come back to this page with the variant chosen. */
const loginHref = (variantId?: string) =>
  `/auth/login?returnTo=${encodeURIComponent(variantId ? `/pricing?priceId=${variantId}` : "/pricing")}`;

/** Free, Monthly and One-time, side by side: what each costs and how many CVs it makes with `model`. */
export default function PlanCards({ model, preselectedPriceId, isAuthenticated, isAuthLoading, onError }: PlanCardsProps) {
  const router = useRouter();
  const subscription = useBillingStore((state) => state.subscription);
  const { subscribeToPlan, purchaseCredits, isLoading: isBuying } = useBillingActions();
  // Public endpoints. The cards render from the constants until (or unless) these load.
  const { config, tiers } = useBillingConfig({ enabled: true });

  const monthlyTier = tiers.find((tier) => tier.billingIntervalMonths === 1) ?? null;
  const monthlyPrice = monthlyTier ? monthlyTier.totalPrice : MONTHLY_PLAN.price;
  const monthlyCredits = monthlyTier ? monthlyTier.totalCreditsCents / 100 : MONTHLY_PLAN.credits;
  const isSubscriber = !!monthlyTier && subscription?.tier === monthlyTier.tier;

  const topUps = config?.fundingOptions ?? [];
  const preselectedTopUp = topUps.find((option) => option.variantId === preselectedPriceId);
  const defaultTopUp = preselectedTopUp ?? topUps.find((option) => option.amountCents === PER_TOP_UP * 100) ?? topUps[0];
  const [chosenTopUp, setChosenTopUp] = useState<string>();
  const topUp = topUps.find((option) => option.variantId === chosenTopUp) ?? defaultTopUp;

  const buy = async (variantId: string, tier?: string) => {
    if (!isAuthenticated) {
      router.push(loginHref(variantId));
      return;
    }
    try {
      if (tier) await subscribeToPlan(variantId, tier);
      else await purchaseCredits(variantId);
    } catch (error) {
      logger.error("[Pricing] Purchase failed:", error);
      onError(error instanceof Error ? error.message : "Purchase failed. Please try again.");
    }
  };

  const busy = isBuying || isAuthLoading;

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        gap: 2,
        [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" },
      }}
    >
      <PlanCard
        id="plan-free"
        name="Free"
        price={formatMoney(0)}
        text={`${formatMoney(SIGNUP_CREDIT)} credit when you sign up`}
        cvs={`about ${cvsFor(SIGNUP_CREDIT, model)} CVs`}
        action={
          isAuthenticated ? (
            <QuietLabel>Given at sign-up</QuietLabel>
          ) : (
            <Button variant="outlined" size="large" fullWidth href={START_FREE_HREF} disabled={isAuthLoading}>
              Start free
            </Button>
          )
        }
      />
      <PlanCard
        id="plan-monthly"
        name="Monthly"
        price={formatMoney(monthlyPrice)}
        per="/mo"
        text={`${formatMoney(monthlyCredits)} in credits each month, cancel any time`}
        cvs={`about ${cvsFor(monthlyCredits, model)} CVs a month`}
        preselected={!!monthlyTier && monthlyTier.variantId === preselectedPriceId}
        action={
          isSubscriber ? (
            <QuietLabel>Active plan</QuietLabel>
          ) : (
            <Button
              variant="contained"
              size="large"
              fullWidth
              // Without the tiers there is nothing to subscribe to yet; visitors can still log in.
              disabled={busy || (isAuthenticated && !monthlyTier)}
              onClick={() => (monthlyTier ? buy(monthlyTier.variantId, monthlyTier.tier) : router.push(loginHref()))}
            >
              Subscribe
            </Button>
          )
        }
      />
      <PlanCard
        id="plan-one-time"
        name="One-time"
        price="Any amount"
        text="Top up any amount; these credits never expire"
        cvs={`about ${cvsFor(PER_TOP_UP, model)} CVs per ${formatMoney(PER_TOP_UP)}`}
        preselected={!!preselectedTopUp}
        action={
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            {topUps.length > 0 && (
              <>
                <Typography
                  id="top-up-amount"
                  variant="caption"
                  color="text.secondary"
                  sx={(theme) => ({ fontFamily: theme.tokens.font.mono, letterSpacing: "0.1em", textTransform: "uppercase" })}
                >
                  Amount
                </Typography>
                <Segmented
                  labelledBy="top-up-amount"
                  mono
                  value={topUp?.variantId}
                  onChange={setChosenTopUp}
                  options={topUps.map((option) => ({ value: option.variantId, label: formatMoney(option.amountCents / 100) }))}
                />
              </>
            )}
            <Button
              variant="outlined"
              size="large"
              fullWidth
              disabled={busy || (isAuthenticated && !topUp)}
              onClick={() => (topUp ? buy(topUp.variantId) : router.push(loginHref()))}
            >
              {topUp ? `Buy ${formatMoney(topUp.amountCents / 100)}` : "Buy credits"}
            </Button>
          </Box>
        }
      />
    </Box>
  );
}

interface PlanCardProps {
  id: string;
  name: string;
  price: string;
  per?: string;
  text: string;
  cvs: string;
  preselected?: boolean;
  action: ReactNode;
}

function PlanCard({ id, name, price, per, text, cvs, preselected = false, action }: PlanCardProps) {
  const titleId = `${id}-title`;
  return (
    <Box
      component="article"
      aria-labelledby={titleId}
      data-preselected={preselected}
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        gap: 1,
        p: 3,
        minWidth: 0,
        borderRadius: `${theme.tokens.radius.lg}px`,
        bgcolor: "background.paper",
        border: 1,
        borderColor: preselected ? "primary.main" : "divider",
      })}
    >
      <Typography id={titleId} variant="h6" component="h2" sx={{ fontWeight: 600 }}>
        {name}
      </Typography>
      <Box sx={{ display: "flex", alignItems: "baseline", gap: 0.5 }}>
        <Typography
          variant="h3"
          component="p"
          sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 500, letterSpacing: "-0.02em" })}
        >
          {price}
        </Typography>
        {per && (
          <Typography variant="body2" component="span" color="text.secondary" sx={(theme) => ({ fontFamily: theme.tokens.font.mono })}>
            {per}
          </Typography>
        )}
      </Box>
      <Typography variant="body2" color="text.secondary">
        {text}
      </Typography>
      <Typography
        variant="body2"
        sx={(theme) => ({
          fontFamily: theme.tokens.font.mono,
          color: "primary.text",
          pt: 1.5,
          mt: 0.5,
          borderTop: `1px solid ${theme.palette.divider}`,
        })}
      >
        {cvs}
      </Typography>
      <Box sx={{ mt: "auto", pt: 2 }}>{action}</Box>
    </Box>
  );
}

/** A plain label where a button would be: nothing to do on this card. */
function QuietLabel({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={(theme) => ({
        typography: "body2",
        py: 1.25,
        textAlign: "center",
        fontWeight: 600,
        color: "text.secondary",
        border: 1,
        borderColor: "divider",
        borderRadius: `${theme.tokens.radius.md}px`,
      })}
    >
      {children}
    </Box>
  );
}
