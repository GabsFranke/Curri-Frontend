import Box from "@mui/material/Box";
import { CostEstimate, DisplayTitle, Eyebrow, Lede, PublicSection } from "@/components/public";
import { MONTHLY_PLAN, SIGNUP_CREDIT, TOP_UP_AMOUNTS } from "@/lib/pricing";

/** "$10 or $100": the top-up amounts in words. */
const topUpAmounts = TOP_UP_AMOUNTS.map((amount) => `$${amount}`).join(" or ");

const PLANS = [
  { name: "Free", text: `$${SIGNUP_CREDIT} credit when you sign up`, price: "$0" },
  { name: "Monthly", text: `$${MONTHLY_PLAN.credits} in credits each month, cancel any time`, price: `$${MONTHLY_PLAN.price}/mo` },
  { name: "One-time", text: `Top up ${topUpAmounts}; these credits never expire`, price: `From $${TOP_UP_AMOUNTS[0]}` },
];

/** Pricing: the plans, and an estimate of a first month beside them. Every number comes from `lib/pricing`. */
export default function PricingSection() {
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
          <Eyebrow>Pricing</Eyebrow>
          <DisplayTitle level={2} id="pricing-title">
            Pay for the CVs you make.
          </DisplayTitle>
          <Lede>
            Every account gets every feature. You buy credits, and each CV uses some of them. The model you pick sets the
            price.
          </Lede>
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
            {PLANS.map((plan) => (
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
