"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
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
  Segmented,
} from "@/components/public";
import { subscribeToLemonSqueezyEvent } from "@/lib/lemon-squeezy";
import logger from "@/lib/logger";
import { MODEL_PRICES, SIGNUP_CREDIT, type PricedModel } from "@/lib/pricing";
import { included, pricingFaqs } from "./content";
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
  const t = useTranslations("marketing");
  // The callbacks below read the translator through this, so they stay the same across renders.
  const tRef = useRef(t);
  tRef.current = t;
  const faqs = pricingFaqs(t);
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
      setErrorMessage(message || tRef.current("pricing.paymentFailed"));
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
      const translate = tRef.current;
      showError(detail ? translate("pricing.checkoutFailedWith", { detail }) : translate("pricing.checkoutFailed"));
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
      <FAQStructuredData faqs={faqs} />

      <PublicSection labelledBy="pricing-title" sx={{ pt: 8, [NARROW]: { pt: 5 } }}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "44rem", mb: 3 }}>
          <DisplayTitle level={1} id="pricing-title" eyebrow={t("pricing.eyebrow")}>
            {t("pricing.title")}
          </DisplayTitle>
          <Lede>{t("pricing.lede")}</Lede>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25, mt: 1 }}>
            <Typography
              id="pricing-model"
              variant="caption"
              sx={[{
                color: "text.secondary"
              }, (theme) => ({ fontFamily: theme.tokens.font.mono, letterSpacing: "0.1em", textTransform: "uppercase" })]}>
              {t("pricing.model")}
            </Typography>
            <Segmented labelledBy="pricing-model" value={model} onChange={setModel} options={MODEL_OPTIONS} />
            <Typography
              variant="body2"
              aria-live="polite"
              sx={[{
                color: "text.secondary"
              }, (theme) => ({ fontFamily: theme.tokens.font.mono })]}>
              {t("pricing.modelPrice", { model: prices.label, cv: prices.cv, profileImport: prices.profileImport })}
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
            {success === "checkout" ? t("pricing.paymentSuccessRedirect") : t("pricing.paymentSuccess")}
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
            {t("pricing.estimateTitle")}
          </Typography>
          <CostEstimate model={model} plansHref="#plans" labelledBy="estimate-title" />
        </Box>
      </PublicSection>

      <PublicSection alt labelledBy="included-title">
        <SectionHead
          eyebrow={t("pricing.included.eyebrow")}
          title={t("pricing.included.title")}
          titleId="included-title"
          text={t("pricing.included.text")}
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
          {included(t).map((item) => (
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
          <SectionHead eyebrow={t("pricing.faq.eyebrow")} title={t("pricing.faq.title")} titleId="pricing-faq-title" />
          <FaqList items={faqs} defaultOpen={0} />
        </Box>
      </PublicSection>

      <CtaBand
        title={t("pricing.cta.title", { credit: SIGNUP_CREDIT })}
        titleId="pricing-cta-title"
        buttonLabel={t("pricing.cta.button")}
        micro={t("pricing.cta.micro")}
      />
    </>
  );
}
