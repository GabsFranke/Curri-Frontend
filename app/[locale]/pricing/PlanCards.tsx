"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { authUiLocalesQuery } from "@/lib/i18n/authLocale";
import { localePath } from "@/lib/i18n/seo";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { NARROW, startFreeHref, Segmented } from "@/components/public";
import PlanChangeDialog, { tierName } from "@/components/billing/PlanChangeDialog";
import { useBillingActions } from "@/hooks/useBillingActions";
import { useBillingConfig } from "@/hooks/useBillingConfig";
import { useBillingStore } from "@/store/billingStore";
import { MONTHLY_PLAN, SIGNUP_CREDIT, TOP_UP_AMOUNTS, cvsFor, type PricedModel } from "@/lib/pricing";
import { formatShortDate } from "@/lib/formatters";
import logger from "@/lib/logger";

export interface PlanCardsProps {
  model: PricedModel;
  /** A variant from the URL (`?priceId=`): its card is marked and its amount chosen. */
  preselectedPriceId?: string;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  onError: (message: string) => void;
}

/** A subscription plan as a card shows it, from a billing tier or the monthly constants. */
interface Plan {
  /** The tier's name (BASIC, ...); none for the constants' card before the tiers load. */
  tier?: string;
  variantId?: string;
  months: number;
  price: number;
  credits: number;
}

/**
 * Log in, then come back to this page with the variant chosen. Visitors get a
 * plain link: the Auth0 /auth routes need a full page load, not the client router.
 */
const loginHref = (locale: string, variantId?: string) =>
  `/auth/login?returnTo=${encodeURIComponent(localePath(locale, variantId ? `/pricing?priceId=${variantId}` : "/pricing"))}${authUiLocalesQuery(locale)}`;

/**
 * Free, every subscription plan the billing config sells and One-time, side
 * by side: what each costs and how many CVs it makes with `model`. A
 * subscriber sees their plan as active and can switch to another.
 */
export default function PlanCards({ model, preselectedPriceId, isAuthenticated, isAuthLoading, onError }: PlanCardsProps) {
  const locale = useLocale();
  const t = useTranslations("marketing");
  const format = useFormatter();
  /** "$4.82": dollars and cents in the site locale. */
  const money = (dollars: number) => format.number(dollars, { style: "currency", currency: "USD" });
  // The effect and the purchase handler read the translator through this, so they stay the same across renders.
  const tRef = useRef(t);
  tRef.current = t;
  const subscription = useBillingStore((state) => state.subscription);
  const fetchSubscription = useBillingStore((state) => state.fetchSubscription);
  const subscriptionError = useBillingStore((state) => state.subscriptionError);
  const { subscribeToPlan, purchaseCredits, isLoading: isBuying } = useBillingActions();
  // Public endpoints. The cards render from the constants until (or unless) these load.
  const { config, tiers } = useBillingConfig({ enabled: true });

  // A subscriber who pressed Subscribe would start a second subscription, so
  // the plan buttons wait until the current subscription is known, and stay
  // off when reading it failed.
  const [subscriptionChecked, setSubscriptionChecked] = useState(false);
  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    fetchSubscription().finally(() => {
      if (active) setSubscriptionChecked(true);
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated, fetchSubscription]);

  useEffect(() => {
    if (subscriptionError) {
      onError(tRef.current("pricing.plans.subscriptionError"));
    }
  }, [subscriptionError, onError]);

  const plans: Plan[] =
    tiers.length > 0
      ? tiers.map((tier) => ({
          tier: tier.tier,
          variantId: tier.variantId,
          months: tier.billingIntervalMonths,
          price: tier.totalPrice,
          credits: tier.totalCreditsCents / 100,
        }))
      : [{ months: 1, price: MONTHLY_PLAN.price, credits: MONTHLY_PLAN.credits }];
  const currentIndex = subscription ? plans.findIndex((plan) => plan.tier === subscription.tier) : -1;
  // A cancelled plan stays active until the period ends; it can be resumed, and a lower plan waits for the end.
  const cancelling = !!subscription?.cancel_at_period_end;

  const topUps = config?.fundingOptions ?? [];
  const sortedTopUps = [...topUps].sort((a, b) => a.amountCents - b.amountCents);
  const preselectedTopUp = topUps.find((option) => option.variantId === preselectedPriceId);
  const [chosenTopUp, setChosenTopUp] = useState<string>();
  const topUp = topUps.find((option) => option.variantId === chosenTopUp) ?? preselectedTopUp ?? sortedTopUps[0];
  const smallestTopUp = sortedTopUps.length > 0 ? sortedTopUps[0].amountCents / 100 : TOP_UP_AMOUNTS[0];
  const topUpDollars = topUp ? topUp.amountCents / 100 : smallestTopUp;

  const [changingTo, setChangingTo] = useState<string | null>(null);

  const buy = async (variantId: string, tier?: string) => {
    // A subscriber's plan change asks first; the dialog sends it on Confirm.
    if (tier && subscription) {
      setChangingTo(variantId);
      return;
    }
    try {
      if (tier) await subscribeToPlan(variantId, tier);
      else await purchaseCredits(variantId);
    } catch (error) {
      logger.error("[Pricing] Purchase failed:", error);
      onError(error instanceof Error ? error.message : tRef.current("pricing.plans.purchaseFailed"));
    }
  };

  const busy = isBuying || isAuthLoading;
  const planBusy = busy || (isAuthenticated && (!subscriptionChecked || !!subscriptionError));

  /** A billing interval in words: its name, price suffix, credits line and CVs line. */
  const intervalOf = (plan: Plan) => {
    const args = { months: plan.months, credits: plan.credits, count: cvsFor(plan.credits, model) };
    if (plan.months === 1) {
      return {
        name: t("pricing.plans.interval.monthly.name"),
        per: t("pricing.plans.interval.monthly.per"),
        text: t("pricing.plans.interval.monthly.text", args),
        cvs: t("pricing.plans.interval.monthly.cvs", args),
      };
    }
    if (plan.months === 3) {
      return {
        name: t("pricing.plans.interval.quarterly.name"),
        per: t("pricing.plans.interval.quarterly.per"),
        text: t("pricing.plans.interval.quarterly.text", args),
        cvs: t("pricing.plans.interval.quarterly.cvs", args),
      };
    }
    if (plan.months === 12) {
      return {
        name: t("pricing.plans.interval.yearly.name"),
        per: t("pricing.plans.interval.yearly.per"),
        text: t("pricing.plans.interval.yearly.text", args),
        cvs: t("pricing.plans.interval.yearly.cvs", args),
      };
    }
    return {
      name: t("pricing.plans.interval.other.name", args),
      per: t("pricing.plans.interval.other.per", args),
      text: t("pricing.plans.interval.other.text", args),
      cvs: t("pricing.plans.interval.other.cvs", args),
    };
  };

  const planAction = (plan: Plan, index: number) => {
    const resuming = cancelling && index === currentIndex;
    if (index === currentIndex && !cancelling) return <QuietLabel>{t("pricing.plans.activePlan")}</QuietLabel>;
    const waiting = cancelling && currentIndex !== -1 && index < currentIndex;
    const label = resuming
      ? t("pricing.plans.resume", { tier: tierName(plan.tier ?? "") })
      : waiting
        ? t("pricing.plans.from", { date: formatShortDate(subscription?.current_period_end ?? "", locale) })
        : currentIndex === -1
          ? t("pricing.plans.subscribe")
          : currentIndex < index
            ? t("pricing.plans.upgrade")
            : t("pricing.plans.switchPlan");
    return (
      <Button
        // The one primary button: the first plan's Subscribe, for visitors and accounts without a plan.
        variant={currentIndex === -1 && index === 0 ? "contained" : "outlined"}
        size="large"
        fullWidth
        // Without the tiers there is nothing to subscribe to yet; visitors can still log in.
        disabled={planBusy || waiting || (isAuthenticated && !plan.variantId)}
        {...(isAuthenticated
          ? { onClick: () => plan.variantId && buy(plan.variantId, plan.tier) }
          : { href: loginHref(locale, plan.variantId) })}
      >
        {label}
      </Button>
    );
  };

  return (
    <Box
      id="plans"
      sx={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
        gap: 2,
        [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" },
      }}
    >
      <PlanCard
        id="plan-free"
        name={t("pricing.plans.free.name")}
        price={money(0)}
        text={t("pricing.plans.free.text", { credit: SIGNUP_CREDIT })}
        cvs={t("pricing.plans.free.cvs", { count: cvsFor(SIGNUP_CREDIT, model, true) })}
        action={
          isAuthenticated ? (
            <QuietLabel>{t("pricing.plans.free.given")}</QuietLabel>
          ) : (
            <Button variant="outlined" size="large" fullWidth href={startFreeHref(locale)} disabled={isAuthLoading}>
              {t("pricing.plans.free.start")}
            </Button>
          )
        }
      />
      {plans.map((plan, index) => {
        const { name, per, text, cvs } = intervalOf(plan);
        return (
          <PlanCard
            key={plan.tier ?? "monthly"}
            id={`plan-${(plan.tier ?? "monthly").toLowerCase()}`}
            name={name}
            price={money(plan.price)}
            per={per}
            text={text}
            cvs={cvs}
            preselected={!!plan.variantId && plan.variantId === preselectedPriceId}
            action={planAction(plan, index)}
          />
        );
      })}
      <PlanCard
        id="plan-one-time"
        name={t("pricing.plans.oneTime.name")}
        price={t("pricing.plans.oneTime.price", { amount: smallestTopUp })}
        text={t("pricing.plans.oneTime.text")}
        cvs={t("pricing.plans.oneTime.cvs", { count: cvsFor(topUpDollars, model), amount: topUpDollars })}
        preselected={!!preselectedTopUp}
        action={
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            {topUps.length > 0 && (
              <>
                <Typography
                  id="top-up-amount"
                  variant="caption"
                  sx={[{
                    color: "text.secondary"
                  }, (theme) => ({ fontFamily: theme.tokens.font.mono, letterSpacing: "0.1em", textTransform: "uppercase" })]}>
                  {t("pricing.plans.oneTime.amount")}
                </Typography>
                <Segmented
                  labelledBy="top-up-amount"
                  mono
                  value={topUp?.variantId}
                  onChange={setChosenTopUp}
                  options={sortedTopUps.map((option) => ({ value: option.variantId, label: money(option.amountCents / 100) }))}
                />
              </>
            )}
            <Button
              variant="outlined"
              size="large"
              fullWidth
              disabled={busy || (isAuthenticated && !topUp)}
              {...(isAuthenticated
                ? { onClick: () => topUp && buy(topUp.variantId) }
                : { href: loginHref(locale, topUp?.variantId) })}
            >
              {topUp ? t("pricing.plans.oneTime.buy", { amount: topUp.amountCents / 100 }) : t("pricing.plans.oneTime.buyCredits")}
            </Button>
          </Box>
        }
      />
      <PlanChangeDialog
        variantId={changingTo}
        tiers={tiers}
        onClose={() => setChangingTo(null)}
        onError={(error) => onError(error.message)}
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
        p: 2.5,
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
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 0.5 }}>
        <Typography
          variant="h4"
          component="p"
          sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 500, letterSpacing: "-0.02em" })}
        >
          {price}
        </Typography>
        {per && (
          <Typography
            variant="body2"
            component="span"
            sx={[{
              color: "text.secondary"
            }, (theme) => ({ fontFamily: theme.tokens.font.mono })]}>
            {per}
          </Typography>
        )}
      </Box>
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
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
