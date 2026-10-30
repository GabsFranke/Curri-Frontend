"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import Box from "@mui/material/Box";
import { alpha, type Theme } from "@mui/material/styles";
import { DisplayTitle, Eyebrow, Lede, LogoMark, PublicSection, focusRing } from "@/components/public";
import {
  MODEL_PRICES,
  MONTHLY_PLAN,
  SIGNUP_CREDIT,
  TOP_UP_AMOUNTS,
  estimateMonth,
  formatMoney,
  type PricedModel,
} from "@/lib/pricing";
import { animate, usePrefersReducedMotion } from "./motion";
import { strongLine } from "./widgets/frame";

const MODELS = Object.keys(MODEL_PRICES) as PricedModel[];
const MIN_CVS = 1;
const MAX_CVS = 30;

/** "$10 or $100": the top-up amounts in words. */
const topUpAmounts = TOP_UP_AMOUNTS.map((amount) => `$${amount}`).join(" or ");

const PLANS = [
  { name: "Free", text: `$${SIGNUP_CREDIT} credit when you sign up`, price: "$0" },
  { name: "Monthly", text: `$${MONTHLY_PLAN.credits} in credits each month, cancel any time`, price: `$${MONTHLY_PLAN.price}/mo` },
  { name: "One-time", text: `Top up ${topUpAmounts}; these credits never expire`, price: `From $${TOP_UP_AMOUNTS[0]}` },
];

const controlLabelSx = (theme: Theme) =>
  ({
    fontFamily: theme.tokens.font.mono,
    fontWeight: 500,
    fontSize: theme.typography.pxToRem(12),
    lineHeight: 1,
    letterSpacing: "0.1em",
    textTransform: "uppercase",
    color: "text.secondary",
    display: "flex",
    justifyContent: "space-between",
    maxWidth: 420,
    "& output": { color: "text.primary", fontSize: theme.typography.pxToRem(14.5), letterSpacing: 0 },
  }) as const;

const receiptSx = (theme: Theme) => {
  const { paper, font } = theme.tokens;
  const rem = theme.typography.pxToRem;
  const opaque = theme.palette.common.black;
  const mask =
    `linear-gradient(${opaque} 0 0) top / 100% calc(100% - 10px) no-repeat, ` +
    `conic-gradient(from -45deg at bottom, transparent, ${opaque} 1deg 89deg, transparent 90deg) bottom / 20px 10px repeat-x`;
  return {
    position: "relative",
    zIndex: 1,
    m: "-8px 14px 0",
    p: "30px 24px 40px",
    bgcolor: paper.bg,
    color: paper.ink,
    fontFamily: font.mono,
    fontSize: rem(13.5),
    lineHeight: 1.5,
    filter: `drop-shadow(0 18px 24px ${alpha(theme.palette.common.black, 0.28)})`,
    mask,
    WebkitMask: mask,
    "& .brand": { display: "flex", alignItems: "center", gap: 1, justifyContent: "center", fontWeight: 500, letterSpacing: "0.2em" },
    "& .sub": { textAlign: "center", color: paper.muted, fontSize: rem(12), mt: 0.5 },
    "& .rule": { borderTop: `1px dashed ${paper.rule}`, my: "14px" },
    "& .rule.double": { borderTop: `3px double ${paper.rule}` },
    "& .row": { display: "flex", gap: 1, alignItems: "baseline", my: 0.5 },
    "& .lead": { flex: 1, minWidth: 12, borderBottom: `1px dotted ${paper.rule}`, transform: "translateY(-4px)" },
    "& .row.big": { fontSize: rem(17), fontWeight: 500 },
    "& .tip": { mt: "14px", mb: 0, fontSize: rem(12), lineHeight: 1.5, p: "8px 10px", bgcolor: paper.tipBg, color: paper.tipInk, borderRadius: "4px" },
    "& .foot": { mt: "14px", mb: 0, fontSize: rem(11), color: paper.muted, lineHeight: 1.5 },
  } as const;
};

function Row({ label, value, big = false }: { label: string; value: string; big?: boolean }) {
  return (
    <div className={big ? "row big" : "row"}>
      <span>{label}</span>
      <span className="lead" />
      <span>{value}</span>
    </div>
  );
}

/**
 * Pricing: the plans and an itemized estimate of a first month, printed
 * as a receipt that reprints (feeds out of its slot) when the model, the
 * number of CVs or the import changes. Every number comes from `lib/pricing`.
 */
export default function PricingSection() {
  const reduced = usePrefersReducedMotion();
  const [model, setModel] = useState<PricedModel>("glm");
  const [cvs, setCvs] = useState(6);
  const [withImport, setWithImport] = useState(true);
  const receiptRef = useRef<HTMLDivElement>(null);
  const modelRefs = useRef<Partial<Record<PricedModel, HTMLButtonElement | null>>>({});
  const firstRender = useRef(true);

  const prices = MODEL_PRICES[model];
  const estimate = estimateMonth(model, cvs, withImport);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const receipt = receiptRef.current;
    if (reduced || !receipt) return;
    const feed = animate(receipt, [{ transform: "translateY(-14px)" }, { transform: "none" }], {
      duration: 450,
      easing: "cubic-bezier(.2, .8, .2, 1)",
    });
    return () => feed?.cancel();
  }, [model, cvs, withImport, reduced]);

  const handleModelKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = MODELS.indexOf(model);
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = MODELS[(index + step + MODELS.length) % MODELS.length];
    setModel(next);
    modelRefs.current[next]?.focus();
  };

  return (
    <PublicSection id="pricing" labelledBy="pricing-title">
      <Box
        sx={(theme) => ({
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) minmax(0, 420px)",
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

          <Box sx={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <Box component="span" id="pricing-model-label" sx={controlLabelSx}>
              Model
            </Box>
            <Box
              role="radiogroup"
              aria-labelledby="pricing-model-label"
              sx={(theme) => ({
                display: "inline-flex",
                alignSelf: "flex-start",
                gap: "2px",
                p: "3px",
                borderRadius: `${theme.tokens.radius.md}px`,
                bgcolor: "background.paper",
                border: `1px solid ${theme.palette.divider}`,
                "& button": {
                  border: 0,
                  bgcolor: "transparent",
                  color: "text.secondary",
                  fontFamily: theme.tokens.font.body,
                  fontWeight: 500,
                  fontSize: theme.typography.pxToRem(14),
                  p: "8px 14px",
                  minHeight: 38,
                  borderRadius: `${theme.tokens.radius.sm}px`,
                  cursor: "pointer",
                  "&[aria-checked=true]": {
                    bgcolor: "background.alternate",
                    color: "text.primary",
                    boxShadow: `0 0 0 1px ${strongLine(theme)}`,
                  },
                  "&:focus-visible": focusRing(theme),
                },
              })}
            >
              {MODELS.map((key) => (
                <button
                  key={key}
                  ref={(element) => {
                    modelRefs.current[key] = element;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={key === model}
                  tabIndex={key === model ? 0 : -1}
                  onClick={() => setModel(key)}
                  onKeyDown={handleModelKey}
                >
                  {MODEL_PRICES[key].label}
                </button>
              ))}
            </Box>
          </Box>

          <Box sx={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <Box component="label" htmlFor="pricing-cvs" sx={controlLabelSx}>
              CVs this month{" "}
              <output htmlFor="pricing-cvs" aria-live="off">
                {cvs}
              </output>
            </Box>
            <Box
              component="input"
              type="range"
              id="pricing-cvs"
              min={MIN_CVS}
              max={MAX_CVS}
              value={cvs}
              onChange={(event) => setCvs(Number((event.target as HTMLInputElement).value))}
              sx={(theme) => ({ width: "100%", maxWidth: 420, height: 28, m: 0, accentColor: theme.palette.primary.main })}
            />
          </Box>

          <Box
            component="label"
            sx={(theme) => ({
              display: "flex",
              gap: "10px",
              alignItems: "center",
              cursor: "pointer",
              typography: "body2",
              "& input": { width: 18, height: 18, m: 0, accentColor: theme.palette.primary.main },
            })}
          >
            <input type="checkbox" checked={withImport} onChange={(event) => setWithImport(event.target.checked)} />
            Include my first profile import
          </Box>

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

        <Box sx={{ position: "relative", pt: 0.5, minWidth: 0 }}>
          <Box
            aria-hidden
            sx={(theme) => ({
              position: "relative",
              zIndex: 2,
              height: 16,
              borderRadius: "9px",
              bgcolor: "background.alternate",
              border: `1px solid ${strongLine(theme)}`,
              boxShadow: `inset 0 -4px 8px ${theme.palette.background.default}`,
            })}
          />
          <Box ref={receiptRef} data-testid="pricing-receipt" sx={receiptSx}>
            <div className="brand">
              <LogoMark size="sm" />
              CURRI
            </div>
            <div className="sub">Estimate · one month · {prices.label}</div>
            <div className="rule" />
            {withImport && <Row label="Profile import" value={formatMoney(estimate.importCost)} />}
            <Row label={`${cvs} CV${cvs > 1 ? "s" : ""} × ${formatMoney(prices.cv)}`} value={formatMoney(estimate.cvsCost)} />
            <div className="rule" />
            <Row label="Subtotal" value={formatMoney(estimate.subtotal)} />
            <Row label="Sign-up credit" value={formatMoney(-estimate.credit)} />
            <div className="rule double" />
            <Row label="Due" value={formatMoney(estimate.due)} big />
            <Row label="Credit left" value={formatMoney(estimate.left)} />
            {estimate.due > 0 && (
              <p className="tip">
                Past your free credit. Monthly gives ${MONTHLY_PLAN.credits} in credits for ${MONTHLY_PLAN.price}, about{" "}
                {estimate.monthlyCvs} CVs with {prices.label}.
              </p>
            )}
            <p className="foot">
              Estimate based on the costs on the pricing page. Real cost depends on your profile and the length of the
              posting.
            </p>
          </Box>
        </Box>
      </Box>
    </PublicSection>
  );
}
