"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@auth0/nextjs-auth0";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import CheckIcon from "@mui/icons-material/Check";
import { FAQStructuredData } from "@/components/common/StructuredData";
import {
  CostEstimate,
  CtaBand,
  DisplayTitle,
  FaqList,
  Lede,
  NARROW,
  PublicSection,
  SectionHead,
  START_FREE_HREF,
  Segmented,
} from "@/components/public";
import { subscribeToLemonSqueezyEvent } from "@/lib/lemon-squeezy";
import logger from "@/lib/logger";
import { MODEL_PRICES, SIGNUP_CREDIT, formatMoney, type PricedModel } from "@/lib/pricing";
import { FAQS, INCLUDED } from "./content";
import PlanCards from "./PlanCards";

const MODEL_OPTIONS = (Object.keys(MODEL_PRICES) as PricedModel[]).map((key) => ({
  value: key,
  label: MODEL_PRICES[key].label,
}));

/**
 * Hands the page its search params from the browser. Reading them on the
 * statically prerendered page needs its own Suspense boundary, or the whole
 * page would render in the browser only.
 */
function PricingSearchParams({ onChange }: { onChange: (searchParams: Pick<URLSearchParams, "get">) => void }) {
  const searchParams = useSearchParams();
  useEffect(() => {
    onChange(searchParams);
  }, [searchParams, onChange]);
  return null;
}

export default function PricingPageClient() {
  const { user, isLoading: isAuthLoading } = useUser();
  const router = useRouter();
  const [model, setModel] = useState<PricedModel>("glm");
  const [preselectedPriceId, setPreselectedPriceId] = useState<string>();
  /** A payment that went through: from the URL, or from the checkout overlay, which then goes on to the dashboard. */
  const [success, setSuccess] = useState<"url" | "checkout" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const applySearchParams = useCallback((searchParams: Pick<URLSearchParams, "get">) => {
    setPreselectedPriceId(searchParams.get("priceId") || undefined);
    if (searchParams.get("success") === "true") {
      setSuccess("url");
      logger.info("[Pricing] Payment successful");
    }
    if (searchParams.get("error") === "true") {
      const message = searchParams.get("error_message");
      setErrorMessage(message || "Payment failed. Please try again.");
      logger.error("[Pricing] Payment failed:", message);
    }
  }, []);

  const showError = useCallback((message: string) => {
    setSuccess(null);
    setErrorMessage(message);
  }, []);

  // The checkout overlay reports back here: success goes on to the dashboard.
  useEffect(() => {
    let redirect: ReturnType<typeof setTimeout> | undefined;
    const unsubscribeSuccess = subscribeToLemonSqueezyEvent("Checkout.Success", () => {
      logger.info("[Pricing] Checkout completed");
      setErrorMessage(null);
      setSuccess("checkout");
      redirect = setTimeout(() => router.push("/dashboard"), 2000);
    });
    const unsubscribeError = subscribeToLemonSqueezyEvent("Checkout.Error", (data: unknown) => {
      logger.error("[Pricing] Checkout error:", data);
      const detail = data && typeof data === "object" && "message" in data ? String(data.message) : "";
      showError(detail ? `Checkout failed: ${detail}` : "Checkout failed. Please try again.");
    });
    return () => {
      unsubscribeSuccess();
      unsubscribeError();
      if (redirect) clearTimeout(redirect);
    };
  }, [router, showError]);

  const prices = MODEL_PRICES[model];

  return (
    <>
      <Suspense fallback={null}>
        <PricingSearchParams onChange={applySearchParams} />
      </Suspense>
      <FAQStructuredData faqs={FAQS} />

      <PublicSection labelledBy="pricing-title" sx={{ pt: 8, [NARROW]: { pt: 5 } }}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "44rem", mb: 3 }}>
          <DisplayTitle level={1} id="pricing-title" eyebrow="Pricing">
            Pay for the CVs you make.
          </DisplayTitle>
          <Lede>
            Every account gets every feature. You buy credits, and each CV uses some of them. The model you pick sets
            the price.
          </Lede>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25, mt: 1 }}>
            <Typography
              id="pricing-model"
              variant="caption"
              sx={[{
                color: "text.secondary"
              }, (theme) => ({ fontFamily: theme.tokens.font.mono, letterSpacing: "0.1em", textTransform: "uppercase" })]}>
              Model
            </Typography>
            <Segmented labelledBy="pricing-model" value={model} onChange={setModel} options={MODEL_OPTIONS} />
            <Typography
              variant="body2"
              aria-live="polite"
              sx={[{
                color: "text.secondary"
              }, (theme) => ({ fontFamily: theme.tokens.font.mono })]}>
              {prices.label}: about {formatMoney(prices.cv)} per CV, {formatMoney(prices.profileImport)} per profile
              import
            </Typography>
          </Box>
        </Box>

        {errorMessage && (
          <Alert severity="error" onClose={() => setErrorMessage(null)} sx={{ mb: 3 }}>
            {errorMessage}
          </Alert>
        )}
        {success && (
          <Alert severity="success" onClose={() => setSuccess(null)} sx={{ mb: 3 }}>
            {success === "checkout" ? "Payment successful! Redirecting to dashboard..." : "Payment successful."}
          </Alert>
        )}

        <PlanCards
          model={model}
          preselectedPriceId={preselectedPriceId}
          isAuthenticated={!!user}
          isAuthLoading={isAuthLoading}
          onError={showError}
        />

        <Box
          component="section"
          aria-labelledby="estimate-title"
          sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 7, maxWidth: 960, [NARROW]: { mt: 5 } }}
        >
          <Typography
            id="estimate-title"
            variant="h4"
            component="h2"
            sx={(theme) => ({ fontFamily: theme.tokens.font.display, fontWeight: 600, letterSpacing: "-0.02em" })}
          >
            What will my CVs cost?
          </Typography>
          <CostEstimate model={model} plansHref="#plans" labelledBy="estimate-title" />
        </Box>
      </PublicSection>

      <PublicSection alt labelledBy="included-title">
        <SectionHead
          eyebrow="Included"
          title="Every account includes"
          titleId="included-title"
          text="There are no plans with fewer features. What you pay changes only how many CVs you can make."
        />
        <Box
          component="ul"
          sx={{
            m: 0,
            p: 0,
            listStyle: "none",
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: 2,
            maxWidth: "48rem",
            [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" },
          }}
        >
          {INCLUDED.map((item) => (
            <Box component="li" key={item} sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <CheckIcon aria-hidden fontSize="small" sx={{ color: "primary.text", flex: "none" }} />
              <Typography variant="body1">{item}</Typography>
            </Box>
          ))}
        </Box>
      </PublicSection>

      <PublicSection labelledBy="pricing-faq-title">
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 0.8fr) minmax(0, 1.2fr)",
            gap: 6,
            "@media (max-width: 900px)": { gridTemplateColumns: "minmax(0, 1fr)", gap: 2 },
          }}
        >
          <SectionHead eyebrow="FAQ" title="Questions about pricing." titleId="pricing-faq-title" />
          <FaqList items={FAQS} defaultOpen={0} />
        </Box>
      </PublicSection>

      <CtaBand
        title={`Start with $${SIGNUP_CREDIT} of free credit.`}
        titleId="pricing-cta-title"
        buttonLabel="Start free"
        href={START_FREE_HREF}
        micro="No subscription needed"
      />
    </>
  );
}
