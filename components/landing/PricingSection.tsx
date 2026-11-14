import Box from "@mui/material/Box";
import { useFormatter, useTranslations } from "next-intl";
import { CostEstimate, DisplayTitle, Eyebrow, Lede, PublicSection } from "@/components/public";
import { MONTHLY_PLAN, SIGNUP_CREDIT, TOP_UP_AMOUNTS } from "@/lib/pricing";

/** Pricing: the plans, and an estimate of a first month beside them. Every number comes from `lib/pricing`. */
export default function PricingSection() {
  const t = useTranslations("marketing");
  const format = useFormatter();
  // "$10 or $100": the top-up amounts in words.
  const topUpAmounts = format.list(
    TOP_UP_AMOUNTS.map((amount) =>
      format.number(amount, { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 })
    ),
    { type: "disjunction" }
  );
  const plans = [
    {
      name: t("landing.pricing.plans.free.name"),
      text: t("landing.pricing.plans.free.text", { credit: SIGNUP_CREDIT }),
      price: t("landing.pricing.plans.free.price", { price: 0 }),
    },
    {
      name: t("landing.pricing.plans.monthly.name"),
      text: t("landing.pricing.plans.monthly.text", { credits: MONTHLY_PLAN.credits }),
      price: t("landing.pricing.plans.monthly.price", { price: MONTHLY_PLAN.price }),
    },
    {
      name: t("landing.pricing.plans.oneTime.name"),
      text: t("landing.pricing.plans.oneTime.text", { amounts: topUpAmounts }),
      price: t("landing.pricing.plans.oneTime.price", { price: TOP_UP_AMOUNTS[0] }),
    },
  ];
  return (
    <PublicSection id="pricing" labelledBy="pricing-title">
      <Box
        sx={(theme) => ({
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) minmax(0, 440px)",
          gap: 7,
          alignItems: "start",
          [theme.breakpoints.down("md")]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 5 },
        })}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: "22px", minWidth: 0 }}>
          <Eyebrow>{t("landing.pricing.eyebrow")}</Eyebrow>
          <DisplayTitle level={2} id="pricing-title">
            {t("landing.pricing.title")}
          </DisplayTitle>
          <Lede>{t("landing.pricing.lede")}</Lede>
          <Box
            component="ul"
            sx={(theme) => ({
              listStyle: "none",
              m: "8px 0 0",
              p: 0,
              maxWidth: 520,
              borderTop: `1px solid ${theme.palette.divider}`,
              "& li": {
                display: "grid",
                gridTemplateColumns: "96px minmax(0, 1fr) auto",
                gap: 1.5,
                alignItems: "baseline",
                py: "14px",
                borderBottom: `1px solid ${theme.palette.divider}`,
                typography: "body2",
                [theme.breakpoints.down("md")]: { gridTemplateColumns: "80px minmax(0, 1fr) auto" },
              },
              "& b": { fontWeight: 600 },
              "& .text": { color: "text.secondary" },
              "& .price": { fontFamily: theme.tokens.font.mono },
            })}
          >
            {plans.map((plan) => (
              <li key={plan.name}>
                <b>{plan.name}</b>
                <span className="text">{plan.text}</span>
                <span className="price">{plan.price}</span>
              </li>
            ))}
          </Box>
        </Box>

        <CostEstimate />
      </Box>
    </PublicSection>
  );
}
